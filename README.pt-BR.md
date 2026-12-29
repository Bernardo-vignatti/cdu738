<div align="center">

<img src="app/painel/icone-180.png" width="88" alt="CDU 738">

# CDU 738

**O CDU do PMDG 737-800 no tablet ou no celular, para o Microsoft Flight Simulator 2020.**<br>
Tela ao vivo, todas as teclas e as luzes, pelo seu Wi-Fi. Nada para instalar no aparelho.

[![Testes](https://github.com/Bernardo-vignatti/cdu738/actions/workflows/tests.yml/badge.svg)](https://github.com/Bernardo-vignatti/cdu738/actions/workflows/tests.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-FF8CF6)](LICENSE)
![Windows](https://img.shields.io/badge/PC-Windows%2010%2F11-4B4741)
![MSFS](https://img.shields.io/badge/sim-MSFS%202020-4B4741)
![PMDG](https://img.shields.io/badge/avi%C3%A3o-PMDG%20737-4B4741)
![Electron](https://img.shields.io/badge/Electron-45-47848f?logo=electron&logoColor=white)

[**Baixar**](https://github.com/Bernardo-vignatti/cdu738/releases/latest) · [Read in English](README.md)

<p align="center">
  <img src="docs/tablet.png" width="330" alt="Tablet com o CDU inteiro: página LEGS na tela preta, teclas laterais, de função, letras e números">
  &nbsp;
  <img src="docs/celular.png" width="215" alt="Celular com o mesmo CDU, teclas mais altas e a luz EXEC acesa">
</p>
<p align="center">
  <img src="docs/pc-painel.png" width="640" alt="Painel do app no PC com cartões de estado, lista de preparação, espelho do CDU e QR Code">
</p>

</div>

## Por que existe

Programar o FMC com o mouse é dar zoom, clicar em teclas minúsculas e perder a vista de fora. O CDU 738 coloca o CDU no tablet ou no celular que você já tem, num tamanho feito para os dedos. Ele se parece com o da cabine porque a tela é a do próprio avião.

## Recursos

| | |
|---|---|
| 📟 **Tela ao vivo** | A tela de 24 × 14 que o avião desenha, com cores, letra pequena e destaques. |
| ⌨️ **Todas as teclas** | Laterais, páginas, letras e números. A tecla sai no toque, e segurar CLR repete. |
| 💡 **Luzes** | EXEC, MSG, CALL, FAIL e OFST. |
| 📱 **Tablet e celular** | Três formatos: o fiel, o lado a lado com o aparelho deitado e o de teclas mais altas no celular. |
| 👨‍✈️ **Comandante e copiloto** | Cada aparelho escolhe o seu lado. Vários podem conectar ao mesmo tempo. |
| 🔳 **QR Code** | Leia uma vez. Um código de acesso impede que outras pessoas da rede entrem. |
| 🖥️ **Painel no PC** | Estado, espelho do CDU e configurações, na bandeja do sistema. |
| 🧪 **Demonstração** | Um CDU de mentira para experimentar tudo sem o simulador. |
| ⬆️ **Atualiza sozinho** | Acha versões novas no GitHub e instala com um clique. |

## Como funciona

O PMDG publica o CDU em áreas de dados do SimConnect. O app lê isso no PC e repassa ao navegador do aparelho.

| O quê | Como |
|---|---|
| Tela | `PMDG_NG3_CDU_0` e `_1`: 24 × 14 células com símbolo, cor e marcas |
| Luzes | Os campos do CDU em `PMDG_NG3_Data` |
| Teclas | Os eventos do próprio avião, números 70166 a 70234 (comandante) e 72 acima (copiloto) |

```
Tablet ou celular (qualquer navegador)
   │  WebSocket no seu Wi-Fi, com código de acesso
   ▼
CDU 738.exe ── janela, bandeja e atualização (app/main.js)
   ├── servidor.js   entrega o painel, repassa telas e teclas
   ├── pmdg.js       SimConnect: lê o CDU, aperta as teclas
   ├── opcoes.js     liga a transmissão do CDU no PMDG
   └── simulada.js   o CDU de demonstração
```

As fontes públicas divergem sobre como o avião aceita teclas vindas de fora. O app conhece quatro formas, e o botão **Test keys** acha a certa: digita uma letra de cada jeito, vê qual aparece na tela, apaga e guarda.

## Requisitos

- Windows 10 ou 11 com o Microsoft Flight Simulator 2020
- PMDG 737 para MSFS 2020
- Um tablet ou celular no mesmo Wi-Fi que o PC

## Começo rápido

1. Baixe o `CDU-738-Setup-<versão>.exe` na [última versão](../../releases/latest) e rode. Ele libera o app no firewall do Windows em redes **privadas**.
   - O instalador não tem assinatura digital, então o SmartScreen pode avisar: clique em **Mais informações › Executar assim mesmo**.
   - Seu Wi-Fi precisa estar como rede **privada** no Windows.
2. Com o MSFS **fechado**, abra a página **PMDG 737** e clique em **Turn on broadcast**. Uma cópia de cada arquivo é guardada.
3. Leia o QR Code com o aparelho.
4. Carregue o PMDG 737, ligue a energia e clique em **Test keys**.

Depois disso é só abrir o simulador: o app inicia com o Windows e se conecta sozinho.

No iPad e no iPhone, **Compartilhar › Adicionar à Tela de Início** abre o painel em tela cheia.

## Problemas comuns

**O aparelho não abre a página.** Confira se ele está no mesmo Wi-Fi e se o Windows trata a rede como privada. Com VPN ou placas virtuais, escolha outra rede na página **Tablet and phone**.

**"Waiting for the CDU" com o avião carregado.** A transmissão está desligada. Feche o MSFS, ligue na página **PMDG 737** e abra de novo.

**A tela aparece, mas as teclas não fazem nada.** Use **Test keys**. Se nenhuma forma funcionar, **Settings › Copy diagnostics** copia um relatório para abrir uma [issue](../../issues).

**O ícone na tela de início parou de funcionar.** O endereço do PC mudou. Leia o QR Code de novo ou reserve um endereço para o PC no roteador.

## Desenvolvimento

Precisa do Node.js 20.17 ou mais novo.

```powershell
npm install
npm run demo      # abre o app com o CDU de demonstração
npm test          # tela, teclas, protocolo do SimConnect, código de acesso, arquivos do PMDG
npm run build     # instalador em dist\
npm run prints    # refaz as imagens deste README (precisa do Playwright)
```

As interfaces são HTML, CSS e JavaScript puros, sem etapa de build: o painel do aparelho em `app/painel/` e a janela do PC em `app/desktop/`. A janela fala com o app pela ponte do Electron, nunca pela rede. Os testes em `tests/*.e2e.mjs` usam o app de verdade com um navegador de celular e um simulador falso que fala o protocolo do SimConnect. Enviar uma tag `v*` compila, instala e testa o app no Windows e depois publica a versão.

## Limitações conhecidas

- Só o PMDG 737 para MSFS 2020.
- O navegador só mantém a tela acesa depois do primeiro toque, e isso depende do aparelho.
- A conexão não é criptografada. Use na rede de casa e nunca abra a porta para a internet.
- O instalador não tem assinatura digital, e a interface é em inglês.

## Créditos

- [node-simconnect](https://github.com/EvenAR/node-simconnect) (LGPL-3.0), [ws](https://github.com/websockets/ws), [NoSleep.js](https://github.com/richtr/NoSleep.js) e [node-qrcode](https://github.com/soldair/node-qrcode) (MIT).
- Fonte [B612](https://b612-font.com/), criada pela Airbus para telas de cabine (OFL).

## Aviso

O CDU 738 é um projeto independente, sem vínculo nem apoio da PMDG, da Boeing ou da Microsoft. Só para simulação.

## Licença

[MIT](LICENSE) © 2026 Bernardo Vignatti
