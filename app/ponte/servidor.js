// Entrega o painel ao tablet ou celular e troca telas e teclas com ele por WebSocket.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { timingSafeEqual, createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { TECLAS } from '../painel/cdu.js';

const RAIZ = fileURLToPath(new URL('../painel/', import.meta.url));
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};
export const CODIGO_ERRADO = 4401;
const TIPOS_DE_APARELHO = ['Tablet', 'Celular', 'Computador'];
const resumo = s => createHash('sha256').update(String(s)).digest();

export function criarServidor(aviao, { codigo, aoMudarAparelhos = () => {} }) {
  const servidor = http.createServer(async (req, res) => {
    try {
      const nome = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const arquivo = path.join(RAIZ, nome === '/' ? 'index.html' : nome);
      const tipo = TIPOS[path.extname(arquivo)];
      if (!arquivo.startsWith(RAIZ) || !tipo) throw 0;
      const corpo = await readFile(arquivo);
      res.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }).end(corpo);
    } catch {
      res.writeHead(404).end('Não encontrado');
    }
  });

  // So aceita o painel servido por esta propria ponte, nao outros sites abertos no navegador.
  const mesmaOrigem = ({ req }) => {
    try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
  };
  const wss = new WebSocketServer({ server: servidor, path: '/ws', maxPayload: 1024, verifyClient: mesmaOrigem });
  wss.on('error', () => {}); // o erro de porta e tratado por quem chama listen()

  const aparelhos = new Set();
  const avisar = () => aoMudarAparelhos([...aparelhos].map(c => c.tipo));
  const texto = o => JSON.stringify(o);
  const estado = () => texto({ t: 'estado', sim: aviao.estado === 'conectado', tela: aviao.telas.map(Boolean), demo: !!aviao.demo });
  const luzes = () => texto({ t: 'luzes', luzes: aviao.luzes });
  const quadro = i => Buffer.concat([Buffer.from([i]), aviao.telas[i]]);
  const todos = m => { for (const c of aparelhos) if (c.readyState === WebSocket.OPEN) c.send(m); };

  aviao.on('estado', () => todos(estado()));
  aviao.on('luzes', () => todos(luzes()));
  aviao.on('tela', i => todos(quadro(i)));

  wss.on('connection', (c, req) => {
    c.on('error', () => {});
    const enviado = new URL(req.url, 'http://x').searchParams.get('c') ?? '';
    if (!timingSafeEqual(resumo(enviado.toUpperCase()), resumo(codigo))) return c.close(CODIGO_ERRADO);
    c.vivo = true;
    c.tipo = 'Aparelho';
    aparelhos.add(c);
    avisar();
    c.on('pong', () => { c.vivo = true; });
    c.on('close', () => { aparelhos.delete(c); avisar(); });
    c.send(estado());
    c.send(luzes());
    for (const i of [0, 1]) if (aviao.telas[i]) c.send(quadro(i));
    c.on('message', dados => {
      let m;
      try { m = JSON.parse(dados); } catch { return; }
      if (m?.t === 'tecla' && (m.cdu === 0 || m.cdu === 1) && TECLAS.has(m.k)) aviao.tecla(m.cdu, m.k);
      else if (m?.t === 'oi' && TIPOS_DE_APARELHO.includes(m.tipo)) { c.tipo = m.tipo; avisar(); }
    });
  });

  // Aparelhos somem da rede sem avisar; limpa quem parou de responder.
  const ronda = setInterval(() => {
    for (const c of aparelhos) { if (!c.vivo) c.terminate(); else { c.vivo = false; c.ping(); } }
  }, 10000);

  return {
    servidor,
    escutar: porta => new Promise((ok, falha) => { servidor.once('error', falha); servidor.listen(porta, () => { servidor.off('error', falha); servidor.on('error', () => {}); ok(); }); }),
    fechar: () => new Promise(ok => {
      clearInterval(ronda);
      for (const c of wss.clients) c.terminate();
      servidor.close(() => ok());
      servidor.closeAllConnections();
    }),
  };
}
