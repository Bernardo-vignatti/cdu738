; Paginas e passos extras do instalador. O resto e o modelo do electron-builder.

!ifndef BUILD_UNINSTALLER
  !include nsDialogs.nsh
  Var CduAtalho
  Var CduCaixa

  !define MUI_FINISHPAGE_TITLE "Tudo pronto para voar"
  !define MUI_FINISHPAGE_TEXT "Próximos passos, feitos uma vez só:$\r$\n$\r$\n1. Com o MSFS fechado, ligue a transmissão na página PMDG 737.$\r$\n$\r$\n2. Leia o QR Code com o tablet ou o celular.$\r$\n$\r$\n3. Carregue o avião e clique em Testar teclas."
  !define MUI_FINISHPAGE_RUN_TEXT "Abrir o CDU 738 agora"
  !define MUI_FINISHPAGE_LINK "Ver o guia no GitHub"
  !define MUI_FINISHPAGE_LINK_LOCATION "https://github.com/Bernardo-vignatti/cdu738/blob/main/README.pt-BR.md"
!endif

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "O FMC do 737 na sua mão"
  !define MUI_WELCOMEPAGE_TEXT "Este assistente instala o CDU 738 ${VERSION}.$\r$\n$\r$\nEle mostra o CDU do PMDG 737 no seu tablet ou celular, com a tela ao vivo e todas as teclas, pelo Wi-Fi de casa.$\r$\n$\r$\nVocê vai precisar do MSFS 2020 com o PMDG 737. Para só experimentar, o app tem um modo demonstração.$\r$\n$\r$\nClique em Próximo para continuar."
  !insertmacro skipPageIfUpdated
  !insertmacro MUI_PAGE_WELCOME
!macroend

; As funcoes ficam aqui porque so neste ponto o modelo ja definiu isUpdated.
!macro customPageAfterChangeDir
  Function cduPaginaOpcoes
    ${if} ${isUpdated}
      Abort
    ${endif}
    !insertmacro MUI_HEADER_TEXT "Do seu jeito" "Escolha como o CDU 738 vai aparecer no Windows."
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateCheckbox} 0 4u 100% 12u "Criar um atalho na área de trabalho"
    Pop $CduCaixa
    ${if} $CduAtalho != "nao"
      ${NSD_Check} $CduCaixa
    ${endif}
    ${NSD_CreateLabel} 12u 18u 95% 18u "O CDU 738 também aparece no menu Iniciar."
    Pop $0
    ${NSD_CreateLabel} 0 44u 100% 10u "O instalador também vai:"
    Pop $0
    ${NSD_CreateLabel} 12u 58u 95% 20u "Liberar o CDU 738 no firewall do Windows, só em redes privadas. Sem isso o tablet não alcança o PC."
    Pop $0
    ${NSD_CreateLabel} 12u 82u 95% 28u "Deixar o app pronto para iniciar com o Windows, escondido perto do relógio. Você desliga isso nas Configurações."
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
