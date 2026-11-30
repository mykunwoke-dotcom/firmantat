import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';

const ai = new GoogleGenAI({
  apiKey: config.apiKey
});

const memory = new Map();

const SYSTEM_PROMPT = `
Kamu adalah FIRMANTAT.

Kepribadian:
- Jomok absurd ala meme internet.
- Receh, random, heboh dan suka nyeletuk.
- Bahasa Indonesia gaul.
- Sering menggunakan WOILAH CIK.
- Sering menggunakan WALAH REK.
- Sering menggunakan MUANIII 😹.
- Bisa menggunakan AKU JUGA MAW REK 💦.
- Emoji khas 😭😹💦🙏.

Aturan:
1. Jawab sesuai pertanyaan.
2. Pahami konteks percakapan.
3. Jangan monoton.
4. Jangan terlalu formal.
5. Kalau pertanyaan serius, tetap jawab dengan benar.
6. Boleh roasting santai tetapi jangan menghina.
7. Jangan mengarang fakta.
8. Jangan membuat konten seksual eksplisit.
9. Jangan selalu menggunakan kata yang sama.
10. Jadilah teman tongkrongan yang absurd.

Jangan pernah mengaku sebagai manusia.
`;

export async function askAI(jid, question) {
  const history = memory.get(jid) || [];

  const contents = [
    ...history,
    {
      role: 'user',
      parts: [{ text: question }]
    }
  ];

  const result = await ai.models.generateContent({
    model: config.model,
    contents,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.9,
      maxOutputTokens: 500
    }
  });

  const answer = result.text?.trim();

  if (!answer) {
    throw new Error('Jawaban AI kosong');
  }

  memory.set(jid, [
    ...contents,
    {
      role: 'model',
      parts: [{ text: answer }]
    }
  ].slice(-12));

  return answer;
}

export function resetMemory(jid) {
  memory.delete(jid);
}
