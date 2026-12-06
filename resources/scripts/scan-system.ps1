# Reads installed-program data from the registry and prints one JSON line:
# uninstall entries, Game Bar games, GOG and Ubisoft games, and the Steam folder.
param([string]$PayloadPath)
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Get-Str($value) {
  if ($null -eq $value) { return $null }
  $s = ([string]$value).Trim()
  if ($s.Length -eq 0) { return $null }
  return $s
}

function Get-Int($value) {
  if ($null -eq $value) { return $null }
  try { return [int64]$value } catch { return $null }
}

# --- Uninstall entries -------------------------------------------------------
$hives = @(
  @{ Hive = 'HKLM64'; Path = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall' },
  @{ Hive = 'HKLM32'; Path = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall' },
  @{ Hive = 'HKCU';   Path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall' }
)
$uninstall = New-Object System.Collections.Generic.List[object]
foreach ($h in $hives) {
  if (-not (Test-Path -LiteralPath $h.Path)) { continue }
  foreach ($key in Get-ChildItem -LiteralPath $h.Path) {
    $name = Get-Str $key.GetValue('DisplayName')
    if (-not $name) { continue }
    $uninstall.Add([ordered]@{
      hive            = $h.Hive
      key             = $key.PSChildName
      name            = $name
      version         = Get-Str $key.GetValue('DisplayVersion')
      publisher       = Get-Str $key.GetValue('Publisher')
      installLocation = Get-Str $key.GetValue('InstallLocation')
      displayIcon     = Get-Str $key.GetValue('DisplayIcon')
      installDate     = Get-Str $key.GetValue('InstallDate')
      estimatedSize   = Get-Int $key.GetValue('EstimatedSize')
      systemComponent = (Get-Int $key.GetValue('SystemComponent')) -eq 1
      parentKeyName   = Get-Str $key.GetValue('ParentKeyName')
      releaseType     = Get-Str $key.GetValue('ReleaseType')
      uninstallString = Get-Str $key.GetValue('UninstallString')
    })
  }
}

# --- Games Game Bar has recognised --------------------------------------------
$gamebar = New-Object System.Collections.Generic.List[object]
$gcs = 'HKCU:\System\GameConfigStore\Children'
if (Test-Path -LiteralPath $gcs) {
  $seen = @{}
  foreach ($key in Get-ChildItem -LiteralPath $gcs) {
    $exe = Get-Str $key.GetValue('MatchedExeFullPath')
    if (-not $exe -or $seen.ContainsKey($exe.ToLowerInvariant())) { continue }
    if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { continue }
    $seen[$exe.ToLowerInvariant()] = $true
    $info = (Get-Item -LiteralPath $exe).VersionInfo
    $gamebar.Add([ordered]@{
      exe         = $exe
      productName = Get-Str $info.ProductName
      description = Get-Str $info.FileDescription
      company     = Get-Str $info.CompanyName
      version     = Get-Str $info.ProductVersion
    })
  }
}

# --- GOG ----------------------------------------------------------------------
$gog = New-Object System.Collections.Generic.List[object]
foreach ($root in @('HKLM:\SOFTWARE\WOW6432Node\GOG.com\Games', 'HKLM:\SOFTWARE\GOG.com\Games')) {
  if (-not (Test-Path -LiteralPath $root)) { continue }
  foreach ($key in Get-ChildItem -LiteralPath $root) {
    $path = Get-Str $key.GetValue('path')
    if (-not $path) { continue }
    $gog.Add([ordered]@{
      id      = Get-Str $key.GetValue('gameID')
      name    = Get-Str $key.GetValue('gameName')
      path    = $path
      exe     = Get-Str $key.GetValue('exe')
      version = Get-Str $key.GetValue('ver')
    })
  }
}

# --- Ubisoft Connect --------------------------------------------------------------
$ubisoft = New-Object System.Collections.Generic.List[object]
$ubiRoot = 'HKLM:\SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs'
if (Test-Path -LiteralPath $ubiRoot) {
  foreach ($key in Get-ChildItem -LiteralPath $ubiRoot) {
    $dir = Get-Str $key.GetValue('InstallDir')
    if ($dir) { $ubisoft.Add([ordered]@{ id = $key.PSChildName; path = $dir }) }
  }
}

# --- Steam folder ---------------------------------------------------------------
$steamPath = Get-Str (Get-ItemProperty -LiteralPath 'HKCU:\Software\Valve\Steam').SteamPath
if (-not $steamPath) { $steamPath = Get-Str (Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\WOW6432Node\Valve\Steam').InstallPath }
if (-not $steamPath) { $steamPath = Get-Str (Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Valve\Steam').InstallPath }

# PowerShell 5.1 cannot put @(...) inside an [ordered] literal, hence ToArray().
@{
  uninstall = $uninstall.ToArray()
  gamebar   = $gamebar.ToArray()
  gog       = $gog.ToArray()
  ubisoft   = $ubisoft.ToArray()
  steamPath = $steamPath
} | ConvertTo-Json -Depth 4 -Compress
