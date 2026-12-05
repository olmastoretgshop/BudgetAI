import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botUpdate, callsOf, fakeTg, resetCalls } from './helpers';

/** The first /start answers with the welcome picture in the person's language; later ones are text. */
const { putSetting, getSetting } = await import('../src/server/store');

const start = (id: number, lang: string, text = '/start') =>
  botUpdate({ message: { message_id: id, from: { id, first_name: 'Ali', language_code: lang }, chat: { id, type: 'private' }, text } });

test('first /start: the picture in the person’s language with the text as caption; then plain text', async () => {
  // No site address yet: plain text, as before.
  resetCalls();
  await start(8001, 'en');
  assert.equal(callsOf('sendPhoto').length, 0);
  assert.equal(callsOf('sendMessage').filter((c) => c.params.chat_id === 8001).length, 1);

  await putSetting('app_url', 'https://puldon.example');
  // A Russian-speaking newcomer: the Russian picture from the site, the welcome text as its caption, the Open button.
  resetCalls();
  await start(8002, 'ru');
  const [p] = callsOf('sendPhoto');
  assert.equal(p.params.chat_id, 8002);
  assert.equal(p.params.photo, 'https://puldon.example/welcome/welcome-ru.png?v=1');
  assert.match(String(p.params.caption), /Пулдон|Puldon/);
  assert.ok((p.params.reply_markup as any).inline_keyboard[0][0].web_app);
  assert.equal(callsOf('sendMessage').filter((c) => c.params.chat_id === 8002).length, 0);
  // Telegram's file id is kept, so the next Russian newcomer gets it instantly.
  const saved = await getSetting<string>('welcome_photo:1:ru');
  assert.match(String(saved), /^PHb/);
  resetCalls();
  await start(8003, 'ru');
  assert.equal(callsOf('sendPhoto')[0].params.photo, saved);
  // Uzbek is the default for any other language.
  resetCalls();
  await start(8004, 'tr');
  assert.match(String(callsOf('sendPhoto')[0].params.photo), /welcome-uz\.png/);
  // The same person again: plain text, no picture.
  resetCalls();
  await start(8002, 'ru');
  assert.equal(callsOf('sendPhoto').length, 0);
  assert.equal(callsOf('sendMessage').filter((c) => c.params.chat_id === 8002).length, 1);
});

test('if Telegram refuses the picture, the welcome text still arrives', async () => {
  await putSetting('app_url', 'https://puldon.example');
  fakeTg.failSendPhoto = true;
  try {
    resetCalls();
    await start(8010, 'en');
    assert.ok(callsOf('sendPhoto').length >= 1);
    assert.equal(callsOf('sendMessage').filter((c) => c.params.chat_id === 8010).length, 1);
  } finally {
    fakeTg.failSendPhoto = false;
  }
});
