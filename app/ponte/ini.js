// Liga a transmissao do CDU no arquivo de opcoes, sem mexer no resto do conteudo.
export const CHAVES = { EnableDataBroadcast: '1', 'EnableCDUBroadcast.0': '1', 'EnableCDUBroadcast.1': '1' };

export function ativar(texto) {
  const fim = texto.includes('\r\n') ? '\r\n' : '\n';
  const linhas = texto.split(/\r?\n/);
  let inicio = linhas.findIndex(l => /^\s*\[SDK\]\s*$/i.test(l));
  if (inicio < 0) {
    while (linhas.length && !linhas.at(-1).trim()) linhas.pop();
    if (linhas.length) linhas.push('');
    inicio = linhas.push('[SDK]') - 1;
    linhas.push('');
  }
  for (const [chave, valor] of Object.entries(CHAVES)) {
    let limite = linhas.findIndex((l, i) => i > inicio && /^\s*\[/.test(l));
    if (limite < 0) limite = linhas.length;
    const i = linhas.findIndex((l, n) => n > inicio && n < limite && l.split('=')[0].trim().toLowerCase() === chave.toLowerCase());
    if (i < 0) {
      while (limite > inicio + 1 && !linhas[limite - 1].trim()) limite--;
      linhas.splice(limite, 0, `${chave}=${valor}`);
    } else if (linhas[i].split('=')[1]?.split(';')[0].trim() !== valor) linhas[i] = `${chave}=${valor}`;
  }
  return linhas.join(fim);
}
