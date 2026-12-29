import { criarTela } from '../painel/tela.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const ponte = window.cdu738;
const criar = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };

let r = null; // ultimo resumo recebido
const espelho = criarTela($('#espelho'));

// ------------------------------------------------------------ recados e acoes
let relogioRecado;
function recado(texto, ruim = false) {
  const e = $('#recado');
  e.textContent = texto;
  e.className = 'recado' + (ruim ? ' ruim' : '');
  e.hidden = false;
  clearTimeout(relogioRecado);
  relogioRecado = setTimeout(() => { e.hidden = true; }, ruim ? 8000 : 3500);
}
async function agir(nome, valor, ok) {
  const { valor: volta, erro } = await ponte.acao(nome, valor);
  if (erro) recado(erro, true); else if (ok) recado(ok);
  return { volta, erro };
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ir) return irPara(b.dataset.ir);
  if (!b.dataset.acao) return;
  if (b.dataset.confirmar && !b.dataset.certeza) {
    const rotulo = b.textContent;
    b.textContent = b.dataset.confirmar;
    b.dataset.certeza = '1';
    setTimeout(() => { b.textContent = rotulo; delete b.dataset.certeza; }, 3500);
    return;
  }
  const rotulo = b.textContent;
  b.disabled = true;
  if (b.dataset.espera) b.textContent = b.dataset.espera;
  await agir(b.dataset.acao, undefined, b.dataset.ok);
  if (b.dataset.espera) b.textContent = rotulo;
  b.disabled = false;
  if (r) mostrar(r);
});

// ------------------------------------------------------------ paginas
const PAGINAS = {
  painel: ['Painel', 'Do avião para a sua mão, num lugar só.'],
  conectar: ['Tablet e celular', 'Leia o código uma vez e o aparelho lembra.'],
  pmdg: ['PMDG 737', 'Duas preparações, feitas uma vez.'],
  config: ['Configurações', 'O aplicativo, a rede e as atualizações.'],
};
function irPara(p) {
  for (const id of Object.keys(PAGINAS)) $('#p-' + id).hidden = id !== p;
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.ir === p));
  [$('#titulo').textContent, $('#subtitulo').textContent] = PAGINAS[p];
  $('main').scrollTop = 0;
}

// ------------------------------------------------------------ estado
const ICONES = {
  servidor: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  msfs: '<path d="M10.2 13.8 3 11l1.5-1.5 7.2.9 4.6-4.6a2 2 0 0 1 2.9 2.9l-4.6 4.6.9 7.2L14 22l-2.8-7.2"/>',
  cdu: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><rect x="7" y="5.5" width="10" height="6" rx="1"/><path d="M8 15h.01M12 15h.01M16 15h.01M8 18.3h.01M12 18.3h.01M16 18.3h.01"/>',
  aparelho: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
};
const quantos = n => n === 0 ? 'nenhum' : n === 1 ? '1 aparelho' : `${n} aparelhos`;

