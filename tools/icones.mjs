// Gera os icones a partir de um SVG so. Precisa do Playwright: npx playwright install chromium
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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
// Arte do instalador: o NSIS so aceita BMP de 24 bits, sem transparencia.
const fonte = (await readFile('app/painel/fonts/b612-bold.woff2')).toString('base64');
const bmp = async (w, h, html) => {
  const p = await navegador.newPage({ viewport: { width: w, height: h } });
  await p.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${fonte})}*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden;font:700 12px B}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  const px = Buffer.from(await p.evaluate(async ([dados, w, h]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + dados; await img.decode();
    const c = new OffscreenCanvas(w, h).getContext('2d'); c.drawImage(img, 0, 0);
    return [...c.getImageData(0, 0, w, h).data];
  }, [(await p.screenshot()).toString('base64'), w, h]));
  await p.close();
  const linha = Math.ceil(w * 3 / 4) * 4, b = Buffer.alloc(54 + linha * h);
  b.write('BM'); b.writeUInt32LE(b.length, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14);
  b.writeInt32LE(w, 18); b.writeInt32LE(h, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.writeUInt32LE(linha * h, 34);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, d = 54 + (h - 1 - y) * linha + x * 3;
    b[d] = px[o + 2]; b[d + 1] = px[o + 1]; b[d + 2] = px[o];
  }
  return b;
};
const teclas = [...'ABCDEFGHIJKLMNO'].map(l => `<i>${l}</i>`).join('');
await writeFile('assets/installerSidebar.bmp', await bmp(164, 314, `<style>
  body{background:linear-gradient(#8a857c,#716c64 12%,#57524b);padding:14px;color:#f1eee6}
  .t{height:128px;border-radius:7px;background:#050607;box-shadow:0 0 0 3px #22211f,0 0 0 4px #9a958b;padding:12px 11px;font-size:11px;line-height:19px}
  .t b{color:#ff7af5}.g{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-top:16px}
  i{font-style:normal;height:25px;border-radius:4px;background:linear-gradient(#3b3a38,#1c1b1a);box-shadow:0 0 0 1px #191817;display:grid;place-items:center;font-size:11px}
  h1{font-size:21px;margin-top:19px}p{font-size:10px;margin-top:3px;color:#e4dfd4}</style>
  <div class=t>ACT RTE LEGS<br><b>SBGR</b><br>SBRJ<br>SBSP<br><span style="float:right">ACTIVATE&gt;</span></div><div class=g>${teclas}</div><h1>CDU 738</h1><p>the FMC in your hand</p>`));
await writeFile('assets/installerHeader.bmp', await bmp(150, 57, `<body style="background:#fff"><div style="position:absolute;right:9px;top:6px;width:45px">${svg(14, false)}</div>`));
await navegador.close();
