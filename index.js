
import makeWASocket, {
  Browsers,
  DisconnectReason,
  useMultiFileAuthState
} from '@whiskeysockets/baileys';

import pino from 'pino';
import { mkdir } from 'node:fs/promises';

import { config } from './config.js';
import { askAI, resetMemory } from './lib/ai.js';

const logger = pino({ level: 'silent' });

function getText(message) {
  let msg = message;

  while (msg?.ephemeralMessage?.message) {
    msg = msg.ephemeralMessage.message;
  }

  return (
    msg?.conversation ||
    msg?.extendedTextMessage?.text ||
    msg?.imageMessage?.caption ||
    msg?.videoMessage?.caption ||
    ''
  ).trim();
}

async function startBot() {
  await mkdir(config.authDir, { recursive: true });

  const { state, saveCreds } =
    await useMultiFileAuthState(config.authDir);

  const sock = makeWASocket({
    auth: state,
    logger,
    
    browser: ['Ubuntu', 'Chrome', '20.0.04'],
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  sock.ev.on('creds.update', saveCreds);

  // CONNECTION UPDATE
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === 'connecting') {
      console.log('Menghubungkan ke WhatsApp...');
    }

    if (connection === 'open') {
      console.log('FIRMANTAT BERHASIL TERHUBUNG!');
    }

    if (connection === 'close') {
      const status =
        lastDisconnect?.error?.output?.statusCode;

      console.log('Koneksi terputus:', status);

      if (status === DisconnectReason.loggedOut) {
        console.log('WhatsApp logout. Perlu pairing ulang.');
      }

      process.exit(1);
    }
  });

  // PAIRING CODE
  if (!state.creds.registered) {
    const phone = config.phone.replace(/\D/g, '');

    console.log('Menunggu koneksi WhatsApp...');

    try {
      let attempts = 0;

      while (sock.ws.readyState !== 1 && attempts < 30) {
        await new Promise(resolve =>
          setTimeout(resolve, 1000)
        );

        attempts++;
      }

      if (sock.ws.readyState !== 1) {
        throw new Error(
          'WebSocket gagal terbuka setelah 30 detik'
        );
      }

      const code = await sock.requestPairingCode(phone);

      console.log('======================');
      console.log('FIRMANTAT PAIRING CODE');
      console.log(code);
      console.log('======================');

    } catch (error) {
      console.error(
        'GAGAL MEMINTA PAIRING CODE:',
        error
      );

      throw error;
    }
  }

  // MESSAGE HANDLER
  const processed = new Set();

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;

      const jid = msg.key.remoteJid;

      if (!jid || jid === 'status@broadcast') continue;

      const id = msg.key.id;

      if (id && processed.has(id)) continue;

      if (id) processed.add(id);

      const text = getText(msg.message);

      // MENU
      if (text.toLowerCase() === '.menu') {
        await sock.sendMessage(
          jid,
          {
            text:
`╭━━〔 ✦ FIRMANTAT ✦ 〕━━╮
┃
┃ 🤡 AI JOMOK ABSURD
┃
┃ ◈ .ask <pertanyaan>
┃ ◈ .ping
┃ ◈ .resetask
┃ ◈ .menu
┃
╰━━━━━━━━━━━━━━━━━━━━╯

WOILAH CIK, MAU APA REK? 😭😹`
          },
          { quoted: msg }
        );

        continue;
      }

      // PING
      if (text.toLowerCase() === '.ping') {
        await sock.sendMessage(
          jid,
          {
            text: 'PONGGG CIK 😭 FIRMANTAT MASIH HIDUP!'
          },
          { quoted: msg }
        );

        continue;
      }

      // RESET MEMORY
      if (text.toLowerCase() === '.resetask') {
        resetMemory(jid);

        await sock.sendMessage(
          jid,
          {
            text: 'WALAH REK 😭 INGATAN AKU DI-RESET!'
          },
          { quoted: msg }
        );

        continue;
      }

      // AI ASK
      if (!/^\.ask(?:\s|$)/i.test(text)) continue;

      const question = text.replace(/^\.ask/i, '').trim();

      if (!question) {
        await sock.sendMessage(
          jid,
          {
            text: 'WOILAH CIK 😭 PERTANYAANNYA MANA?'
          },
          { quoted: msg }
        );

        continue;
      }

      try {
        await sock.sendPresenceUpdate('composing', jid);

        const answer = await askAI(jid, question);

        await sock.sendMessage(
          jid,
          { text: answer },
          { quoted: msg }
        );

      } catch (error) {
        console.error('GEMINI ERROR:', error);

        await sock.sendMessage(
          jid,
          {
            text: 'WALAH REK 😭 OTAK AKU LAGI ERROR, COBA LAGI.'
          },
          { quoted: msg }
        );

      } finally {
        await sock.sendPresenceUpdate('paused', jid)
          .catch(() => {});
      }
    }
  });
}

startBot().catch(error => {
  console.error('FIRMANTAT ERROR:', error);
  process.exit(1);
});