function mostrar(novo) {
  r = novo;
  const pronto = r.situacao === 'pronto', msfs = r.situacao !== 'procurando', n = r.aparelhos.length;
  const semRede = !r.redes.length;
  const estados = [
    ['servidor', 'Servidor', r.erro ? 'vermelho' : semRede ? 'ambar' : 'verde', r.erro ? 'parado' : semRede ? 'sem rede' : `no ar, porta ${r.porta}`],
    ['msfs', 'MSFS', r.demo ? 'ambar' : msfs ? 'verde' : '', r.demo ? 'demonstração' : msfs ? 'conectado' : 'esperando abrir'],
    ['cdu', 'CDU', pronto ? (r.demo ? 'ambar' : 'verde') : msfs ? 'ambar' : '', pronto ? (r.demo ? 'dados fictícios' : 'recebendo a tela') : msfs ? 'carregue o PMDG 737' : 'esperando o MSFS'],
    ['aparelho', 'Aparelhos', n ? 'verde' : '', n ? r.aparelhos.join(', ') : 'nenhum conectado'],
  ];
  $('#estados').replaceChildren(...estados.map(([icone, nome, cor, texto]) => {
    const e = criar('div', { className: `cartao estado ${cor}` });
    e.innerHTML = `<div class="cima"><span class="icone"><svg viewBox="0 0 24 24">${ICONES[icone]}</svg></span><i class="luz ${cor}"></i></div>`;
    e.append(criar('b', { textContent: nome }), criar('small', { textContent: texto }));
    return e;
  }));

  $('#erro').hidden = !r.erro;
  $('#erro').textContent = r.erro;
  const [cor, texto] = r.erro ? ['vermelho', 'Precisa de atenção'] : r.demo ? ['ambar', 'Modo demonstração'] : pronto ? ['verde', 'Ligado ao simulador'] : msfs ? ['ambar', 'Esperando o CDU'] : ['', 'Esperando o MSFS'];
  $('#lado-luz').className = 'luz ' + cor;
  $('#lado-texto').textContent = texto;

  $('#fonte-tela').textContent = r.demo ? 'demonstração' : pronto ? 'ao vivo' : 'sem sinal';
  $('#fonte-tela').className = 'etiqueta ' + (r.demo ? 'ambar' : pronto ? 'verde' : '');
  $('#espelho-aviso').hidden = pronto;
  $('#espelho-aviso').textContent = msfs ? 'O MSFS está aberto. Carregue o PMDG 737 para ver a tela.' : 'A tela aparece aqui quando o MSFS abrir com o PMDG 737.';

  $$('[data-qr]').forEach(e => { if (e.dataset.para !== r.ligacao) { e.innerHTML = r.qr; e.dataset.para = r.ligacao; } }); // SVG gerado aqui no PC
  $$('[data-endereco]').forEach(e => { e.textContent = r.endereco || (r.erro ? 'Servidor parado' : 'Conecte este PC a uma rede'); });
  $$('[data-aparelhos]').forEach(e => { e.textContent = quantos(n); e.className = 'etiqueta ' + (n ? 'verde' : ''); });
  $('#codigo').textContent = r.codigo;
  $('#aparelhos').replaceChildren(...(n ? r.aparelhos.map(t => criar('div', { className: 'aparelho' }, criar('i', { className: 'luz verde' }), criar('span', { textContent: t }))) : [criar('p', { className: 'vazio-texto', textContent: 'Nenhum aparelho ainda. Leia o QR Code ao lado.' })]));
  if (document.activeElement !== $('#rede')) {
    $('#rede').replaceChildren(...r.redes.map(x => criar('option', { value: x.nome, textContent: `${x.nome} · ${x.ip}` })));
    $('#rede').value = r.rede;
  }

  mostrarPmdg();
  mostrarTarefas();

  $$('[data-pref]').forEach(e => { e.checked = r[e.dataset.pref]; });
  if (document.activeElement !== $('#porta')) $('#porta').value = r.porta;
  $('#versao').textContent = r.versao;
  $('#pasta').textContent = 'Configurações e registro em ' + r.pasta;
  mostrarAtualizacao(r.atualizacao);
}

