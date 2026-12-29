// Refaz as imagens do README com o app em demonstracao. Precisa do Playwright.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdtemp, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const exigir = createRequire(import.meta.url);
let pw;
try { pw = await import('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const destino = process.argv[2] ?? 'docs';
await mkdir(destino, { recursive: true });
const dados = await mkdtemp(path.join(os.tmpdir(), 'cdu738-'));
const app = await pw._electron.launch({ executablePath: exigir('electron'), args: ['.', '--demo', `--dados=${dados}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])] });
const erros = [];
const pc = await app.firstWindow();
pc.on('pageerror', e => erros.push(e.message));
pc.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
await pc.waitForSelector('.qr svg');
const { porta, codigo } = (await pc.evaluate(() => window.cdu738.acao('resumo'))).valor;

const navegador = await pw.chromium.launch();
const foto = async (nome, aparelho, preparar) => {
  const c = await navegador.newContext({ hasTouch: true, deviceScaleFactor: 2, ...aparelho });
  const p = await c.newPage();
  p.on('pageerror', e => erros.push(`${nome}: ${e.message}`));
  await p.goto(`http://localhost:${porta}/?c=${codigo}`);
  await p.waitForSelector('#l-pc.ok');
  await preparar?.(p);
  await p.waitForTimeout(250);
  await p.screenshot({ path: `${destino}/${nome}.png` });
  return p;
};
const tocar = async (p, ...teclas) => { for (const k of teclas) await p.tap(`[data-k="${k}"]`); };
await foto('tablet', { viewport: { width: 820, height: 1106 } }, p => tocar(p, 'LEGS'));
await foto('tablet-deitado', { viewport: { width: 1180, height: 746 } }, p => tocar(p, 'PROG'));
await foto('celular', { viewport: { width: 390, height: 797 }, isMobile: true }, p => tocar(p, 'RTE', ...'SBSP', 'L1', 'R6'));
await pc.waitForTimeout(400);
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1180, 1000));
for (const pagina of ['painel', 'conectar', 'pmdg', 'config']) {
  await pc.click(`nav [data-ir=${pagina}]`);
  await pc.waitForTimeout(300);
  await pc.screenshot({ path: `${destino}/pc-${pagina}.png` });
}
await navegador.close();
await app.close();
console.log(erros.length ? erros : 'Sem erros.');
