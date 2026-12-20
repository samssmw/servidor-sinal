// ping.mjs: pergunta ao servidor Bedrock se ele está no ar, do mesmo jeito que o jogo faz (UDP).
import dgram from 'node:dgram';
import { randomBytes } from 'node:crypto';

const HOST = process.env.MC_HOST, PORTA = Number(process.env.MC_PORTA);
if (!HOST || !PORTA) { console.error('Faltam os secrets MC_HOST e MC_PORTA.'); process.exit(1); }

const MAGIC = Buffer.from('00ffff00fefefefefdfdfdfd12345678', 'hex');

function pingar(esperaMs = 4000) {
  return new Promise(resolve => {
    const s = dgram.createSocket('udp4');
    let t;
    const fim = r => { clearTimeout(t); try { s.close(); } catch {} resolve(r); };
    t = setTimeout(() => fim(null), esperaMs);
    s.on('error', () => fim(null));
    s.on('message', m => { if (m[0] === 0x1c && m.length >= 35) fim(m.subarray(35, 35 + m.readUInt16BE(33)).toString('utf8')); });
    const p = Buffer.alloc(33);
    p[0] = 0x01; p.writeBigInt64BE(BigInt(Date.now()), 1); MAGIC.copy(p, 9); randomBytes(8).copy(p, 25);
    s.send(p, PORTA, HOST, e => { if (e) fim(null); });
  });
}

let bruto = null;
for (let i = 1; i <= 3 && !bruto; i++) {
  bruto = await pingar();
  if (!bruto) console.log(`Tentativa ${i}: sem resposta`);
}
if (!bruto) {
  console.error('RESULTADO: SEM RESPOSTA (o servidor não respondeu ao ping vindo do GitHub)');
  process.exit(1);
}

const c = bruto.split(';');   // MCPE;motd;protocolo;versão;jogadores;máximo;id;motd2;...
const fora = /offline|●\s*(starting|loading|saving|stopping|preparing|queue|waiting)/i.test([c[1], c[3], c[7]].join(' '));
console.log('Resposta bruta:', bruto);
console.log('RESULTADO:', fora ? 'OFFLINE' : 'ONLINE', '| jogadores:', c[4], '/', c[5]);
