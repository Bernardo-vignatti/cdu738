# CLAUDE.md: contexto do projeto

Documento de handoff. Leia antes de mexer em qualquer arquivo.

## O que é

App de Windows (Electron) que mostra o CDU do PMDG 737 do MSFS 2020 num tablet ou celular, pelo Wi-Fi. O aparelho só abre uma página; toda decisão mora no PC.

Irmão do COM Radio (`ivao-com-radio`): mesma linguagem visual e mesma organização, com identidade própria (cinza quente do painel do 737 e magenta para o que está ativo).

## Arquitetura

- `app/main.js`: janela, bandeja, instância única, ações da janela. Só ele usa o Electron, junto com `atualizacao.js` e `preload.cjs`.
- `app/ponte/nucleo.js`: junta avião, servidor e preferências. Roda sem Electron, por isso os testes o usam direto.
- `app/ponte/pmdg.js`: SimConnect. `simulada.js` tem a mesma interface, para a demonstração.
- `app/ponte/servidor.js`: HTTP com o painel e WebSocket em `/ws?c=<código>`.
- `app/painel/`: página do aparelho. `cdu.js`, `tela.js` e `demo.js` também são usados pelo PC.
- `app/desktop/`: janela do PC, servida por `cdu://app/`. Fala com o `main.js` pelo `preload.cjs`, nunca pela rede.

## Protocolo do WebSocket

- PC para aparelho, binário: 1 byte com o lado (0 ou 1) e os 1009 bytes da tela como o avião manda.
- PC para aparelho, JSON: `{t:"estado",sim,tela:[],demo}` e `{t:"luzes",luzes:[]}`.
- Aparelho para PC: `{t:"tecla",cdu,k}` e `{t:"oi",tipo}`.
- Código errado: o PC fecha com 4401 sem mandar nada antes.

## Decisões e o porquê

- **Quatro formas de enviar tecla** (`METODOS`). As fontes públicas divergem sobre qual o avião aceita. O teste lê a tela de volta para descobrir. Mantenha as quatro: a certa pode mudar com a versão do PMDG.
- **Luzes no deslocamento 543** de `PMDG_NG3_Data`, calculado de uma transcrição não oficial do `PMDG_NG3_SDK.h`. Se algum byte não for 0 ou 1, a leitura é ignorada.
- **HTTP sem certificado.** O painel não precisa abrir com o PC desligado, então não vale o custo de instalar uma CA como no COM. O preço: sem Wake Lock (o NoSleep contorna) e sem service worker.
- **Código de acesso na URL**, para o ícone da tela de início guardar o código: no iOS ele não divide o `localStorage` com o Safari.
- **O arquivo de opções só muda com um clique e com o MSFS fechado**, com cópia ao lado. O resto do conteúdo é preservado linha a linha.

## Testes

- `npm test`: núcleo, sem Electron. Inclui `tests/msfs-falso.mjs`, um simulador que fala o protocolo do SimConnect byte a byte.
- `tests/app.e2e.mjs` e `tests/voo.e2e.mjs`: o app inteiro com um navegador de celular. Aceitam o caminho do app instalado; é assim que o GitHub Actions testa o instalador no Windows.
- `tools/instalador.ps1`: clica pelas páginas do instalador e fotografa cada uma.
- `tests/atualizacao.e2e.mjs`: instala a última versão publicada e atualiza para a nova pelo botão do app. Os dois só rodam no Windows do GitHub Actions.

## Convenções

Código em português; comentários sem acento; tudo que o usuário vê (app, painel, instalador, releases) em inglês. Português só no `README.pt-BR.md`. Sem framework e sem build no front. `README.md` em inglês e `README.pt-BR.md` iguais: mudou um, muda o outro. Os prints saem de `npm run prints`.

A versão mora no `package.json`. Para publicar: mude a versão, escreva `docs/versoes/v<versão>.md`, faça o commit e crie a tag `v<versão>`. O GitHub testa e anexa o instalador.
