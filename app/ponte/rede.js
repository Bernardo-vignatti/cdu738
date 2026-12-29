import os from 'node:os';

// Adaptadores criados por maquinas virtuais e VPNs quase nunca sao a rede do tablet.
const VIRTUAL = /vethernet|virtual|vmware|vbox|docker|wsl|hyper-v|tailscale|zerotier|hamachi|radmin|vpn|\btap\b|\btun/i;

export function redes(interfaces = os.networkInterfaces()) {
  const nota = r => (r.virtual ? 0 : 4) + (/wi-?fi|wlan|ethernet|^en|^eth/i.test(r.nome) ? 2 : 0) + (r.ip.startsWith('192.168.') ? 1 : 0);
  return Object.entries(interfaces)
    .flatMap(([nome, lista]) => lista.map(r => ({ ...r, nome })))
    .filter(r => r.family === 'IPv4' && !r.internal && !r.address.startsWith('169.254.'))
    .map(r => ({ nome: r.nome, ip: r.address, virtual: VIRTUAL.test(r.nome) }))
    .sort((a, b) => nota(b) - nota(a));
}
