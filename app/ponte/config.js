// Preferencias guardadas na pasta de dados do aplicativo.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import path from 'node:path';
import { METODOS } from './pmdg.js';

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0 e 1, faceis de confundir
export const gerarCodigo = () => Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

const logico = v => typeof v === 'boolean';
const REGRAS = {
  porta: [7380, v => Number.isInteger(v) && v >= 1024 && v <= 65535],
  metodo: ['evento', v => METODOS.includes(v)],
  teclasTestadas: [false, logico],
  codigo: [null, v => typeof v === 'string' && /^[A-Z2-9]{8}$/.test(v)],
  rede: ['', v => typeof v === 'string' && v.length < 64],
  demo: [false, logico],
  iniciarComWindows: [true, logico],
  avisouSegundoPlano: [false, logico],
};
export const valido = (chave, valor) => Object.hasOwn(REGRAS, chave) && REGRAS[chave][1](valor);

export class Config {
  constructor(arquivo) {
    this.arquivo = arquivo;
    let lido = {};
    try { lido = JSON.parse(readFileSync(arquivo, 'utf8')) ?? {}; } catch {}
    this.valores = Object.fromEntries(Object.entries(REGRAS).map(([k, [padrao, ok]]) => [k, ok(lido[k]) ? lido[k] : padrao]));
    if (!this.valores.codigo) this.definir({ codigo: gerarCodigo() });
  }
  definir(mudancas) {
    for (const [k, v] of Object.entries(mudancas)) {
      if (!valido(k, v)) throw new Error(`Valor inválido para ${k}`);
      this.valores[k] = v;
    }
    // Grava ao lado e troca, para uma queda de energia nao estragar o arquivo.
    mkdirSync(path.dirname(this.arquivo), { recursive: true });
    writeFileSync(this.arquivo + '.novo', JSON.stringify(this.valores, null, 2));
    renameSync(this.arquivo + '.novo', this.arquivo);
  }
}
