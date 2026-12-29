// Instala a versao publicada anterior, oferece a de dist/ e clica em atualizar.
// So no Windows, no GitHub Actions: troca o app instalado de verdade.
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import { createReadStream, statSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const pw = await import('playwright');
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const pasta = path.join(process.env.ProgramFiles, 'CDU 738');
const exe = path.join(pasta, 'CDU 738.exe');
const instalada = () => { try { return execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Item '${exe}').VersionInfo.ProductVersion`]).toString().trim(); } catch { return ''; } };
const aberto = () => execSync('tasklist /FI "IMAGENAME eq CDU 738.exe" /NH').toString().includes('CDU 738.exe');
const pausa = ms => new Promise(r => setTimeout(r, ms));

const releases = await (await fetch('https://api.github.com/repos/Bernardo-vignatti/cdu738/releases', { headers: { authorization: `Bearer ${process.env.GH_TOKEN}` } })).json();
const anterior = releases.filter(r => !r.draft && r.tag_name !== 'v' + version).flatMap(r => r.assets).find(a => /^CDU-738-Setup-.*\.exe$/.test(a.name));
if (!anterior) { console.log('Nenhuma versao anterior publicada; nada a testar.'); process.exit(); }
const temp = await mkdtemp(path.join(os.tmpdir(), 'cdu738-'));
const setup = path.join(temp, anterior.name);
await writeFile(setup, Buffer.from(await (await fetch(anterior.browser_download_url)).arrayBuffer()));
execFileSync(setup, ['/S']);
const antes = instalada();
assert.ok(antes && !antes.startsWith(version), `instalou ${antes}`);
console.log('ok instalada a', antes);

// O app procuraria no GitHub; aqui ele recebe os arquivos que acabaram de ser gerados.
const servidor = http.createServer((q, r) => {
  const arquivo = path.join('dist', path.basename(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  let tamanho;
  try { tamanho = statSync(arquivo).size; } catch { r.writeHead(404).end(); return; }
  const m = /^bytes=(\d+)-(\d+)$/.exec(q.headers.range ?? '');
  const [a, b] = m ? [+m[1], +m[2]] : [0, tamanho - 1];
  r.writeHead(m ? 206 : 200, { 'content-length': b - a + 1, 'accept-ranges': 'bytes', ...(m && { 'content-range': `bytes ${a}-${b}/${tamanho}` }) });
  createReadStream(arquivo, { start: a, end: b }).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(ok => servidor.once('listening', ok));
await writeFile(path.join(pasta, 'resources', 'app-update.yml'), `provider: generic\nurl: http://127.0.0.1:${servidor.address().port}/\nupdaterCacheDirName: cdu738-updater\n`);

const app = await pw._electron.launch({ executablePath: exe, args: [`--dados=${path.join(temp, 'dados')}`] });
const pc = await app.firstWindow();
await pc.waitForSelector('#nova:visible', { timeout: 40000 });
assert.equal((await pc.textContent('#nova-v')).trim(), version);
console.log('ok o app avisa que existe a', version);
await pc.click('#nova');
await pc.click('#atualizar[data-acao=instalarAtualizacao]', { noWaitAfter: true });
for (let i = 0; i < 90 && !(instalada().startsWith(version) && aberto()); i++) await pausa(1000);
assert.ok(instalada().startsWith(version), `ficou na ${instalada()}`);
assert.ok(aberto(), 'o app nao reabriu');
console.log('ok um clique instalou a', instalada(), 'e reabriu o app');
execSync('taskkill /F /IM "CDU 738.exe"');
process.exit();
