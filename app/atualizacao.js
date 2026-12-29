// Procura versoes novas nas releases do GitHub. Baixar e instalar so com um clique.
import { app } from 'electron';
import pacote from 'electron-updater';

export function prepararAtualizacao({ anotar, aoMudar }) {
  const estado = { fase: 'parado', versao: '', progresso: 0 };
  const mudar = novo => { Object.assign(estado, novo); aoMudar(); };
  if (!app.isPackaged || process.platform !== 'win32') {
    return { estado, procurar() { throw new Error('Updates only work in the installed app.'); }, instalar() {} };
  }
  const { autoUpdater } = pacote;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.logger = null;
  autoUpdater.on('update-available', i => mudar({ fase: 'disponivel', versao: i.version }));
  autoUpdater.on('update-not-available', () => mudar({ fase: 'em-dia' }));
  autoUpdater.on('download-progress', p => mudar({ fase: 'baixando', progresso: Math.round(p.percent) }));
  autoUpdater.on('error', e => { anotar(`Update: ${e.message.split('\n')[0]}`); mudar({ fase: 'erro' }); });
  const procurar = async () => { mudar({ fase: 'procurando' }); await autoUpdater.checkForUpdates().catch(() => {}); };
  setTimeout(procurar, 8000);
  setInterval(() => { if (['parado', 'em-dia', 'erro'].includes(estado.fase)) procurar(); }, 6 * 3600e3);
  return {
    estado, procurar,
    async instalar(antesDeSair) {
      if (estado.fase !== 'disponivel') return;
      mudar({ fase: 'baixando', progresso: 0 });
      try { await autoUpdater.downloadUpdate(); } catch { throw new Error('Could not download the update. Try again later.'); }
      antesDeSair();
      autoUpdater.quitAndInstall(true, true);
    },
  };
}
