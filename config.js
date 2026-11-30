import 'dotenv/config';

export const config = {
  name: 'FIRMANTAT',
  prefix: '.',
  phone: process.env.WA_PHONE_NUMBER,
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  authDir: process.env.AUTH_DIR || './auth'
};

if (!config.phone || !config.apiKey) {
  throw new Error('Nomor WA atau API Key belum diisi!');
}
