# Opens an elevated PowerShell window that runs `npm run dev` in this project.
# Blocking needs administrator rights because it changes Windows Firewall rules.
$root = Split-Path -Parent $PSScriptRoot
$escaped = $root -replace "'", "''"
$command = "Set-Location -LiteralPath '$escaped'; `$Host.UI.RawUI.WindowTitle = 'Internet Blocker (dev, admin)'; npm run dev"
Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList @(
  '-NoProfile', '-ExecutionPolicy', 'Bypass', '-NoExit', '-Command', $command
)
