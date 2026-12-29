// Encontra e ativa a transmissao do CDU nos arquivos de opcoes do PMDG 737.
import { readFile, writeFile, readdir, copyFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { ativar } from './ini.js';

const listar = p => readdir(p).catch(() => []);

export function basesDoMsfs({ LOCALAPPDATA = '', APPDATA = '' } = process.env) {
  return [
    LOCALAPPDATA && path.join(LOCALAPPDATA, 'Packages', 'Microsoft.FlightSimulator_8wekyb3d8bbwe', 'LocalState', 'packages'), // Microsoft Store
    APPDATA && path.join(APPDATA, 'Microsoft Flight Simulator', 'Packages'), // Steam
  ].filter(Boolean);
}

export async function procurar(bases = basesDoMsfs()) {
  const arquivos = [], semArquivo = [];
  for (const base of bases) {
    for (const aviao of (await listar(base)).filter(n => /^pmdg-aircraft-73\d$/i.test(n))) {
      const pasta = path.join(base, aviao, 'work');
      // O nome varia conforme a versao: 737_Options.ini ou 737NG3_Options.ini.
      const inis = (await listar(pasta)).filter(n => /^737.*options\.ini$/i.test(n));
      if (!inis.length) semArquivo.push(aviao);
      for (const n of inis) {
        const arquivo = path.join(pasta, n);
        const texto = await readFile(arquivo, 'latin1');
        arquivos.push({ aviao, arquivo, pronto: ativar(texto) === texto });
      }
    }
  }
  return { arquivos, semArquivo };
}

export async function ativarArquivo(arquivo) {
  const antes = await readFile(arquivo, 'latin1');
  const depois = ativar(antes);
  if (antes === depois) return false;
  await copyFile(arquivo, `${arquivo}.${Date.now()}.bak`);
  await writeFile(arquivo, depois, 'latin1');
  return true;
}

export const msfsAberto = () => new Promise(r => {
  if (process.platform !== 'win32') return r(false);
  execFile('tasklist', ['/FI', 'IMAGENAME eq FlightSimulator.exe', '/NH'], { windowsHide: true }, (_, saida = '') => r(/FlightSimulator\.exe/i.test(saida)));
});
