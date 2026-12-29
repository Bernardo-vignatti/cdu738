// O aplicativo do PC: janela, bandeja e ciclo de vida. Quem fala com o aviao e com
// o tablet e o Nucleo; a janela so conversa com este arquivo, nunca pela rede.
import { app, BrowserWindow, Menu, Notification, Tray, clipboard, dialog, ipcMain, nativeImage, nativeTheme, net, protocol, shell } from 'electron';
import { appendFileSync, mkdirSync, statSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import QRCode from 'qrcode';
import { Nucleo } from './ponte/nucleo.js';
import { ativarArquivo, msfsAberto, procurar } from './ponte/opcoes.js';
import { prepararAtualizacao } from './atualizacao.js';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const NOME = 'CDU 738';
const SITE = 'https://github.com/Bernardo-vignatti/cdu738';
const pastaExtra = process.argv.find(a => a.startsWith('--dados='))?.slice(8);

app.setName(NOME);
app.setAppUserModelId('br.vignatti.cdu738');
if (pastaExtra) app.setPath('userData', path.resolve(pastaExtra));
nativeTheme.themeSource = 'dark';
protocol.registerSchemesAsPrivileged([{ scheme: 'cdu', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(comecar);

let janela, bandeja, nucleo, atualizacao, saindo = false;
let opcoes = { arquivos: [], semArquivo: [] };
let qr = { ligacao: null, svg: '' };

async function comecar() {
  const dados = app.getPath('userData');
  const log = path.join(dados, 'cdu738.log');
  mkdirSync(dados, { recursive: true });
  try { if (statSync(log).size > 1e6) renameSync(log, log + '.antigo'); } catch {}
  nucleo = new Nucleo({ arquivo: path.join(dados, 'config.json') });
  nucleo.on('registro', l => { try { appendFileSync(log, `${l.quando} ${l.texto}\n`); } catch {} });
  process.on('uncaughtException', e => nucleo.anotar(`Erro: ${e.stack ?? e}`));
  process.on('unhandledRejection', e => nucleo.anotar(`Erro: ${e?.stack ?? e}`));

  if (process.argv.includes('--demo')) nucleo.config.definir({ demo: true });
  aplicarInicio();

  // So as duas pastas de interface ficam visiveis para a janela.
  protocol.handle('cdu', pedido => {
    const arquivo = path.join(RAIZ, decodeURIComponent(new URL(pedido.url).pathname));
    const dentro = ['desktop', 'painel'].some(p => arquivo.startsWith(path.join(RAIZ, p) + path.sep));
    return dentro ? net.fetch(pathToFileURL(arquivo).href) : new Response('', { status: 404 });
  });

  atualizacao = prepararAtualizacao({ anotar: t => nucleo.anotar(t), aoMudar: enviarResumo });
  nucleo.on('mudou', () => { ligarEspelho(); enviarResumo(); });
  criarBandeja();
  await nucleo.iniciar();
  await verOpcoes();
  if (!process.argv.includes('--bandeja')) abrir();
}

app.on('second-instance', () => abrir());
app.on('activate', () => abrir());
app.on('window-all-closed', () => {}); // continua na bandeja
app.on('before-quit', async e => {
  if (saindo || !nucleo) return;
  e.preventDefault();
  saindo = true;
  await Promise.race([nucleo.parar().catch(() => {}), new Promise(r => setTimeout(r, 2000))]);
  app.quit();
});

function aplicarInicio() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  app.setLoginItemSettings({ openAtLogin: nucleo.config.valores.iniciarComWindows, name: NOME, args: ['--bandeja'] });
}

async function verOpcoes() {
  try { opcoes = await procurar(); } catch (e) { nucleo.anotar(`Opcoes do PMDG: ${e.message}`); }
  enviarResumo();
}

// ------------------------------------------------------------ janela

function abrir() {
  if (!nucleo) return;
  if (janela) { if (janela.isMinimized()) janela.restore(); janela.show(); janela.focus(); return; }
  janela = new BrowserWindow({
    width: 1180, height: 780, minWidth: 900, minHeight: 620, show: false, title: NOME,
    backgroundColor: '#12110F', icon: path.join(RAIZ, '..', 'assets', 'bandeja@2x.png'), autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#171512', symbolColor: '#B9B2A6', height: 34 },
    webPreferences: { preload: path.join(RAIZ, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  janela.setMenu(null);
  janela.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith(SITE)) shell.openExternal(url); return { action: 'deny' }; });
  janela.webContents.on('will-navigate', e => e.preventDefault());
  janela.webContents.session.setPermissionRequestHandler((_, __, responder) => responder(false));
  janela.once('ready-to-show', () => janela.show());
  janela.on('show', () => { enviarResumo(); enviarEspelho(); });
  janela.on('focus', verOpcoes);
  janela.on('close', e => {
    if (saindo) return;
    e.preventDefault();
    janela.hide();
    if (!nucleo.config.valores.avisouSegundoPlano) {
      nucleo.config.definir({ avisouSegundoPlano: true });
      if (Notification.isSupported()) new Notification({ title: 'O CDU 738 continua ligado', body: 'Ele fica na bandeja, perto do relógio. Para fechar de vez, use Sair no menu do ícone.' }).show();
    }
  });
  janela.on('closed', () => { janela = null; });
  janela.loadURL('cdu://app/desktop/index.html');
}

const enviar = (canal, dados) => { if (janela && !janela.isDestroyed() && janela.isVisible()) janela.webContents.send(canal, dados); };

let espelhado;
function ligarEspelho() {
  if (espelhado === nucleo.aviao) return;
  espelhado = nucleo.aviao;
  espelhado.on('tela', i => { if (i === 0) enviar('tela', espelhado.telas[0]); });
  espelhado.on('luzes', () => enviar('luzes', espelhado.luzes[0]));
  enviarEspelho();
}
function enviarEspelho() {
  enviar('tela', nucleo.aviao?.telas[0] ?? null);
  enviar('luzes', nucleo.aviao?.luzes[0] ?? null);
}

async function resumo() {
  const r = nucleo.resumo();
  if (qr.ligacao !== r.ligacao) {
    qr = { ligacao: r.ligacao, svg: r.ligacao ? await QRCode.toString(r.ligacao, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }) : '' };
  }
  return { ...r, qr: qr.svg, opcoes, versao: app.getVersion(), pasta: app.getPath('userData'), atualizacao: atualizacao.estado };
}
async function enviarResumo() {
  const r = await resumo();
  enviar('resumo', r);
  atualizarBandeja(r);
}

// ------------------------------------------------------------ bandeja

function criarBandeja() {
  bandeja = new Tray(nativeImage.createFromPath(path.join(RAIZ, '..', 'assets', 'bandeja.png')));
  bandeja.on('click', abrir);
}
let menuAtual = '';
function atualizarBandeja(r) {
  if (!bandeja || bandeja.isDestroyed()) return;
  const situacao = r.erro ? 'Precisa de atenção' : r.demo ? 'Modo demonstração' : { procurando: 'Esperando o MSFS', 'sem-cdu': 'Esperando o CDU', pronto: 'Ligado ao simulador' }[r.situacao];
  const n = r.aparelhos.length;
  const aparelhos = n === 0 ? 'Nenhum aparelho conectado' : n === 1 ? '1 aparelho conectado' : `${n} aparelhos conectados`;
  if (menuAtual === situacao + aparelhos + r.demo) return; // refazer o menu fecharia ele na cara do usuario
  menuAtual = situacao + aparelhos + r.demo;
  bandeja.setToolTip(`${NOME}: ${situacao}`);
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir o CDU 738', click: abrir },
    { type: 'separator' },
    { label: situacao, enabled: false },
    { label: aparelhos, enabled: false },
    { type: 'separator' },
    { label: 'Modo demonstração', type: 'checkbox', checked: r.demo, click: () => nucleo.definir({ demo: !r.demo }) },
    { label: 'Sair', click: () => app.quit() },
  ]));
}

