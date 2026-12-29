// CDU de demonstracao: imita o jeito de operar, com dados ficticios.
// Serve para experimentar o painel sem o simulador. Nao calcula navegacao nem performance.
import { Quadro, PEQUENA, INVERTIDA } from './cdu.js';

const LETRAS = { DOT: '.', SLASH: '/', SPACE: ' ' };
const vazio = n => '☐'.repeat(n);
const traco = n => '-'.repeat(n);
const ICAO = /^[A-Z]{4}$/;

export class CduDemo {
  constructor(aoMudar = () => {}) {
    this.aoMudar = aoMudar;
    this.pagina = 'RTE'; this.sub = 0;
    this.digitado = ''; this.aviso = '';
    this.exec = false; this.ativa = true;
    this.d = {
      origem: 'SBGR', destino: 'SBRJ', voo: 'DEMO738', pista: '10L',
      rota: [['DIRECT', 'WPT01'], ['DIRECT', 'WPT02'], ['DIRECT', 'WPT03']],
      zfw: '', reservas: '', ci: '', nivel: '', flaps: '', n1: 0, temp: '', cg: '', fix: '', espera: '', ref: '',
    };
  }

  get luzes() { return { exec: this.exec, call: false, fail: false, msg: !!this.aviso, ofst: false }; }

