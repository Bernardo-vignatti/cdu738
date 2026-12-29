// Junta aviao, servidor e preferencias. O aplicativo so conversa com esta classe.
import { EventEmitter } from 'node:events';
import { Config, gerarCodigo } from './config.js';
import { Pmdg } from './pmdg.js';
import { Simulada } from './simulada.js';
import { criarServidor } from './servidor.js';
import { descobrir } from './testar-teclas.js';
import { redes } from './rede.js';

export class Nucleo extends EventEmitter {
  aparelhos = [];
  registro = [];
  erro = '';
  #fila = Promise.resolve();

  constructor({ arquivo, criarAviao = o => new Pmdg(o), listarRedes = redes }) {
    super();
    this.config = new Config(arquivo);
    this.criarAviao = criarAviao;
    this.listarRedes = listarRedes;
  }

  anotar(texto) {
    if (this.registro.at(-1)?.texto === texto) return;
    const linha = { quando: new Date().toISOString(), texto };
    this.registro.push(linha);
    if (this.registro.length > 200) this.registro.shift();
    this.emit('registro', linha);
  }

  // Ligar e desligar passam por uma fila, para cliques rapidos nao se atropelarem.
  #emFila(f) { return (this.#fila = this.#fila.catch(() => {}).then(f)); }
  iniciar() { return this.#emFila(() => this.#ligar()); }
  parar() { clearInterval(this.vigia); return this.#emFila(() => this.#desligar()); }

  async #ligar() {
    const { porta, metodo, demo, codigo } = this.config.valores;
    const aviao = this.aviao = demo ? new Simulada() : this.criarAviao({ metodo });
    let antes = '';
    aviao.on('estado', () => {
      const agora = this.situacao;
      if (agora !== antes) this.anotar({ procurando: 'Looking for MSFS', 'sem-cdu': 'MSFS found, no CDU screen yet', pronto: 'Receiving the CDU screen' }[antes = agora]);
      this.emit('mudou');
    });
    aviao.on('excecao', e => this.anotar(`SimConnect: ${e.exceptionName ?? e.exception}`));
    aviao.iniciar();
    this.servidor = criarServidor(aviao, { codigo, aoMudarAparelhos: a => { this.aparelhos = a; this.emit('mudou'); } });
    try {
      await this.servidor.escutar(porta);
      this.erro = '';
      this.anotar(`${demo ? 'Demo' : 'Server'} running on port ${porta}`);
    } catch (e) {
      this.erro = e.code === 'EADDRINUSE' ? `Port ${porta} is already in use by another program. Choose another one in Settings.` : `Could not open port ${porta} (${e.code ?? e.message}).`;
      this.anotar(this.erro);
    }
    clearInterval(this.vigia);
    let vistas = JSON.stringify(this.listarRedes());
    this.vigia = setInterval(() => {
      const agora = JSON.stringify(this.listarRedes());
      if (agora !== vistas) { vistas = agora; this.emit('mudou'); }
    }, 4000);
    this.vigia.unref?.();
    this.emit('mudou');
  }

  async #desligar() {
    this.aviao?.parar();
    this.aviao?.removeAllListeners();
    await this.servidor?.fechar();
    this.servidor = null;
    this.aparelhos = [];
  }

  get situacao() {
    if (this.aviao?.estado !== 'conectado') return 'procurando';
    return this.aviao.telas.some(Boolean) ? 'pronto' : 'sem-cdu';
  }

  async definir(mudancas) {
    const antes = { ...this.config.valores };
    this.config.definir(mudancas);
    if (['porta', 'demo', 'codigo'].some(k => antes[k] !== this.config.valores[k])) {
      await this.#emFila(async () => { await this.#desligar(); await this.#ligar(); });
    } else this.emit('mudou');
  }
  novoCodigo() { return this.definir({ codigo: gerarCodigo() }); }

  async testarTeclas() {
    if (this.config.valores.demo) throw new Error('Turn off demo mode to test on the aircraft.');
    const aviao = this.aviao;
    const metodo = await descobrir(aviao);
    if (!metodo) { this.anotar('Key test: no method worked'); throw new Error('The screen comes through, but the aircraft did not accept the keys. Copy the diagnostics in Settings and open an issue on GitHub.'); }
    aviao.metodo = metodo;
    await this.definir({ metodo, teclasTestadas: true });
    this.anotar(`Key test: "${metodo}" worked`);
  }

  resumo() {
    const c = this.config.valores;
    const lista = this.listarRedes();
    const rede = lista.find(r => r.nome === c.rede) ?? lista[0];
    return {
      ...c,
      situacao: this.situacao, erro: this.erro, aparelhos: this.aparelhos, redes: lista, rede: rede?.nome ?? '',
      endereco: rede && !this.erro ? `http://${rede.ip}:${c.porta}/` : '',
      ligacao: rede && !this.erro ? `http://${rede.ip}:${c.porta}/?c=${c.codigo}` : '',
    };
  }
}
