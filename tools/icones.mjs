// Gera os icones a partir de um SVG so. Precisa do Playwright: npx playwright install chromium
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';

let chromium;
try { ({ chromium } = await import('playwright')); }
catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright')); }

const linhas = [[14, 20, '#F2F4F2'], [22, 30, '#FF7AF5'], [30, 16, '#F2F4F2']];
const svg = (raio, simples) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<defs><linearGradient id="p" x2="0" y2="1"><stop stop-color="#8F897F"/><stop offset="1" stop-color="#5D5850"/></linearGradient></defs>
<rect width="64" height="64" rx="${raio}" fill="url(#p)"/>
<rect x="8" y="7" width="48" height="${simples ? 32 : 31}" rx="4" fill="#07080A"/>
${linhas.map(([y, w, c]) => `<rect x="13" y="${y - 1}" width="${w}" height="${simples ? 5 : 3.6}" rx="1.6" fill="${c}"/>`).join('')}
${(simples ? [[8, 13], [25.5, 13], [43, 13]] : [[8, 9], [21, 9], [34, 9], [47, 9]]).flatMap(([x, w]) => (simples ? [45] : [43, 51.5]).map(y => `<rect x="${x}" y="${y}" width="${w}" height="${simples ? 11 : 6}" rx="1.8" fill="#262422"/>`)).join('')}
</svg>`;

const navegador = await chromium.launch();
const desenhar = async (tamanho, raio = 14, simples = tamanho <= 32) => {
  const p = await navegador.newPage({ viewport: { width: tamanho, height: tamanho } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${tamanho}px}</style>${svg(raio, simples)}`);
  const png = await p.screenshot({ omitBackground: true });
  await p.close();
  return png;
};
await mkdir('assets', { recursive: true });
await writeFile('assets/icon.png', await desenhar(512));
await writeFile('assets/bandeja.png', await desenhar(16, 12));
await writeFile('assets/bandeja@2x.png', await desenhar(32, 12));
await writeFile('app/painel/icone-180.png', await desenhar(180, 0)); // o iOS arredonda sozinho
await writeFile('app/painel/icone-512.png', await desenhar(512, 0));

// O .ico e so um indice seguido dos PNGs.
const tamanhos = [16, 24, 32, 48, 64, 128, 256];
const pngs = await Promise.all(tamanhos.map(t => desenhar(t, t <= 32 ? 12 : 14)));
const cabeca = Buffer.alloc(6 + 16 * pngs.length);
cabeca.writeUInt16LE(1, 2); cabeca.writeUInt16LE(pngs.length, 4);
let inicio = cabeca.length;
pngs.forEach((png, i) => {
  const o = 6 + i * 16;
  cabeca[o] = cabeca[o + 1] = tamanhos[i] % 256;
  cabeca.writeUInt16LE(1, o + 4); cabeca.writeUInt16LE(32, o + 6);
  cabeca.writeUInt32LE(png.length, o + 8); cabeca.writeUInt32LE(inicio, o + 12);
  inicio += png.length;
});
await writeFile('assets/icon.ico', Buffer.concat([cabeca, ...pngs]));
await navegador.close();