// ------------------------------------------------------------ acoes da janela

const EDITAVEIS = ['porta', 'rede', 'demo', 'iniciarComWindows'];
const fecharMsfs = async () => { if (await msfsAberto()) throw new Error('Feche o MSFS primeiro. Ele grava por cima deste arquivo ao fechar.'); };

const ACOES = {
  resumo,
  espelho: () => enviarEspelho(),
  async definir(mudancas) {
    if (!mudancas || typeof mudancas !== 'object' || Object.keys(mudancas).some(k => !EDITAVEIS.includes(k))) throw new Error('Preferência desconhecida.');
    await nucleo.definir(mudancas);
    if ('iniciarComWindows' in mudancas) aplicarInicio();
  },
  novoCodigo: () => nucleo.novoCodigo(),
  testarTeclas: () => nucleo.testarTeclas(),
  verOpcoes,
  async ativarOpcoes() {
    await fecharMsfs();
    for (const { arquivo, pronto } of opcoes.arquivos) if (!pronto && await ativarArquivo(arquivo)) nucleo.anotar(`Transmissao ativada em ${path.basename(arquivo)}`);
    await verOpcoes();
  },
  async escolherOpcoes() {
    const r = await dialog.showOpenDialog(janela, { title: 'Escolha o arquivo de opções do PMDG 737', properties: ['openFile'], filters: [{ name: 'Opções do PMDG', extensions: ['ini'] }] });
    if (r.canceled) return false;
    if (!/options\.ini$/i.test(r.filePaths[0])) throw new Error('Escolha o arquivo que termina com Options.ini, na pasta work do avião.');
    await fecharMsfs();
    await ativarArquivo(r.filePaths[0]);
    await verOpcoes();
    return true;
  },
  copiarEndereco: () => clipboard.writeText(nucleo.resumo().ligacao),
  abrirNoPc: () => { const { porta, codigo } = nucleo.config.valores; return shell.openExternal(`http://localhost:${porta}/?c=${codigo}`); },
  abrirPasta: () => shell.openPath(app.getPath('userData')),
  abrirSite: () => shell.openExternal(SITE),
  copiarDiagnostico() {
    const { codigo, ligacao, ...r } = nucleo.resumo(); // o codigo de acesso fica de fora
    clipboard.writeText([`CDU 738 ${app.getVersion()} · ${process.platform} ${process.getSystemVersion()}`, JSON.stringify(r),
      'Opcoes: ' + (opcoes.arquivos.map(a => `${a.aviao}/${path.basename(a.arquivo)}=${a.pronto ? 'pronto' : 'falta'}`).join(', ') || 'nenhuma'),
      ...nucleo.registro.slice(-60).map(l => `${l.quando} ${l.texto}`)].join('\n'));
  },
  procurarAtualizacao: () => atualizacao.procurar(),
  instalarAtualizacao: () => atualizacao.instalar(() => { saindo = true; }),
  sair: () => { setImmediate(() => app.quit()); },
};

ipcMain.handle('acao', async (evento, nome, valor) => {
  if (!evento.senderFrame?.url.startsWith('cdu://app/') || !Object.hasOwn(ACOES, nome)) return { erro: 'Ação desconhecida.' };
  try { return { valor: await ACOES[nome](valor) }; }
  catch (e) { nucleo.anotar(`${nome}: ${e.message}`); return { erro: e.message }; }
});
