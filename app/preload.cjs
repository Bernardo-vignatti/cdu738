const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cdu738', {
  acao: (nome, valor) => ipcRenderer.invoke('acao', nome, valor),
  ouvir: (canal, f) => {
    if (['resumo', 'tela', 'luzes'].includes(canal)) ipcRenderer.on(canal, (_, dados) => f(dados));
  },
});
