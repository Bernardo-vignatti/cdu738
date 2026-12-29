import { criarTela } from './tela.js';
import { CduDemo } from './demo.js';

const $ = id => document.getElementById(id);
const guardar = (k, v) => { try { localStorage.setItem('cdu738.' + k, v); } catch {} };
const lembrar = k => { try { return localStorage.getItem('cdu738.' + k); } catch { return null; } };

// ---------- teclas ----------
const botao = (k, rotulo = k, extra = '') => `<button type="button" data-k="${k}" ${extra}>${rotulo}</button>`;
const seletoras = lado => [1, 2, 3, 4, 5, 6].map(n =>
  botao(lado + n, '', `aria-label="${lado === 'L' ? 'Left' : 'Right'} line select key ${n}" style="grid-row:${n * 4} / span 4"`)).join('');
$('esquerda').innerHTML = seletoras('L');
$('direita').innerHTML = seletoras('R');
$('funcoes').innerHTML = [
  botao('INIT_REF', 'INIT\nREF'), botao('RTE'), botao('CLB'), botao('CRZ'), botao('DES'),
  '<div class="brilho"><button type="button" data-brilho="-1" aria-label="Decrease brightness">−</button><button type="button" data-brilho="1" aria-label="Increase brightness">+</button><span>BRT</span></div>',
  botao('MENU'), botao('LEGS'), botao('DEP_ARR', 'DEP\nARR'), botao('HOLD'), botao('PROG'), botao('EXEC', 'EXEC', 'id="exec"'),
].join('');
$('paginas').innerHTML = [['N1_LIMIT', 'N1\nLIMIT'], ['FIX', 'FIX'], ['PREV_PAGE', 'PREV\nPAGE'], ['NEXT_PAGE', 'NEXT\nPAGE']].map(x => botao(...x)).join('');
$('numeros').innerHTML = [...'123456789'].map(n => botao(n)).join('') + botao('DOT', '.') + botao('0') + botao('PLUS_MINUS', '+/−', 'style="font-size:calc(var(--u)*3)"');
$('letras').innerHTML = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => botao(l)).join('')
  + botao('SPACE', 'SP', 'class="palavra"') + botao('DEL', 'DEL', 'class="palavra"') + botao('SLASH', '/') + botao('CLR', 'CLR', 'class="palavra"');

// ---------- tela ----------
const aviso = Object.assign(document.createElement('div'), { className: 'aviso' });
$('tela').append(aviso);
const desenhar = criarTela($('tela'));

let cdu = lembrar('cdu') === '1' ? 1 : 0;
let fonte;
const telas = [null, null];
let luzes = [null, null];

let avisoAtual;
function mostrarAviso(titulo, detalhe = '', pedirCodigo = false) {
  aviso.hidden = !titulo;
  if (avisoAtual === titulo) return; // refazer apagaria o codigo que a pessoa esta digitando
  avisoAtual = titulo;
  if (!titulo) return;
  const d = document.createElement('small');
  d.textContent = detalhe;
  aviso.replaceChildren(document.createElement('i'), titulo, d);
  if (!pedirCodigo) return;
  const f = document.createElement('form');
  f.innerHTML = '<input id="codigo" aria-label="Access code" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false"><button>Connect</button>';
  f.addEventListener('submit', e => { e.preventDefault(); fonte.entrar(f.querySelector('input').value.trim().toUpperCase()); });
  aviso.append(f);
}
function atualizar() {
  desenhar(telas[cdu]);
  for (const b of document.querySelectorAll('[data-luz]')) b.classList.toggle('acesa', !!luzes[cdu]?.[b.dataset.luz]);
  $('exec').classList.toggle('acesa', !!luzes[cdu]?.exec);
  for (const b of document.querySelectorAll('[data-cdu]')) b.setAttribute('aria-pressed', +b.dataset.cdu === cdu);
  fonte?.situacao();
}
const lampadas = (...estados) => ['l-pc', 'l-msfs', 'l-cdu'].forEach((id, i) => { $(id).className = 'lampada ' + (estados[i] ?? ''); });
function demonstrando(sim) {
  $('l-msfs').lastChild.textContent = sim ? 'DEMO' : 'MSFS';
}

// ---------- de onde vem os dados ----------
function demonstracao() {
  const cdus = [0, 1].map(i => new CduDemo(() => ler(i)));
  const ler = i => { telas[i] = cdus[i].quadro(); luzes[i] = cdus[i].luzes; atualizar(); };
  fonte = {
    tecla: k => cdus[cdu].tecla(k),
    situacao() { demonstrando(true); lampadas('', 'espera', 'espera'); mostrarAviso(); },
  };
  ler(0); ler(1);
}

