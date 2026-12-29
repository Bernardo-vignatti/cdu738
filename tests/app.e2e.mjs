// Abre o aplicativo de verdade e passa pelo caminho do usuario. Precisa do Playwright.
// node tests/app.e2e.mjs   (no Linux: xvfb-run -a node tests/app.e2e.mjs)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

let pw;
try { pw = await import('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const instalado = process.argv[2];
const electron = instalado ?? createRequire(import.meta.url)('electron');
const dados = await mkdtemp(path.join(os.tmpdir(), 'cdu738-'));
const args = [...(instalado ? [] : ['.']), `--dados=${dados}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];
const app = await pw._electron.launch({ executablePath: electron, args });
const passo = t => console.log('ok', t);
const erros = [];
const visivel = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());

const pc = await app.firstWindow();
pc.on('pageerror', e => erros.push(e.message));
const resumo = async () => (await pc.evaluate(() => window.cdu738.acao('resumo'))).valor;
await pc.waitForSelector('.qr svg');
assert.match(await pc.textContent('#lado-texto'), /Esperando o MSFS/);
let r = await resumo();
passo('abre esperando o MSFS');

const navegador = await pw.chromium.launch();
const c = await navegador.newContext({ viewport: { width: 390, height: 797 }, hasTouch: true, isMobile: true });
const cel = await c.newPage();
cel.on('pageerror', e => erros.push(e.message));
await cel.goto(`http://localhost:${r.porta}/?c=${r.codigo}`);
await cel.waitForSelector('text=Aguardando o MSFS');
await pc.waitForSelector('#estados >> text=Celular');
passo('celular conecta e aparece no PC');

await pc.click('nav [data-ir=config]');
await pc.click('.chave:has([data-pref=demo])');
await cel.waitForSelector('#l-msfs:has-text("DEMO")', { timeout: 6000 });
await cel.tap('[data-k="Q"]');
await pc.waitForFunction(() => document.querySelector('#espelho').getAttribute('aria-label').endsWith('Q'));
passo('demonstracao liga sem reabrir e o espelho segue o celular');

await pc.click('[data-acao=novoCodigo]');
await pc.click('[data-acao=novoCodigo]');
await cel.waitForSelector('#codigo', { timeout: 6000 });
await cel.fill('#codigo', 'ERRADO22');
await cel.tap('.aviso form button');
await cel.waitForSelector('#codigo');
await cel.fill('#codigo', (await resumo()).codigo.toLowerCase());
await cel.tap('.aviso form button');
await cel.waitForSelector('#l-pc.ok');
await cel.waitForFunction(() => document.querySelector('.aviso').hidden);
passo('codigo trocado: celular pede o novo e volta');
await cel.reload();
await cel.waitForSelector('#l-pc.ok', { timeout: 6000 });
passo('recarregar a pagina lembra o codigo novo');

await pc.click('[data-acao=copiarDiagnostico]');
const diagnostico = await app.evaluate(({ clipboard }) => clipboard.readText());
assert.match(diagnostico, /CDU 738 \d/);
assert.ok(!diagnostico.includes((await resumo()).codigo), 'o diagnostico nao leva o codigo');
assert.match((await pc.evaluate(() => window.cdu738.acao('constructor'))).erro, /desconhecida/);
assert.match((await pc.evaluate(() => window.cdu738.acao('definir', { codigo: 'AAAAAAAA' }))).erro, /desconhecida/);
passo('diagnostico sem o codigo e acoes desconhecidas recusadas');

await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
await pc.waitForTimeout(200).catch(() => {});
assert.equal(await visivel(), false);
await cel.tap('[data-k="CLR"]');
assert.ok(await cel.locator('#l-pc.ok').count());
passo('fechar a janela mantem tudo ligado na bandeja');

const segunda = spawn(electron, args, { stdio: 'ignore' });
await new Promise(ok => segunda.on('exit', ok));
assert.equal(await visivel(), true);
passo('abrir de novo mostra a janela em vez de duplicar');

await app.evaluate(({ app: a }) => a.quit()).catch(() => {});
await cel.waitForSelector('text=Aguardando o PC', { timeout: 6000 });
passo('sair desliga o servidor e o celular fica esperando');
assert.match(await readFile(path.join(dados, 'cdu738.log'), 'utf8'), /aberta na porta/);
await navegador.close();
assert.deepEqual(erros, []);
