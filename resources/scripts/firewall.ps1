# Creates, lists and removes Internet Blocker's Windows Firewall rules through the
# HNetCfg.FwPolicy2 COM object (milliseconds per rule). Prints one JSON line.
#   -Op list   : rules in the 'Internet Blocker' group and firewall profile state
#   -Op apply  : payload { removeEntryIds: [...], add: [{ name, description, direction, program?, packageSid? }] }
#   -Op clear  : remove every rule in the group
#   -DryRun    : report what apply/clear would do without changing anything
param(
  [Parameter(Mandatory = $true)][ValidateSet('list', 'apply', 'clear')][string]$Op,
  [string]$PayloadPath,
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Group = 'Internet Blocker'
$Prefix = 'Managed by Internet Blocker. entry='

function Write-Result($obj) { $obj | ConvertTo-Json -Depth 6 -Compress }

function Get-EntryId($description) {
  if ($description -and $description.StartsWith($Prefix)) { return $description.Substring($Prefix.Length).Trim() }
  return $null
}

function Get-GroupRules($fw) {
  $list = New-Object System.Collections.Generic.List[object]
  foreach ($r in $fw.Rules) {
    if ($r.Grouping -ne $Group) { continue }
    $sid = $null
    try { $sid = $r.LocalAppPackageId } catch { }
    $list.Add(@{
      name        = $r.Name
      description = $r.Description
      entryId     = Get-EntryId $r.Description
      program     = $r.ApplicationName
      packageSid  = $sid
      direction   = $(if ($r.Direction -eq 1) { 'in' } else { 'out' })
      enabled     = [bool]$r.Enabled
    })
  }
  return , $list
}

function Test-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  return ([Security.Principal.WindowsPrincipal]$id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

try {
  $fw = New-Object -ComObject HNetCfg.FwPolicy2

  if ($Op -eq 'list') {
    $rules = Get-GroupRules $fw
    Write-Result @{
      rules    = $rules.ToArray()
      profiles = @{
        domain  = [bool]$fw.FirewallEnabled(1)
        private = [bool]$fw.FirewallEnabled(2)
        public  = [bool]$fw.FirewallEnabled(4)
      }
      admin    = Test-Admin
    }
    exit 0
  }

  if (-not $DryRun -and -not (Test-Admin)) {
    Write-Result @{ error = 'ACCESS_DENIED'; message = 'Administrator rights are needed to change firewall rules.' }
    exit 0
  }

  $payload = $null
  if ($PayloadPath) { $payload = Get-Content -LiteralPath $PayloadPath -Raw -Encoding UTF8 | ConvertFrom-Json }

  # --- remove ---------------------------------------------------------------
  $removeIds = @{}
  if ($Op -eq 'apply' -and $payload.removeEntryIds) {
    foreach ($id in @($payload.removeEntryIds)) { $removeIds[[string]$id] = $true }
  }
  $toRemove = New-Object System.Collections.Generic.List[string]
  foreach ($r in (Get-GroupRules $fw)) {
    if ($Op -eq 'clear' -or ($r.entryId -and $removeIds.ContainsKey($r.entryId))) { $toRemove.Add($r.name) }
  }
  $removed = 0
  if (-not $DryRun) {
    foreach ($name in $toRemove) {
      try { $fw.Rules.Remove($name); $removed++ } catch { }
    }
  }

  # --- add ------------------------------------------------------------------
  $added = 0
  $errors = New-Object System.Collections.Generic.List[string]
  $planned = New-Object System.Collections.Generic.List[object]
  if ($Op -eq 'apply' -and $payload.add) {
    foreach ($spec in @($payload.add)) {
      $planned.Add(@{ name = $spec.name; direction = $spec.direction; program = $spec.program; packageSid = $spec.packageSid })
      if ($DryRun) { continue }
      try {
        $rule = New-Object -ComObject HNetCfg.FWRule
        $rule.Name = [string]$spec.name
        $rule.Description = [string]$spec.description
        $rule.Grouping = $Group
        $rule.Direction = $(if ($spec.direction -eq 'in') { 1 } else { 2 })
        $rule.Action = 0            # block
        $rule.Protocol = 256        # any protocol
        $rule.Profiles = 2147483647 # domain, private and public
        $rule.InterfaceTypes = 'All'
        if ($spec.program) { $rule.ApplicationName = [string]$spec.program }
        if ($spec.packageSid) { $rule.LocalAppPackageId = [string]$spec.packageSid }
        $rule.Enabled = $true
        $fw.Rules.Add($rule)
        $added++
      } catch {
        $errors.Add("$($spec.name): $($_.Exception.Message)")
      }
    }
  }

  Write-Result @{
    dryRun  = [bool]$DryRun
    removed = $(if ($DryRun) { $toRemove.Count } else { $removed })
    added   = $added
    planned = $planned.ToArray()
    errors  = $errors.ToArray()
  }
} catch {
  $msg = $_.Exception.Message
  if ($msg -match '0x80070005|denied') { Write-Result @{ error = 'ACCESS_DENIED'; message = $msg } }
  else { Write-Result @{ error = 'FAILED'; message = $msg } }
}