const situacaoOpcoes = () => {
  const { arquivos, semArquivo } = r.opcoes;
  if (arquivos.some(a => !a.pronto)) return 'falta';
  if (arquivos.length) return 'pronta';
  return semArquivo.length ? 'sem-arquivo' : 'nada';
};
function mostrarPmdg() {
  const s = situacaoOpcoes();
  const { arquivos, semArquivo } = r.opcoes;
  $('#opcoes-etiqueta').textContent = { falta: 'falta ligar', pronta: 'ligada', 'sem-arquivo': 'abra o avião uma vez', nada: 'não encontrado' }[s];
  $('#opcoes-etiqueta').className = 'etiqueta ' + (s === 'pronta' ? 'verde' : 'ambar');
  const linha = (cor, nome, texto) => criar('div', { className: 'arquivo' }, criar('i', { className: 'luz ' + cor }), criar('span', {}, criar('b', { textContent: nome }), criar('small', { textContent: texto })));
  $('#opcoes').replaceChildren(
    ...arquivos.map(a => linha(a.pronto ? 'verde' : 'ambar', a.aviao, a.pronto ? 'Transmissão ligada' : a.arquivo)),
    ...semArquivo.map(a => linha('', a, 'Ainda sem arquivo de opções. Carregue esse avião uma vez no MSFS e feche o jogo.')),
    ...(s === 'nada' ? [criar('p', { className: 'vazio-texto', textContent: 'Não achei o PMDG 737 nas pastas padrão do MSFS 2020. Se ele está em outro lugar, escolha o arquivo que termina com Options.ini, na pasta work do avião.' })] : []),
  );
  $('#ativar').disabled = s !== 'falta';
  $('#teclas-etiqueta').textContent = r.teclasTestadas ? 'funcionando' : 'não testado';
  $('#teclas-etiqueta').className = 'etiqueta ' + (r.teclasTestadas ? 'verde' : 'ambar');
  $('#testar').disabled = r.demo || r.situacao !== 'pronto';
  $('#testar-nota').textContent = r.demo ? 'Desligue o modo demonstração para testar no avião.' : r.situacao !== 'pronto' ? 'O botão libera quando a tela do CDU estiver chegando.' : '';
}
function mostrarTarefas() {
  const t = [];
  if (situacaoOpcoes() !== 'pronta') t.push(['Ligar a transmissão do CDU', 'Uma vez só, com o MSFS fechado.', 'pmdg', 'Resolver']);
  if (!r.teclasTestadas) t.push(['Testar as teclas', 'Uma vez só, com o PMDG 737 carregado e ligado.', 'pmdg', 'Ver como']);
  if (r.demo) t.push(['Desligar o modo demonstração', 'Enquanto ele está ligado, o painel não fala com o avião.', 'config', 'Abrir']);
  $('#falta').hidden = !t.length;
  $('#tarefas').replaceChildren(...t.map(([nome, texto, pagina, rotulo]) => {
    const b = criar('button', { type: 'button', className: 'btn', textContent: rotulo });
    b.dataset.ir = pagina;
    return criar('li', {}, criar('i', { className: 'luz ambar' }), criar('span', {}, criar('b', { textContent: nome }), criar('small', { textContent: texto })), b);
  }));
}
function mostrarAtualizacao(a) {
  const nova = a.fase === 'disponivel';
  $('#nova').hidden = !nova;
  $('#nova-v').textContent = a.versao;
  $('#atualizacao').textContent = { parado: 'Procura sozinho no GitHub.', procurando: 'Procurando…', 'em-dia': 'Você já tem a versão mais nova.', disponivel: `A versão ${a.versao} está pronta para instalar.`, baixando: `Baixando… ${a.progresso}%`, erro: 'Não consegui consultar o GitHub.' }[a.fase];
  $('#atualizar').textContent = nova ? 'Instalar e reabrir' : 'Procurar atualização';
  $('#atualizar').dataset.acao = nova ? 'instalarAtualizacao' : 'procurarAtualizacao';
  $('#atualizar').disabled = ['procurando', 'baixando'].includes(a.fase);
}

// ------------------------------------------------------------ formularios
$$('[data-pref]').forEach(e => e.addEventListener('change', () => agir('definir', { [e.dataset.pref]: e.checked })));
$('#rede').addEventListener('change', e => { agir('definir', { rede: e.target.value }); e.target.blur(); });
$('#form-porta').addEventListener('submit', async e => {
  e.preventDefault();
  const porta = Number($('#porta').value);
  if (!Number.isInteger(porta) || porta < 1024 || porta > 65535) return recado('Use uma porta entre 1024 e 65535.', true);
  $('#porta').blur();
  await agir('definir', { porta }, 'Porta salva.');
});
$('#escolher').addEventListener('click', async () => { const { volta } = await agir('escolherOpcoes'); if (volta) recado('Transmissão ligada nesse arquivo.'); });

const relogio = () => { $('#utc').textContent = new Date().toISOString().slice(11, 19); };
relogio();
setInterval(relogio, 1000);

ponte.ouvir('resumo', mostrar);
ponte.ouvir('tela', espelho);
ponte.ouvir('luzes', l => $$('[data-luz]').forEach(e => e.classList.toggle('acesa', !!l?.[e.dataset.luz])));
irPara('painel');
agir('resumo').then(({ volta }) => volta && mostrar(volta));
agir('espelho');