const CODIGO_ERRADO = 4401;
function ponte() {
  let ws, info = null, recusado = false, relogio;
  // O icone na tela de inicio guarda o endereco com o codigo antigo. Se ele nao servir
  // mais, vale o ultimo codigo que entrou.
  const reservas = [lembrar('codigo')].filter(Boolean);
  let codigo = new URLSearchParams(location.search).get('c') || reservas.shift() || '';
  fonte = {
    tecla(k) { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'tecla', cdu, k })); },
    entrar(c) { codigo = c; recusado = false; avisoAtual = null; ligar(); atualizar(); },
    situacao() {
      demonstrando(info?.demo);
      if (recusado) { lampadas('erro'); mostrarAviso('Enter the access code', 'It is shown in the CDU 738 window on your PC. Scanning the QR code again also works.', true); }
      else if (!info) { lampadas('espera'); mostrarAviso('Waiting for the PC', 'Open CDU 738 on your PC and check that this device is on the same Wi-Fi.'); }
      else if (!info.sim) { lampadas('ok', 'espera'); mostrarAviso('Waiting for MSFS', 'Open the simulator on your PC. It connects by itself.'); }
      else if (!info.tela[cdu]) { lampadas('ok', 'ok', 'espera'); mostrarAviso('Waiting for the CDU', 'Load the PMDG 737. If it is already loaded, see the PMDG 737 page in the PC window.'); }
      else { lampadas('ok', info.demo ? 'espera' : 'ok', info.demo ? 'espera' : 'ok'); mostrarAviso(); }
    },
  };
  function ligar() {
    clearTimeout(relogio);
    const este = ws = new WebSocket(`ws://${location.host}/ws?c=${encodeURIComponent(codigo)}`);
    ws.binaryType = 'arraybuffer';
    // Rede que some em silencio pode deixar a tentativa pendurada por minutos.
    const limite = setTimeout(() => { if (este.readyState === 0) este.close(); }, 4000);
    ws.onopen = () => {
      clearTimeout(limite);
      const lado = Math.min(screen.width, screen.height);
      const toque = matchMedia('(pointer: coarse)').matches;
      este.send(JSON.stringify({ t: 'oi', tipo: !toque ? 'Computer' : lado < 600 ? 'Phone' : 'Tablet' }));
    };
    ws.onmessage = e => {
      if (typeof e.data !== 'string') {
        const b = new Uint8Array(e.data);
        telas[b[0]] = b.subarray(1);
        if (b[0] === cdu) desenhar(telas[cdu]);
        return;
      }
      const m = JSON.parse(e.data);
      if (m.t === 'luzes') luzes = m.luzes;
      else if (m.t === 'estado') {
        info = m;
        guardar('codigo', codigo); // entrou: o codigo serve
        m.tela.forEach((tem, i) => { if (!tem) telas[i] = null; });
      }
      atualizar();
    };
    ws.onclose = e => {
      clearTimeout(limite);
      if (este !== ws) return;
      info = null; luzes = [null, null]; telas.fill(null);
      if (e.code === CODIGO_ERRADO && reservas.length) { codigo = reservas.shift(); return ligar(); }
      recusado = e.code === CODIGO_ERRADO;
      atualizar();
      if (!recusado) relogio = setTimeout(ligar, 1000);
    };
  }
  ligar();
  atualizar();
  // Ao voltar para a tela, tenta na hora em vez de esperar a proxima volta.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !recusado && ws.readyState > 1) ligar(); });
}
// A ponte serve o painel por http; em qualquer outro lugar e so demonstracao.
if (location.protocol === 'http:' && location.hash !== '#demo') ponte(); else demonstracao();

// ---------- toques ----------
// A tecla sai no momento em que o dedo encosta, como na cabine. Segurar CLR repete.
function apertar(b) {
  if (b.dataset.k) { fonte.tecla(b.dataset.k); navigator.vibrate?.(12); }
  else brilhar(+b.dataset.brilho);
}
const presas = new Map();
$('cdu').addEventListener('pointerdown', e => {
  const b = e.target.closest('button');
  if (!b || e.button) return;
  b.classList.add('on');
  const p = { b };
  presas.set(e.pointerId, p);
  apertar(b);
  if (b.dataset.k === 'CLR') p.espera = setTimeout(() => { p.repete = setInterval(() => apertar(b), 130); }, 500);
});
const soltar = e => {
  const p = presas.get(e.pointerId);
  if (!p) return;
  clearTimeout(p.espera); clearInterval(p.repete);
  p.b.classList.remove('on');
  presas.delete(e.pointerId);
};
addEventListener('pointerup', soltar);
addEventListener('pointercancel', soltar);
addEventListener('contextmenu', e => e.preventDefault());
// Clique sem ponteiro: Enter/Espaco no botao focado ou leitor de tela.
$('cdu').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) apertar(b); });

const FISICO = { '.': 'DOT', ',': 'DOT', '/': 'SLASH', '-': 'PLUS_MINUS', '+': 'PLUS_MINUS', Backspace: 'CLR', Delete: 'DEL', PageUp: 'PREV_PAGE', PageDown: 'NEXT_PAGE' };
addEventListener('keydown', e => {
  if (e.target.closest?.('input')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = FISICO[e.key] ?? (/^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : null);
  if (k) { e.preventDefault(); fonte.tecla(k); }
});

// ---------- tela sempre acesa ----------
// Em http o navegador nao oferece o Wake Lock; o NoSleep segura a tela com um video mudo.
// So pode comecar num toque, e precisa recomecar quando o app volta do segundo plano.
const acordado = window.NoSleep ? new NoSleep() : null;
let pedir = true;
addEventListener('pointerup', () => { if (pedir && acordado) { pedir = false; Promise.resolve(acordado.enable()).catch(() => {}); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { try { acordado?.disable(); } catch {} pedir = true; } });

// ---------- ajustes ----------
let brilho = Math.min(1.2, Math.max(.3, Number(lembrar('brilho')) || 1));
function brilhar(d) {
  brilho = Math.min(1.2, Math.max(.3, brilho + d * .1));
  $('tela').style.setProperty('--brilho', brilho);
  guardar('brilho', brilho);
}
brilhar(0);
$('lado').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) { cdu = +b.dataset.cdu; guardar('cdu', cdu); atualizar(); }
});
// O iPhone nao oferece tela cheia para paginas; no iPad e no Android funciona.
if (!document.documentElement.requestFullscreen) $('cheia').hidden = true;
$('cheia').addEventListener('click', () => {
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
});
document.addEventListener('fullscreenchange', () => { $('cheia').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
