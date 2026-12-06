# Lists Microsoft Store / packaged apps that appear in Start, with their
# firewall package identity (AppContainer SID), and prints one JSON line.
param([string]$PayloadPath)
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Get-Str($value) {
  if ($null -eq $value) { return $null }
  $s = ([string]$value).Trim()
  if ($s.Length -eq 0 -or $s.StartsWith('ms-resource:')) { return $null }
  return $s
}

# Package family name -> first Start entry (AppID = PFN!AppId)
$start = @{}
foreach ($s in Get-StartApps) {
  $id = [string]$s.AppID
  $bang = $id.IndexOf('!')
  if ($bang -le 0) { continue }
  $pfn = $id.Substring(0, $bang)
  if (-not $start.ContainsKey($pfn)) { $start[$pfn] = @{ AppID = $id; Name = [string]$s.Name } }
}

# Package family name (lower case) -> AppContainer SID
$sids = @{}
$mapRoot = 'HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppContainer\Mappings'
if (Test-Path -LiteralPath $mapRoot) {
  foreach ($key in Get-ChildItem -LiteralPath $mapRoot) {
    $moniker = [string]$key.GetValue('Moniker')
    if ($moniker) { $sids[$moniker.ToLowerInvariant()] = $key.PSChildName }
  }
}

$apps = New-Object System.Collections.Generic.List[object]
foreach ($pkg in Get-AppxPackage -PackageTypeFilter Main) {
  if ($pkg.IsFramework -or $pkg.IsResourcePackage) { continue }
  if ([string]$pkg.SignatureKind -eq 'System') { continue }
  $entry = $start[$pkg.PackageFamilyName]
  if ($null -eq $entry) { continue }
  $loc = [string]$pkg.InstallLocation
  if (-not $loc -or -not (Test-Path -LiteralPath $loc)) { continue }

  $publisher = $null; $logo = $null; $square44 = $null; $square150 = $null; $exe = $null
  $manifestPath = Join-Path $loc 'AppxManifest.xml'
  if (Test-Path -LiteralPath $manifestPath) {
    try {
      [xml]$m = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8
      $props = $m.SelectSingleNode("//*[local-name()='Properties']")
      if ($props) {
        $publisher = Get-Str ($props.SelectSingleNode("*[local-name()='PublisherDisplayName']")).InnerText
        $logo = Get-Str ($props.SelectSingleNode("*[local-name()='Logo']")).InnerText
      }
      # Use the Application the Start entry launches (AppID = PFN!ApplicationId).
      $appId = $entry.AppID.Substring($entry.AppID.IndexOf('!') + 1)
      $app = $null
      foreach ($candidate in $m.SelectNodes("//*[local-name()='Application']")) {
        if ($candidate.GetAttribute('Id') -eq $appId) { $app = $candidate; break }
      }
      if (-not $app) { $app = $m.SelectSingleNode("//*[local-name()='Application']") }
      if ($app) {
        $exe = Get-Str $app.GetAttribute('Executable')
        $ve = $app.SelectSingleNode("*[local-name()='VisualElements']")
        if ($ve) {
          $square44 = Get-Str $ve.GetAttribute('Square44x44Logo')
          $square150 = Get-Str $ve.GetAttribute('Square150x150Logo')
        }
      }
    } catch { }
  }

  $gameConfig = Join-Path $loc 'MicrosoftGame.config'
  $isGame = Test-Path -LiteralPath $gameConfig
  $installed = $null
  try { $installed = (Get-Item -LiteralPath $loc).CreationTime.ToString('yyyy-MM-dd') } catch { }

  $apps.Add([ordered]@{
    name              = $entry.Name
    packageFamilyName = $pkg.PackageFamilyName
    installLocation   = $loc
    version           = [string]$pkg.Version
    publisher         = $publisher
    aumid             = $entry.AppID
    sid               = $sids[$pkg.PackageFamilyName.ToLowerInvariant()]
    executable        = $exe
    logo              = $logo
    square44          = $square44
    square150         = $square150
    isGame            = $isGame
    gameConfig        = $(if ($isGame) { $gameConfig } else { $null })
    signatureKind     = [string]$pkg.SignatureKind
    installDate       = $installed
  })
}

@{ apps = $apps.ToArray() } | ConvertTo-Json -Depth 4 -Compress
