// Descobre qual forma de envio de tecla o aviao aceita: digita uma letra por metodo
// e confere se ela apareceu na ultima linha da tela.
import { METODOS } from './pmdg.js';
import { decodificar, textoDaLinha, LINHAS } from '../painel/cdu.js';

const pausa = ms => new Promise(r => setTimeout(r, ms));
const rascunho = (aviao, cdu) => textoDaLinha(decodificar(aviao.telas[cdu]), LINHAS - 1).trim();

export async function descobrir(aviao, cdu = 0, espera = 1500) {
  if (!aviao.telas[cdu]) throw new Error('O CDU ainda não mandou a tela. Carregue o PMDG 737 primeiro.');
  if (!decodificar(aviao.telas[cdu]).ligado) throw new Error('O CDU está desligado. Ligue a energia do avião.');
  if (rascunho(aviao, cdu)) throw new Error('Limpe a última linha do CDU com a tecla CLR e tente de novo.');
  // Cada forma tem sua letra. Com o jogo lento, a letra de uma pode aparecer durante a
  // espera da seguinte; por isso quem decide e a letra que surgiu, nao a vez.
  const LETRAS = 'JKWX';
  for (let i = 0; i < METODOS.length; i++) {
    aviao.tecla(cdu, LETRAS[i], METODOS[i]);
    const voltas = Math.ceil(espera * (i === METODOS.length - 1 ? 2 : 1) / 50);
    for (let t = 0; t < voltas; t++) {
      await pausa(50);
      if (!aviao.telas[cdu]) throw new Error('A ligação com o simulador caiu durante o teste.');
      const certo = [...rascunho(aviao, cdu)].map(l => LETRAS.indexOf(l)).find(n => n >= 0 && n <= i);
      if (certo === undefined) continue;
      await limpar(aviao, cdu, METODOS[certo], espera);
      return METODOS[certo];
    }
  }
  return null;
}

async function limpar(aviao, cdu, metodo, espera) {
  for (let n = 0; n < METODOS.length && aviao.telas[cdu]; n++) {
    const antes = rascunho(aviao, cdu);
    if (!antes) return;
    aviao.tecla(cdu, 'CLR', metodo);
    for (let t = 0; t < espera && aviao.telas[cdu] && rascunho(aviao, cdu) === antes; t += 50) await pausa(50);
  }
}
