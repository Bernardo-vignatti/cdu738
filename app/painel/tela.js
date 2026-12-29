// Desenha a tela do CDU. Usado no tablet, no celular e no espelho da janela do PC.
import { decodificar, LINHAS, COLUNAS } from './cdu.js';

export function criarTela(alvo) {
  alvo.classList.add('tela');
  alvo.setAttribute('role', 'img');
  const celulas = Array.from({ length: LINHAS * COLUNAS }, () => document.createElement('span'));
  alvo.prepend(...celulas);
  return bytes => {
    const { linhas, ligado } = bytes ? decodificar(bytes) : { linhas: [], ligado: false };
    celulas.forEach((el, i) => {
      const c = ligado ? linhas[Math.floor(i / COLUNAS)][i % COLUNAS] : null;
      const caixa = c?.s === '☐';
      const s = !c || caixa ? '' : c.s;
      const classe = !c ? '' : [c.cor, c.pequena && 'p', c.invertida && 'inv', c.inativa && 'inativa', caixa && 'caixa'].filter(Boolean).join(' ');
      if (el.textContent !== s) el.textContent = s;
      if (el.className !== classe) el.className = classe;
    });
    alvo.setAttribute('aria-label', ligado ? 'Tela do CDU: ' + linhas.map(l => l.map(c => c.s).join('').trim()).filter(Boolean).join('; ') : 'Tela do CDU desligada');
  };
}
