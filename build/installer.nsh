; Removes every firewall rule Internet Blocker created when the app is
; uninstalled, so nothing stays blocked after it is gone. Skipped during an
; update, when the old version is uninstalled before the new one installs.
!macro customUnInstall
  ${IfNot} ${isUpdated}
    nsExec::ExecToLog `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Get-NetFirewallRule -Group 'Internet Blocker' -ErrorAction SilentlyContinue | Remove-NetFirewallRule"`
  ${EndIf}
!macroend
