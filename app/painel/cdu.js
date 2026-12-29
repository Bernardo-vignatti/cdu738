// Definicoes compartilhadas entre a ponte (PC) e o painel (tablet).
// Layout da tela e numeros das teclas: os do SDK do PMDG 737 (NG3).

export const COLUNAS = 24;
export const LINHAS = 14;
export const TAMANHO_TELA = COLUNAS * LINHAS * 3 + 1; // 3 bytes por celula + "ligado"

export const CORES = ['branco', 'ciano', 'verde', 'magenta', 'ambar', 'vermelho'];
export const PEQUENA = 1, INVERTIDA = 2, INATIVA = 4;

const BASE = 0x11000; // THIRD_PARTY_EVENT_ID_MIN
const ordem = [
  'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6',
  'INIT_REF', 'RTE', 'CLB', 'CRZ', 'DES', 'MENU', 'LEGS', 'DEP_ARR', 'HOLD', 'PROG', 'EXEC',
  'N1_LIMIT', 'FIX', 'PREV_PAGE', 'NEXT_PAGE',
  '1', '2', '3', '4', '5', '6', '7', '8', '9', 'DOT', '0', 'PLUS_MINUS',
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'SPACE', 'DEL', 'SLASH', 'CLR',
];
// Numero do evento do CDU do comandante; o do copiloto fica 72 adiante.
export const TECLAS = new Map(ordem.map((nome, i) => [nome, BASE + 534 + i]));
export const evento = (tecla, cdu) => TECLAS.get(tecla) + (cdu ? 72 : 0);

// O PMDG usa alguns codigos proprios para setas e para a caixa de preenchimento.
const ESPECIAIS = { 0x00: ' ', 0xa1: '←', 0xa2: '→', 0xa3: '↑', 0xa4: '↓', 0xb0: '°', 0xca: '☐', 0xea: '☐' };
const CODIGOS = { '←': 0xa1, '→': 0xa2, '↑': 0xa3, '↓': 0xa4, '°': 0xb0, '☐': 0xea };

// Os bytes chegam coluna por coluna; devolvemos linha por linha.
export function decodificar(bytes) {
  const linhas = Array.from({ length: LINHAS }, () => new Array(COLUNAS));
  for (let c = 0; c < COLUNAS; c++) {
    for (let l = 0; l < LINHAS; l++) {
      const i = (c * LINHAS + l) * 3;
      const [codigo, cor, marcas] = [bytes[i], bytes[i + 1], bytes[i + 2]];
      let s = ESPECIAIS[codigo] ?? String.fromCharCode(codigo);
      const minuscula = s >= 'a' && s <= 'z';
      if (minuscula) s = s.toUpperCase();
      linhas[l][c] = {
        s,
        cor: CORES[cor] ?? 'branco',
        pequena: minuscula || !!(marcas & PEQUENA),
        invertida: !!(marcas & INVERTIDA),
        inativa: !!(marcas & INATIVA),
      };
    }
  }
  return { linhas, ligado: bytes[TAMANHO_TELA - 1] === 1 };
}

export const textoDaLinha = (tela, l) => tela.linhas[l].map(c => c.s).join('');

// Usado so pela demonstracao e pelos testes: escreve no mesmo formato do aviao.
export class Quadro {
  bytes = new Uint8Array(TAMANHO_TELA);
  constructor() {
    for (let i = 0; i < TAMANHO_TELA - 1; i += 3) this.bytes[i] = 32;
    this.bytes[TAMANHO_TELA - 1] = 1;
  }
  escrever(linha, coluna, texto, cor = 'branco', marcas = 0) {
    [...String(texto)].forEach((s, n) => {
      const c = coluna + n;
      if (c < 0 || c >= COLUNAS) return;
      const i = (c * LINHAS + linha) * 3;
      this.bytes[i] = CODIGOS[s] ?? s.charCodeAt(0);
      this.bytes[i + 1] = CORES.indexOf(cor);
      this.bytes[i + 2] = marcas;
    });
  }
}