  // Cada pagina devolve { titulo, sub, n, e: [esquerda x6], d: [direita x6] };
  // cada lado e [rotulo, valor, cor?, acao?]. A acao recebe o que esta digitado.
  paginas() {
    const d = this.d;
    const ir = (p, sub = 0) => () => { this.pagina = p; this.sub = sub; };
    const campo = (chave, regra, muda) => t => {
      if (t === '') { this.digitado = d[chave]; return 'manter'; }
      if (t === 'DELETE') { d[chave] = ''; return; }
      if (!regra.test(t)) return 'invalido';
      d[chave] = t;
      if (muda) { this.ativa = false; this.exec = false; }
    };
    const peso = /^\d{2,3}(\.\d)?$/;
    const gw = d.zfw ? (+d.zfw + 8.5).toFixed(1) : '';
    const estado = this.exec ? 'MOD' : this.ativa ? 'ACT' : '';
    const pontos = [...d.rota.map(r => r[1]), d.destino].filter(Boolean);
    const cinco = this.sub * 5;
    return {
      MENU: { titulo: 'MENU', e: [['', '<FMC', , ir('IDENT')]], d: [] },
      INDEX: {
        titulo: 'INIT/REF INDEX',
        e: [['', '<IDENT', , ir('IDENT')], ['', '<POS', , ir('POS')], ['', '<PERF', , ir('PERF')], ['', '<TAKEOFF', , ir('TAKEOFF')]],
        d: [],
      },
      IDENT: {
        titulo: 'IDENT',
        e: [['MODEL', '737-800'], ['NAV DATA', 'DEMO'], , , ['OP PROGRAM', 'DEMONSTRACAO'], ['', '<INDEX', , ir('INDEX')]],
        d: [['ENG RATING', '26K'], , , , , ['', 'POS INIT>', , ir('POS')]],
      },
      POS: {
        titulo: 'POS INIT',
        e: [, ['REF AIRPORT', d.ref || traco(4), , campo('ref', ICAO)], , , , ['', '<INDEX', , ir('INDEX')]],
        d: [, , , , , ['', 'ROUTE>', , ir('RTE')]],
      },
      RTE: this.sub === 0 ? {
        titulo: `${estado} RTE`, n: 2,
        e: [['ORIGIN', d.origem || vazio(4), , campo('origem', ICAO, true)], ['CO ROUTE', traco(10)], ['RUNWAY', d.pista || traco(5), , campo('pista', /^\d{2}[LRC]?$/, true)]],
        d: [['DEST', d.destino || vazio(4), , campo('destino', ICAO, true)], ['FLT NO.', d.voo || traco(8), , campo('voo', /^[A-Z0-9]{1,8}$/)], , , ,
          this.ativa || this.exec ? ['', 'PERF INIT>', , ir('PERF')] : ['', 'ACTIVATE>', , () => { if (!d.origem || !d.destino) return 'invalido'; this.exec = true; }]],
      } : {
        titulo: `${estado} RTE`, n: 2,
        e: [0, 1, 2, 3, 4].map(i => [i ? '' : 'VIA', d.rota[i]?.[0] ?? (i === d.rota.length ? traco(5) : '')]),
        d: [0, 1, 2, 3, 4].map(i => [i ? '' : 'TO', d.rota[i]?.[1] ?? (i === d.rota.length ? traco(5) : ''), , t => {
          if (t === 'DELETE' && d.rota[i]) d.rota.splice(i, 1);
          else if (/^[A-Z0-9]{2,5}$/.test(t) && i <= d.rota.length) d.rota[i] = ['DIRECT', t];
          else return 'invalido';
          this.ativa = false; this.exec = false;
        }]),
      },
      LEGS: {
        titulo: `${estado} RTE LEGS`, n: Math.max(1, Math.ceil(pontos.length / 5)),
        e: pontos.slice(cinco, cinco + 5).map((p, i) => [`${String(40 + i * 7).padStart(3, '0')}°`, p, cinco + i === 0 && this.ativa ? 'magenta' : 'branco']),
        d: pontos.slice(cinco, cinco + 5).map(() => ['', '---/-----']),
      },
      DEPARR: {
        titulo: 'DEP/ARR INDEX',
        e: [['', '<DEP'], , , , ,], d: [['', 'ARR>'], ['', 'ARR>']],
        meio: [d.origem || traco(4), d.destino || traco(4)],
      },
      PERF: {
        titulo: 'PERF INIT',
        e: [['GW/CRZ CG', `${gw || vazio(5)}/26.2%`], ['PLAN/FUEL', '--.-/ 8.5'], ['ZFW', d.zfw || vazio(5), , campo('zfw', peso)], ['RESERVES', d.reservas || vazio(4), , campo('reservas', /^\d{1,2}(\.\d)?$/)], ['COST INDEX', d.ci || vazio(3), , campo('ci', /^\d{1,3}$/)], ['', '<INDEX', , ir('INDEX')]],
        d: [['TRIP/CRZ ALT', `/${d.nivel || vazio(5)}`, , campo('nivel', /^(FL)?\d{3}$/)], ['CRZ WIND', '---°/---'], , , , ['', 'N1 LIMIT>', , ir('N1')]],
      },
      N1: {
        titulo: 'N1 LIMIT',
        e: [['SEL/OAT', `${d.temp || '--'}°C`, , campo('temp', /^\d{1,2}$/)], ...['TO', 'TO-1', 'TO-2'].map((n, i) => [['26K', '24K DERATE', '22K DERATE'][i], `<${n}${d.n1 === i ? ' <ACT>' : ''}`, , () => { d.n1 = i; }]), , ['', '<PERF INIT', , ir('PERF')]],
        d: [, , , , , ['', 'TAKEOFF>', , ir('TAKEOFF')]],
      },
      TAKEOFF: {
        titulo: 'TAKEOFF REF',
        e: [['FLAPS', d.flaps ? `${d.flaps}°` : `${vazio(2)}°`, , campo('flaps', /^(1|5|10|15|25)$/)], [['26K', '24K', '22K'][d.n1] + ' N1', '--.-/--.-'], ['CG', d.cg ? `${d.cg}%` : `${vazio(4)}%`, , campo('cg', /^\d{1,2}(\.\d)?$/)], , , ['', '<INDEX', , ir('INDEX')]],
        d: [['V1', '---'], ['VR', '---'], ['V2', '---']],
      },
      CLB: { titulo: 'ACT ECON CLB', e: [['CRZ ALT', d.nivel || vazio(5), , campo('nivel', /^(FL)?\d{3}$/)], ['TGT SPD', '---/.---', 'magenta'], ['SPD REST', '250/10000']], d: [['AT ' + (pontos[0] ?? ''), '----.-Z/---']] },
      CRZ: { titulo: 'ACT ECON CRZ', e: [['CRZ ALT', d.nivel || vazio(5), , campo('nivel', /^(FL)?\d{3}$/)], ['TGT SPD', '.---', 'magenta']], d: [['OPT/MAX', 'FL---/---']] },
      DES: { titulo: 'ACT ECON PATH DES', e: [['E/D ALT', '-----'], ['TGT SPD', '.---/---', 'magenta'], ['SPD REST', '240/10000']], d: [['AT ' + (pontos.at(-1) ?? ''), '----.-Z/---']] },
      HOLD: { titulo: 'HOLD', e: [, , , , , ['HOLD AT', d.espera || vazio(5), , campo('espera', /^[A-Z0-9]{2,5}$/)]], d: [, , , , , ['', 'PPOS>']] },
      FIX: { titulo: 'FIX INFO', e: [['FIX', d.fix || vazio(5), , campo('fix', /^[A-Z0-9]{2,5}$/)], ['DNTK FR', '---/---']], d: [['RAD/DIS FR', '---/---']] },
      PROG: {
        titulo: `${d.voo} PROGRESS`,
        e: [['FROM', d.origem], ['', pontos[0] ?? '', 'magenta'], ['', pontos[1] ?? ''], ['', d.destino]],
        d: [['ATA  FUEL', '----Z  8.5'], ['', '----Z --.-'], ['', '----Z --.-'], ['', '----Z --.-']],
      },
    };
  }

