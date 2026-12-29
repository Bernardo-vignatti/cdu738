// Conversa com o PMDG 737 pelo SimConnect. Funciona no mesmo PC do MSFS, sem DLL.
import { EventEmitter } from 'node:events';
import simconnect from 'node-simconnect';
import { TAMANHO_TELA, TECLAS, evento } from '../painel/cdu.js';

const { open, Protocol, ClientDataPeriod, ClientDataRequestFlag, EventFlag, SimConnectConstants } = simconnect;

const CDUS = [
  { nome: 'PMDG_NG3_CDU_0', area: 0x4e473335, def: 0x4e473338, pedido: 0 },
  { nome: 'PMDG_NG3_CDU_1', area: 0x4e473336, def: 0x4e473339, pedido: 1 },
];
const DADOS = { nome: 'PMDG_NG3_Data', area: 0x4e473331, def: 0x4e473332, pedido: 2 };
const CONTROLE = { nome: 'PMDG_NG3_Control', area: 0x4e473333, def: 0x4e473334 };
// Posicao das luzes do CDU no bloco de dados: 5 pares comandante/copiloto.
const LUZES = { inicio: 543, nomes: ['exec', 'call', 'fail', 'msg', 'ofst'] };

const CLIQUE = 0x20000000, SOLTA = 0x00020000; // MOUSE_FLAG_LEFTSINGLE / LEFTRELEASE
const FREIO_ROTOR = 5000;

// As fontes publicas divergem sobre qual destes o aviao aceita no MSFS.
// "npm run testar-teclas" descobre no seu PC e grava a escolha em config.json.
export const METODOS = ['evento', 'mouse', 'controle', 'rotor'];

export class Pmdg extends EventEmitter {
  constructor({ metodo = 'evento', abrir = open, espera = 5000 } = {}) {
    super();
    Object.assign(this, { metodo, abrir, espera });
    this.telas = [null, null];
    this.luzes = [null, null];
    this.estado = 'procurando'; // procurando | conectado
  }

  iniciar() { this.parado = false; this.#conectar(); return this; }

  parar() { this.parado = true; clearTimeout(this.relogio); clearInterval(this.insistir); this.sim?.close(); }

  async #conectar() {
    try {
      const { handle } = await this.abrir('CDU738', Protocol.KittyHawk);
      if (this.parado) return handle.close();
      this.#preparar(handle);
    } catch {
      this.#cair();
    }
  }

  #cair(sim) {
    if (sim && sim !== this.sim) return; // aviso atrasado de uma conexao antiga
    this.sim = null;
    clearInterval(this.insistir);
    sim?.close();
    this.telas = [null, null];
    this.luzes = [null, null];
    if (this.estado !== 'procurando') { this.estado = 'procurando'; this.emit('estado'); }
    clearTimeout(this.relogio);
    if (!this.parado) this.relogio = setTimeout(() => this.#conectar(), this.espera);
  }

  #preparar(sim) {
    this.sim = sim;
    for (const fim of ['quit', 'close', 'error']) sim.on(fim, () => this.#cair(sim));
    sim.on('exception', e => this.emit('excecao', e));
    sim.on('clientData', r => this.#receber(r));

    const pedir = x => sim.requestClientData(x.area, x.pedido, x.def, ClientDataPeriod.VISUAL_FRAME, ClientDataRequestFlag.CLIENT_DATA_REQUEST_FLAG_CHANGED);
    const assinar = (x, inicio, tamanho) => {
      sim.mapClientDataNameToID(x.nome, x.area);
      sim.addToClientDataDefinition(x.def, inicio, tamanho);
      pedir(x);
    };
    for (const c of CDUS) assinar(c, 0, TAMANHO_TELA);
    assinar(DADOS, LUZES.inicio, 10);

    sim.mapClientDataNameToID(CONTROLE.nome, CONTROLE.area);
    sim.addToClientDataDefinition(CONTROLE.def, 0, 8);
    for (const cdu of [0, 1]) for (const k of TECLAS.keys()) {
      sim.mapClientEventToSimEvent(evento(k, cdu), '#' + evento(k, cdu));
    }
    sim.mapClientEventToSimEvent(FREIO_ROTOR, 'ROTOR_BRAKE');

    // O aviao pode ser carregado muito depois do MSFS. Repetir o pedido com o mesmo
    // numero so o substitui, entao insistir ate a primeira tela nao custa nada.
    clearInterval(this.insistir);
    this.insistir = setInterval(() => {
      if (!this.telas.some(Boolean)) for (const x of [...CDUS, DADOS]) pedir(x);
    }, this.espera * 2);

    this.estado = 'conectado';
    this.emit('estado');
  }

  #receber(r) {
    if (r.requestID < 2) {
      const primeira = !this.telas[r.requestID];
      this.telas[r.requestID] = Buffer.from(r.data.readBytes(TAMANHO_TELA));
      if (primeira) this.emit('estado');
      this.emit('tela', r.requestID);
    } else if (r.requestID === DADOS.pedido) {
      const b = r.data.readBytes(10);
      if (b.some(v => v > 1)) return; // nao sao luzes: o formato mudou nesta versao do aviao
      this.luzes = [0, 1].map(cdu => Object.fromEntries(LUZES.nomes.map((n, i) => [n, b[i * 2 + cdu] === 1])));
      this.emit('luzes');
    }
  }

  tecla(cdu, k, metodo = this.metodo) {
    if (!this.sim || !TECLAS.has(k)) return false;
    const id = evento(k, cdu);
    const enviar = (ev, valor) => this.sim.transmitClientEvent(SimConnectConstants.OBJECT_ID_USER, ev, valor, 0, EventFlag.EVENT_FLAG_GROUPID_IS_PRIORITY);
    if (metodo === 'evento') enviar(id, 1);
    else if (metodo === 'mouse') { enviar(id, CLIQUE); enviar(id, SOLTA); }
    else if (metodo === 'rotor') enviar(FREIO_ROTOR, (id - 0x11000) * 100 + 1);
    else {
      const b = Buffer.alloc(8);
      b.writeUInt32LE(id, 0);
      b.writeUInt32LE(CLIQUE, 4);
      this.sim.setClientData(CONTROLE.area, CONTROLE.def, 0, 0, 8, b);
    }
    return true;
  }
}
