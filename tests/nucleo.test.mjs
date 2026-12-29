import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { mkdtemp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import simconnect from 'node-simconnect';
import { WebSocket } from 'ws';
import { Quadro, decodificar, textoDaLinha, evento, TECLAS, TAMANHO_TELA, PEQUENA, INVERTIDA } from '../app/painel/cdu.js';
import { CduDemo } from '../app/painel/demo.js';
import { ativar } from '../app/ponte/ini.js';
import { Pmdg, METODOS } from '../app/ponte/pmdg.js';
import { descobrir } from '../app/ponte/testar-teclas.js';
import { Config, valido } from '../app/ponte/config.js';
import { Nucleo } from '../app/ponte/nucleo.js';
import { MsfsFalso } from './msfs-falso.mjs';
import { redes } from '../app/ponte/rede.js';
import { ativarArquivo, basesDoMsfs, procurar } from '../app/ponte/opcoes.js';

const { RawBuffer, open: abrirSimConnect } = simconnect;
const pasta = () => mkdtemp(path.join(os.tmpdir(), 'cdu738-'));
// O sistema escolhe: no Windows, uma porta sorteada pode cair numa faixa reservada.
const portaLivre = () => new Promise(ok => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const pausa = ms => new Promise(r => setTimeout(r, ms));

test('números das teclas iguais aos do SDK', () => {
  assert.equal(TECLAS.size, 69);
  const sdk = { L1: 70166, R6: 70177, INIT_REF: 70178, EXEC: 70188, NEXT_PAGE: 70192, 1: 70193, DOT: 70202, 0: 70203, PLUS_MINUS: 70204, A: 70205, Z: 70230, SPACE: 70231, DEL: 70232, SLASH: 70233, CLR: 70234 };
  for (const [k, n] of Object.entries(sdk)) assert.equal(evento(k, 0), n, k);
  assert.equal(evento('L1', 1), 70238);
});

test('decodifica a tela por colunas, com cor, tamanho e símbolos', () => {
  const b = new Uint8Array(TAMANHO_TELA);
  b.set([0x41, 3, PEQUENA | INVERTIDA], (2 * 14 + 5) * 3); // coluna 2, linha 5
  b.set([0xea, 0, 0], 0);
  const t = decodificar(b);
  assert.deepEqual(t.linhas[5][2], { s: 'A', cor: 'magenta', pequena: true, invertida: true, inativa: false });
  assert.equal(t.linhas[0][0].s, '☐');
  assert.equal(t.ligado, false);
  const q = new Quadro(); q.escrever(13, 0, 'SBGR/10L');
  assert.equal(textoDaLinha(decodificar(q.bytes), 13).trim(), 'SBGR/10L');
});

test('todas as páginas da demonstração desenham e aceitam as laterais', () => {
  for (const k of TECLAS.keys()) {
    const d = new CduDemo(); d.tecla(k); d.quadro();
    for (const s of ['', 'ABCDE', '12.5', 'DELETE']) for (const l of ['L', 'R']) for (let n = 1; n < 7; n++) { d.digitado = s; d.tecla(l + n); assert.equal(d.quadro().length, TAMANHO_TELA); }
  }
});

test('demonstração: digita, insere, ativa e executa', () => {
  const d = new CduDemo();
  const linha = l => textoDaLinha(decodificar(d.quadro()), l);
  for (const k of 'SBSP') d.tecla(k);
  assert.match(linha(13), /^SBSP/);
  d.tecla('L1');
  assert.match(linha(2), /^SBSP/);
  assert.equal(linha(13).trim(), '');
  d.tecla('R6'); assert.equal(d.luzes.exec, true);
  d.tecla('EXEC'); assert.equal(d.luzes.exec, false);
  d.tecla('9'); d.tecla('R1');
  assert.match(linha(13), /INVALID ENTRY/); assert.equal(d.luzes.msg, true);
  d.tecla('CLR'); assert.match(linha(13), /^9 /);
});

test('opções: ativa sem perder conteúdo e sem repetir', () => {
  const a = ativar('; nota\r\n[Geral]\r\nX=1\r\n\r\n[SDK]\r\nEnableDataBroadcast=0\r\n\r\n[Fim]\r\nY=2\r\n');
  assert.equal(a, '; nota\r\n[Geral]\r\nX=1\r\n\r\n[SDK]\r\nEnableDataBroadcast=1\r\nEnableCDUBroadcast.0=1\r\nEnableCDUBroadcast.1=1\r\n\r\n[Fim]\r\nY=2\r\n');
  assert.equal(ativar(a), a);
  const b = ativar('[Geral]\nX=1\n');
  assert.equal(b, '[Geral]\nX=1\n\n[SDK]\nEnableDataBroadcast=1\nEnableCDUBroadcast.0=1\nEnableCDUBroadcast.1=1\n');
  assert.equal(ativar(b), b);
});

// Simulador falso: aceita so um dos metodos de envio e devolve a letra na tela.
class SimFalso extends EventEmitter {
  constructor(aceita) { super(); this.aceita = aceita; this.texto = ''; this.mapas = new Map(); this.pedidos = []; }
  mapClientDataNameToID() {} addToClientDataDefinition() {} close() { this.fechado = true; }
  requestClientData(area, pedido) { this.pedidos.push(pedido); if (pedido === 0) queueMicrotask(() => this.mostrar()); }
  mapClientEventToSimEvent(id, nome) { this.mapas.set(id, nome); }
  dado(requestID, bytes) { this.emit('clientData', { requestID, data: new RawBuffer(Buffer.from(bytes)) }); }
  mostrar() { const q = new Quadro(); q.escrever(13, 0, this.texto); this.dado(0, q.bytes); }
  chegou(metodo, id) {
    if (metodo !== this.aceita) return;
    const k = [...TECLAS].find(([, n]) => n === id)[0];
    this.texto = k === 'CLR' ? this.texto.slice(0, -1) : this.texto + k;
    queueMicrotask(() => this.mostrar());
  }
  transmitClientEvent(_, id, valor) {
    const nome = this.mapas.get(id);
    if (nome === 'ROTOR_BRAKE') this.chegou('rotor', 0x11000 + (valor - 1) / 100);
    else if (valor === 1) this.chegou('evento', +nome.slice(1));
    else if (valor === 0x20000000) this.chegou('mouse', +nome.slice(1));
  }
  setClientData(a, d, r, n, t, b) { this.chegou('controle', b.readUInt32LE(0)); }
}

for (const metodo of METODOS) test(`descobre sozinho o método "${metodo}" e limpa a letra de teste`, async t => {
  const sim = new SimFalso(metodo);
  const p = new Pmdg({ abrir: async () => ({ handle: sim }) }).iniciar();
  t.after(() => p.parar());
  await once(p, 'tela');
  assert.equal(await descobrir(p, 0, 200), metodo);
  await pausa(10);
  assert.equal(sim.texto, '');
});

test('luzes do CDU e reconexão quando o simulador fecha', async t => {
  const sims = [];
  const p = new Pmdg({ espera: 20, abrir: async () => { sims.push(new SimFalso('evento')); return { handle: sims.at(-1) }; } }).iniciar();
  t.after(() => p.parar());
  await once(p, 'tela');
  sims[0].dado(2, [1, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
  assert.equal(p.luzes[0].exec, true); assert.equal(p.luzes[1].msg, true); assert.equal(p.luzes[0].msg, false);
  sims[0].dado(2, [77, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
  assert.equal(p.luzes[0].exec, true, 'dado estranho é ignorado');
  sims[0].emit('quit'); sims[0].emit('close');
  assert.equal(p.estado, 'procurando'); assert.equal(p.telas[0], null); assert.equal(sims[0].fechado, true);
  await once(p, 'tela');
  assert.equal(sims.length, 2);
});

// Nucleo de verdade, com porta livre, em demonstracao.
async function abrirNucleo(t, extra = {}) {
  const n = new Nucleo({ arquivo: path.join(await pasta(), 'config.json'), listarRedes: () => [{ nome: 'Wi-Fi', ip: '127.0.0.1' }], ...extra });
  n.config.definir({ demo: !extra.criarAviao, porta: await portaLivre() });
  await n.iniciar();
  t.after(() => n.parar());
  const { porta, codigo } = n.config.valores;
  return { n, casa: `127.0.0.1:${porta}`, codigo };
}
const ligar = (casa, codigo, origin = `http://${casa}`) => {
  const ws = new WebSocket(`ws://${casa}/ws?c=${codigo}`, { origin });
  ws.quadros = []; ws.textos = [];
  ws.on('message', (d, bin) => { if (bin) ws.quadros.push(d); else ws.textos.push(JSON.parse(d)); });
  return ws;
};

test('servidor: codigo, origem, tela, tecla, aparelhos e arquivos fora da pasta', async t => {
  const { n, casa, codigo } = await abrirNucleo(t);
  await assert.rejects(once(ligar(casa, codigo, 'http://exemplo.com'), 'open'));

  for (const errado of ['', 'AAAAAAAA', codigo + 'X']) {
    const ruim = ligar(casa, errado);
    assert.equal((await once(ruim, 'close'))[0], 4401);
    assert.deepEqual([ruim.quadros.length, ruim.textos.length], [0, 0], 'nada vaza sem o codigo');
  }
  assert.deepEqual(n.aparelhos, []);

  const ws = ligar(casa, codigo.toLowerCase());
  await once(ws, 'open'); await pausa(60);
  assert.deepEqual(ws.quadros.map(q => [q[0], q.length]), [[0, 1010], [1, 1010]]);
  for (const m of ['lixo', 'null', '{"t":"tecla","cdu":7,"k":"A"}', '{"t":"tecla","cdu":0,"k":"NAOEXISTE"}', '{"t":"oi","tipo":"<b>x</b>"}', '{"t":"oi","tipo":"Tablet"}', '{"t":"tecla","cdu":1,"k":"Q"}']) ws.send(m);
  await pausa(60);
  assert.equal(ws.quadros.length, 3);
  assert.match(textoDaLinha(decodificar(ws.quadros[2].subarray(1)), 13), /^Q/);
  assert.deepEqual(n.resumo().aparelhos, ['Tablet']);

  assert.equal((await fetch(`http://${casa}/`)).status, 200);
  for (const u of ['/..%2f..%2fpackage.json', '/%2e%2e/ponte/nucleo.js', '/..%2fmain.js', '/%zz', '/nada.js']) assert.equal((await fetch(`http://${casa}${u}`)).status, 404, u);
  ws.close(); await pausa(60);
  assert.deepEqual(n.aparelhos, []);
});

test('nucleo: trocar o codigo derruba os aparelhos e o codigo velho deixa de valer', async t => {
  const { n, casa, codigo } = await abrirNucleo(t);
  const ws = ligar(casa, codigo);
  await once(ws, 'open');
  const fim = once(ws, 'close');
  await n.novoCodigo();
  await fim;
  assert.notEqual(n.config.valores.codigo, codigo);
  assert.equal((await once(ligar(casa, codigo), 'close'))[0], 4401);
  const bom = ligar(casa, n.config.valores.codigo);
  await once(bom, 'open'); await pausa(40);
  assert.equal(bom.quadros.length, 2);
  assert.ok(n.resumo().ligacao.endsWith('?c=' + n.config.valores.codigo));
  assert.equal(n.resumo().rede, 'Wi-Fi');
});

test('nucleo: porta ocupada vira aviso e trocar a porta resolve', async t => {
  const { n } = await abrirNucleo(t);
  const { n: outro } = await abrirNucleo(t);
  await outro.definir({ porta: n.config.valores.porta });
  assert.match(outro.resumo().erro, /already in use/);
  assert.equal(outro.resumo().ligacao, '');
  await outro.definir({ porta: await portaLivre() });
  assert.equal(outro.resumo().erro, '');
});

test('nucleo: teste das teclas grava o metodo e o tablet passa a usa-lo', async t => {
  const sim = new SimFalso('rotor');
  const { n, casa, codigo } = await abrirNucleo(t, { criarAviao: o => new Pmdg({ ...o, abrir: async () => ({ handle: sim }) }) });
  await pausa(30);
  assert.equal(n.situacao, 'pronto');
  await n.testarTeclas();
  assert.deepEqual([n.config.valores.metodo, n.config.valores.teclasTestadas], ['rotor', true]);
  const ws = ligar(casa, codigo);
  await once(ws, 'open');
  ws.send('{"t":"tecla","cdu":0,"k":"5"}');
  await pausa(60);
  assert.equal(sim.texto, '5');
  await assert.rejects(n.testarTeclas(), /last line/); // nao digita por cima do que o piloto escreveu
  sim.emit('quit');
  await pausa(40);
  assert.equal(ws.textos.at(-1).sim, false);
});

for (const aceita of METODOS) test(`protocolo real do SimConnect, aviao que aceita "${aceita}"`, async t => {
  const msfs = new MsfsFalso({ aceita, atraso: aceita === 'mouse' ? 350 : 5 });
  await msfs.abrir({ port: 0, host: '127.0.0.1' });
  t.after(() => msfs.fechar());
  const abrir = (nome, protocolo) => abrirSimConnect(nome, protocolo, { remote: { host: '127.0.0.1', port: msfs.porta } });
  const { n, casa, codigo } = await abrirNucleo(t, { criarAviao: o => new Pmdg({ ...o, abrir, espera: 60 }) });
  const ate = async (f, o) => { for (let i = 0; i < 100 && !f(); i++) await pausa(20); assert.ok(f(), o); };

  await ate(() => n.situacao === 'sem-cdu', 'MSFS aberto, sem aviao');
  await assert.rejects(n.testarTeclas(), /Load the PMDG/);
  await pausa(150);
  msfs.carregarAviao();
  await ate(() => n.situacao === 'pronto', 'aviao carregado depois');
  assert.deepEqual(n.aviao.telas[0], Buffer.from(msfs.cdus[0].quadro()));

  if (aceita === 'mouse') assert.equal(await descobrir(n.aviao, 0, 250), 'mouse', 'resposta mais lenta que a espera');
  await n.testarTeclas();
  assert.equal(n.config.valores.metodo, aceita);
  assert.equal(msfs.cdus[0].digitado, '', 'nao sobra letra de teste');

  const ws = ligar(casa, codigo);
  await once(ws, 'open');
  for (const k of ['S', 'B', 'S', 'P', 'L1', 'R6']) ws.send(JSON.stringify({ t: 'tecla', cdu: 0, k }));
  ws.send('{"t":"tecla","cdu":1,"k":"SLASH"}');
  await ate(() => n.aviao.luzes[0]?.exec, 'luz EXEC');
  assert.equal(msfs.cdus[0].d.origem, 'SBSP');
  assert.equal(msfs.cdus[1].digitado, '/');
  await ate(() => ws.quadros.some(q => q[0] === 0 && /^SBSP/.test(textoDaLinha(decodificar(q.subarray(1)), 2))), 'tela no aparelho');
  for (const k of TECLAS.keys()) for (const cdu of [0, 1]) n.aviao.tecla(cdu, k);
  await pausa(60);
  assert.equal(msfs.recusas, 0, 'nenhum pacote invalido');

  await msfs.fechar();
  await ate(() => n.situacao === 'procurando', 'MSFS fechado');
});

test('preferencias: guarda, recupera e ignora lixo', async () => {
  const arquivo = path.join(await pasta(), 'sub', 'config.json');
  const c = new Config(arquivo);
  c.definir({ porta: 9000 });
  assert.deepEqual(new Config(arquivo).valores, c.valores);
  assert.throws(() => c.definir({ porta: 80 }));
  assert.equal(valido('toString', 1), false);
  await writeFile(arquivo, '{"porta":"x","metodo":"evento","codigo":"ruim"');
  assert.equal(new Config(arquivo).valores.porta, 7380);
});

test('redes: placas virtuais ficam por ultimo', () => {
  const r = (address, internal = false) => [{ family: 'IPv4', address, internal }];
  const lista = redes({ 'vEthernet (Default Switch)': r('172.20.0.1'), 'Loopback': r('127.0.0.1', true), 'ProtonVPN': r('10.2.0.2'), 'Sem DHCP': r('169.254.1.1'), 'Wi-Fi': r('192.168.1.20') });
  assert.deepEqual(lista.map(x => x.nome), ['Wi-Fi', 'vEthernet (Default Switch)', 'ProtonVPN']);
});

test('opcoes do PMDG: acha Store e Steam, guarda copia e liga', async () => {
  const raiz = await pasta();
  const bases = basesDoMsfs({ LOCALAPPDATA: path.join(raiz, 'L'), APPDATA: path.join(raiz, 'R') });
  const [a, b] = [path.join(bases[0], 'pmdg-aircraft-738', 'work'), path.join(bases[1], 'pmdg-aircraft-737', 'work')];
  await mkdir(a, { recursive: true }); await mkdir(b, { recursive: true });
  await writeFile(path.join(a, '737NG3_Options.ini'), '[A]\r\nX=1\r\n');
  const antes = await procurar(bases);
  assert.deepEqual(antes.arquivos.map(x => [x.aviao, x.pronto]), [['pmdg-aircraft-738', false]]);
  assert.deepEqual(antes.semArquivo, ['pmdg-aircraft-737']);
  assert.equal(await ativarArquivo(antes.arquivos[0].arquivo), true);
  assert.equal(await ativarArquivo(antes.arquivos[0].arquivo), false);
  assert.equal((await procurar(bases)).arquivos[0].pronto, true);
  const copia = (await readdir(a)).find(n => n.endsWith('.bak'));
  assert.equal(await readFile(path.join(a, copia), 'latin1'), '[A]\r\nX=1\r\n');
});
