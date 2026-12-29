// Mesma interface de pmdg.js, mas com o CDU de demonstracao no lugar do aviao.
import { EventEmitter } from 'node:events';
import { CduDemo } from '../painel/demo.js';

export class Simulada extends EventEmitter {
  estado = 'conectado';
  demo = true;
  iniciar() {
    this.cdus = [0, 1].map(i => new CduDemo(() => { this.#ler(i); this.emit('tela', i); this.emit('luzes'); }));
    this.telas = []; this.luzes = [];
    this.#ler(0); this.#ler(1);
    return this;
  }
  parar() {}
  #ler(i) { this.telas[i] = Buffer.from(this.cdus[i].quadro()); this.luzes[i] = this.cdus[i].luzes; }
  tecla(cdu, k) { this.cdus[cdu].tecla(k); return true; }
}
