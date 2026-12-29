# Segurança

## Modelo

O CDU 738 abre uma porta (7380) na rede local para entregar o painel. Não tem contas nem analytics. A única conexão com a internet é a consulta de versões novas no GitHub.

- Sem o código de acesso, o PC não envia a tela nem aceita teclas. Trocar o código desconecta todos os aparelhos.
- O WebSocket só aceita a página servida pelo próprio PC, para outros sites abertos no navegador não apertarem teclas.
- Pela rede só dá para ver a tela e apertar teclas do CDU. Configurações e arquivos ficam só na janela do PC.
- O instalador libera o app no firewall apenas em redes privadas.
- A conexão não é criptografada: quem consegue espiar o seu Wi-Fi vê o tráfego. Não exponha a porta à internet.

## Relatar um problema

Abra uma *issue* sem detalhes exploráveis pedindo um contato privado, ou use o [relato privado de vulnerabilidades](https://github.com/Bernardo-vignatti/cdu738/security/advisories/new) do GitHub.
