; Libera o app no firewall so em rede privada; sem isso o tablet nao alcanca o PC.
; Apaga antes de criar, para reinstalar nao duplicar a regra.
!macro customInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="CDU 738"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="CDU 738" dir=in action=allow program="$INSTDIR\CDU 738.exe" enable=yes profile=private'
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    nsExec::Exec 'netsh advfirewall firewall delete rule name="CDU 738"'
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "CDU 738"
  ${endIf}
!macroend
