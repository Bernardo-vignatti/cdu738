; Paginas e passos extras do instalador. O resto e o modelo do electron-builder.

!ifndef BUILD_UNINSTALLER
  !include nsDialogs.nsh
  Var CduAtalho
  Var CduCaixa

  !define MUI_FINISHPAGE_TITLE "Ready to fly"
  !define MUI_FINISHPAGE_TEXT "Next steps, done only once:$\r$\n$\r$\n1. With MSFS closed, click Turn on broadcast.$\r$\n2. Scan the QR code with your tablet or phone.$\r$\n3. Load the PMDG 737 and click Test keys."
  !define MUI_FINISHPAGE_TEXT_LARGE ; sem isto os ultimos passos ficam cortados
  !define MUI_FINISHPAGE_RUN_TEXT "Open CDU 738 now"
  !define MUI_FINISHPAGE_LINK "Read the guide on GitHub"
  !define MUI_FINISHPAGE_LINK_LOCATION "https://github.com/Bernardo-vignatti/cdu738/blob/main/README.md"
!endif

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "The 737 FMC in your hand"
  !define MUI_WELCOMEPAGE_TEXT "This wizard installs CDU 738 ${VERSION}.$\r$\n$\r$\nIt puts the PMDG 737 CDU on your tablet or phone, with the live screen and every key, over your home Wi-Fi.$\r$\n$\r$\nYou need MSFS 2020 with the PMDG 737. Just want to try it? The app has a demo mode.$\r$\n$\r$\nClick Next to continue."
  !insertmacro skipPageIfUpdated
  !insertmacro MUI_PAGE_WELCOME
!macroend

; As funcoes ficam aqui porque so neste ponto o modelo ja definiu isUpdated.
!macro customPageAfterChangeDir
  Function cduPaginaOpcoes
    ${if} ${isUpdated}
      Abort
    ${endif}
    !insertmacro MUI_HEADER_TEXT "Your way" "Choose how CDU 738 shows up in Windows."
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateCheckbox} 0 4u 100% 12u "Create a desktop shortcut"
    Pop $CduCaixa
    ${if} $CduAtalho != "nao"
      ${NSD_Check} $CduCaixa
    ${endif}
    ${NSD_CreateLabel} 12u 18u 95% 18u "CDU 738 is also added to the Start menu."
    Pop $0
    ${NSD_CreateLabel} 0 44u 100% 10u "Setup will also:"
    Pop $0
    ${NSD_CreateLabel} 12u 58u 95% 20u "Allow CDU 738 in Windows Firewall, on private networks only. Without it, your tablet can't reach the PC."
    Pop $0
    ${NSD_CreateLabel} 12u 82u 95% 28u "Set the app to start with Windows, hidden near the clock. You can turn this off in Settings."
    Pop $0
    nsDialogs::Show
  FunctionEnd

  Function cduGuardarOpcoes
    ${NSD_GetState} $CduCaixa $0
    ${if} $0 == ${BST_CHECKED}
      StrCpy $CduAtalho "sim"
    ${else}
      StrCpy $CduAtalho "nao"
    ${endif}
  FunctionEnd

  Page custom cduPaginaOpcoes cduGuardarOpcoes
!macroend

; Libera o app no firewall so em rede privada; sem isso o tablet nao alcanca o PC.
; Apaga antes de criar, para reinstalar nao duplicar a regra.
!macro customInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="CDU 738"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="CDU 738" dir=in action=allow program="$INSTDIR\CDU 738.exe" enable=yes profile=private'
  ${if} $CduAtalho == "nao"
    Delete "$newDesktopLink"
  ${endif}
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    nsExec::Exec 'netsh advfirewall firewall delete rule name="CDU 738"'
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "CDU 738"
  ${endIf}
!macroend
