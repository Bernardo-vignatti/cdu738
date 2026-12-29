// Um voo inteiro no aplicativo de verdade, com o MSFS falso no canal que o jogo usa.
// node tests/voo.e2e.mjs [caminho do app instalado]   (precisa do Playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CANO, MsfsFalso } from './msfs-falso.mjs';

let pw;
try { pw = await import('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const instalado = process.argv[2];
const windows = process.platform === 'win32';
const raiz = await mkdtemp(path.join(os.tmpdir(), 'cdu738-'));
const work = path.join(raiz, 'local', 'Packages', 'Microsoft.FlightSimulator_8wekyb3d8bbwe', 'LocalState', 'packages', 'pmdg-aircraft-738', 'work');
await mkdir(work, { recursive: true });
await writeFile(path.join(work, '737_Options.ini'), '[Geral]\r\nUnidade=KG\r\n');

const app = await pw._electron.launch({
  executablePath: instalado ?? createRequire(import.meta.url)('electron'),
  args: [...(instalado ? [] : ['.']), `--dados=${path.join(raiz, 'dados')}`, ...(windows ? [] : ['--no-sandbox'])],
  env: { ...process.env, LOCALAPPDATA: path.join(raiz, 'local'), APPDATA: path.join(raiz, 'roaming') },
});
const passo = t => console.log('ok', t);
const erros = [];
const pc = await app.firstWindow();
pc.on('pageerror', e => erros.push(e.message));
await pc.waitForSelector('.qr svg');
const { porta, codigo } = (await pc.evaluate(() => window.cdu738.acao('resumo'))).valor;

await pc.click('nav [data-ir=pmdg]');
await pc.click('#ativar');
await pc.waitForSelector('#opcoes-etiqueta:has-text("ligada")');
assert.equal(await readFile(path.join(work, '737_Options.ini'), 'latin1'), '[Geral]\r\nUnidade=KG\r\n\r\n[SDK]\r\nEnableDataBroadcast=1\r\nEnableCDUBroadcast.0=1\r\nEnableCDUBroadcast.1=1\r\n');
passo('liga a transmissao no arquivo do PMDG');

const navegador = await pw.chromium.launch();
const cel = await (await navegador.newContext({ viewport: { width: 390, height: 797 }, hasTouch: true, isMobile: true })).newPage();
cel.on('pageerror', e => erros.push(e.message));
await cel.goto(`http://localhost:${porta}/?c=${codigo}`);
await cel.waitForSelector('text=Aguardando o MSFS');

const msfs = new MsfsFalso({ aceita: 'mouse', atraso: 30 });
await msfs.abrir(windows ? CANO : { port: 2048, host: 'localhost' });
await cel.waitForSelector('text=Aguardando o CDU', { timeout: 15000 });
passo('acha o MSFS sozinho');
msfs.carregarAviao();
await cel.waitForSelector('#l-cdu.ok', { timeout: 15000 });
passo('mostra a tela assim que o aviao carrega');

await pc.click('#testar');
await pc.waitForSelector('#teclas-etiqueta:has-text("funcionando")', { timeout: 15000 });
passo('descobre como apertar as teclas');

for (const k of [...'SBSP', 'L1', 'R6']) await cel.tap(`[data-k="${k}"]`);
await cel.waitForSelector('#exec.acesa');
assert.equal(msfs.cdus[0].d.origem, 'SBSP');
await cel.waitForFunction(() => document.querySelector('#tela').getAttribute('aria-label').includes('SBSP'));
await cel.tap('#exec');
await cel.waitForSelector('#exec:not(.acesa)');
await cel.tap('[data-cdu="1"]');
await cel.tap('[data-k="PROG"]');
await cel.waitForFunction(() => document.querySelector('#tela').getAttribute('aria-label').includes('PROGRESS'));
assert.equal(msfs.cdus[1].pagina, 'PROG');
passo('digita a rota, executa e troca de lado pelo celular');

const tempos = [];
for (let i = 0; i < 10; i++) {
  const antes = await cel.getAttribute('#tela', 'aria-label');
  const t = Date.now();
  await cel.tap(`[data-k="${i}"]`);
  await cel.waitForFunction(a => document.querySelector('#tela').getAttribute('aria-label') !== a, antes);
  tempos.push(Date.now() - t);
}
console.log('   toque ate a tela, com 30 ms de aviao:', tempos.sort((a, b) => a - b)[5], 'ms');

await msfs.fechar();
await cel.waitForSelector('text=Aguardando o MSFS', { timeout: 15000 });
const outro = new MsfsFalso({ aceita: 'mouse' });
await outro.abrir(windows ? CANO : { port: 2048, host: 'localhost' });
outro.carregarAviao();
await cel.waitForSelector('#l-cdu.ok', { timeout: 20000 });
await cel.tap('[data-cdu="0"]');
await cel.tap('[data-k="Z"]');
await cel.waitForFunction(() => document.querySelector('#tela').getAttribute('aria-label').endsWith('Z'));
passo('fechar e reabrir o MSFS religa tudo, com as teclas lembradas');
assert.equal(msfs.recusas + outro.recusas, 0);

await navegador.close();
await app.evaluate(({ app: a }) => a.quit()).catch(() => {});
await outro.fechar();
assert.deepEqual(erros, []);
process.exit();