  quadro() {
    const q = new Quadro();
    const p = this.paginas()[this.pagina];
    const titulo = p.titulo.trim();
    q.escrever(0, Math.floor((24 - titulo.length) / 2), titulo);
    if (this.exec && titulo.startsWith('MOD')) q.escrever(0, Math.floor((24 - titulo.length) / 2), 'MOD', 'branco', INVERTIDA);
    if (p.n) q.escrever(0, 21, `${this.sub + 1}/${p.n}`, 'branco', PEQUENA);
    for (let i = 0; i < 6; i++) {
      for (const [lado, direita] of [[p.e[i], false], [p.d[i], true]]) {
        if (!lado) continue;
        const [rotulo, valor, cor] = lado;
        q.escrever(1 + i * 2, direita ? 24 - rotulo.length : 1, rotulo, 'branco', PEQUENA);
        q.escrever(2 + i * 2, direita ? 24 - valor.length : 0, valor, cor);
      }
    }
    p.meio?.forEach((t, i) => q.escrever(2 + i * 2, 10, t));
    q.escrever(13, 0, this.aviso || this.digitado);
    return q.bytes;
  }

  tecla(k) {
    const paginas = { INIT_REF: 'INDEX', RTE: 'RTE', CLB: 'CLB', CRZ: 'CRZ', DES: 'DES', MENU: 'MENU', LEGS: 'LEGS', DEP_ARR: 'DEPARR', HOLD: 'HOLD', PROG: 'PROG', N1_LIMIT: 'N1', FIX: 'FIX' };
    if (paginas[k]) { this.pagina = paginas[k]; this.sub = 0; }
    else if (k === 'EXEC') { if (this.exec) { this.exec = false; this.ativa = true; } }
    else if (k === 'PREV_PAGE' || k === 'NEXT_PAGE') {
      const n = this.paginas()[this.pagina].n ?? 1;
      this.sub = (this.sub + (k === 'NEXT_PAGE' ? 1 : n - 1)) % n;
    }
    else if (k === 'CLR') {
      if (this.aviso) this.aviso = '';
      else this.digitado = this.digitado === 'DELETE' ? '' : this.digitado.slice(0, -1);
    }
    else if (k === 'DEL') { if (!this.digitado) this.digitado = 'DELETE'; }
    else if (/^[LR][1-6]$/.test(k)) this.seletora(k);
    else if (k === 'PLUS_MINUS') {
      const u = this.digitado.at(-1);
      this.digitar(u === '-' ? '+' : '-', u === '-' || u === '+');
    }
    else this.digitar(LETRAS[k] ?? k);
    this.aoMudar();
  }

  digitar(s, troca = false) {
    this.aviso = '';
    if (this.digitado === 'DELETE') return;
    if (troca) this.digitado = this.digitado.slice(0, -1);
    if (this.digitado.length < 24) this.digitado += s;
  }

  seletora(k) {
    const acao = this.paginas()[this.pagina][k[0] === 'L' ? 'e' : 'd'][k[1] - 1]?.[3];
    if (!acao || this.aviso) return;
    const r = acao(this.digitado);
    if (r === 'invalido') this.aviso = 'INVALID ENTRY';
    else if (r !== 'manter' && acao.length) this.digitado = '';
  }
}
