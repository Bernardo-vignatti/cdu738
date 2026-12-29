// Um MSFS com o PMDG 737 de mentira, que fala o protocolo do SimConnect de verdade.
// Como o aviao real, so publica o CDU depois de carregado e so aceita uma forma de tecla.
import net from 'node:net';
import { CduDemo } from '../app/painel/demo.js';
import { TECLAS } from '../app/painel/cdu.js';

export const CANO = '\\\\.\\pipe\\Microsoft Flight Simulator\\SimConnect';
const NOME = new Map([...TECLAS].map(([k, n]) => [n, k]));
const texto = (b, i) => { const s = b.subarray(i, i + 256); return s.subarray(0, s.indexOf(0)).toString('latin1'); };

export class MsfsFalso {
  constructor({ aceita = 'mouse', atraso = 0 } = {}) {
    Object.assign(this, { aceita, atraso, clientes: new Set(), areas: new Map(), recusas: 0 });
    this.servidor = net.createServer(s => this.#atender(s));
    this.servidor.on('error', e => { throw e; });
  }
  abrir(onde) { return new Promise(ok => this.servidor.listen(onde, ok)); }
  get porta() { return this.servidor.address().port; }
  fechar() {
    for (const c of this.clientes) { c.enviar(3, Buffer.alloc(0)); c.s.destroy(); } // 3 = QUIT
    return new Promise(ok => this.servidor.close(ok));
  }

  carregarAviao() {
    this.cdus = [0, 1].map(i => new CduDemo(() => setTimeout(() => this.#publicar(i), this.atraso)));
    this.#publicar(0); this.#publicar(1);
  }
  #publicar(i) {
    this.areas.set(`PMDG_NG3_CDU_${i}`, Buffer.from(this.cdus[i].quadro()));
    const dados = Buffer.alloc(916, 7); // o resto do aviao tem outros valores
    ['exec', 'call', 'fail', 'msg', 'ofst'].forEach((n, k) => this.cdus.forEach((c, lado) => { dados[543 + k * 2 + lado] = +c.luzes[n]; }));
    this.areas.set('PMDG_NG3_Data', dados);
    for (const c of this.clientes) c.quadro();
  }
  #apertar(forma, evento) {
    if (forma !== this.aceita || !this.cdus) return;
    const cdu = NOME.has(evento) ? 0 : 1;
    const k = NOME.get(evento - cdu * 72);
    if (k) this.cdus[cdu].tecla(k); else this.recusas++;
  }

  #atender(s) {
    const c = { s, areas: new Map(), defs: new Map(), eventos: new Map(), pedidos: new Map() };
    this.clientes.add(c);
    s.on('error', () => {});
    s.on('close', () => this.clientes.delete(c));
    c.enviar = (tipo, corpo) => {
      const cab = Buffer.alloc(12);
      [12 + corpo.length, 4, tipo].forEach((v, i) => cab.writeUInt32LE(v, i * 4));
      s.write(Buffer.concat([cab, corpo]));
    };
    c.quadro = () => { for (const [id, p] of c.pedidos) {
      const area = this.areas.get(c.areas.get(p.area));
      if (!area) continue;
      const { inicio, tamanho } = c.defs.get(p.def);
      if (inicio + tamanho > area.length) { this.recusas++; continue; }
      const parte = area.subarray(inicio, inicio + tamanho);
      if (p.ultima?.equals(parte)) continue; // so quando muda, como pede a marca CHANGED
      p.ultima = Buffer.from(parte);
      const cab = Buffer.alloc(28);
      [id, 0, p.def, 0, 1, 1, 1].forEach((v, i) => cab.writeUInt32LE(v, i * 4));
      c.enviar(16, Buffer.concat([cab, parte, Buffer.alloc((4 - tamanho % 4) % 4)])); // 16 = CLIENT_DATA
    } };
    let resto = Buffer.alloc(0);
    s.on('data', d => {
      resto = Buffer.concat([resto, d]);
      while (resto.length >= 16 && resto.length >= resto.readUInt32LE(0)) {
        const n = resto.readUInt32LE(0);
        this.#pacote(c, resto.readUInt32LE(8) & 0xffff, resto.subarray(16, n));
        resto = resto.subarray(n);
      }
    });
  }
  #pacote(c, tipo, b) {
    const u = i => b.readUInt32LE(i);
    if (tipo === 0x01) { const r = Buffer.alloc(256 + 40); r.write('KittyHawk'); r.writeUInt32LE(11, 256); c.enviar(2, r); }
    else if (tipo === 0x04) c.eventos.set(u(0), texto(b, 4));
    else if (tipo === 0x05) {
      const nome = c.eventos.get(u(4)), valor = u(8);
      if (nome === 'ROTOR_BRAKE') this.#apertar('rotor', 0x11000 + Math.floor(valor / 100));
      else if (!/^#\d+$/.test(nome ?? '')) this.recusas++;
      else if (valor === 1) this.#apertar('evento', +nome.slice(1));
      else if (valor === 0x20000000) this.#apertar('mouse', +nome.slice(1));
    }
    else if (tipo === 0x37) c.areas.set(u(256), texto(b, 0));
    else if (tipo === 0x39) { if (c.defs.has(u(0))) this.recusas++; c.defs.set(u(0), { inicio: u(4), tamanho: u(8) }); }
    else if (tipo === 0x3b) { if (!c.defs.has(u(8)) || !c.areas.has(u(0))) this.recusas++; else c.pedidos.set(u(4), { area: u(0), def: u(8) }); c.quadro(); }
    else if (tipo === 0x3c) { const corpo = b.subarray(b.length - 8); if (c.areas.get(u(0)) === 'PMDG_NG3_Control' && corpo.readUInt32LE(4) === 0x20000000) this.#apertar('controle', corpo.readUInt32LE(0)); }
    else this.recusas++;
  }
}
