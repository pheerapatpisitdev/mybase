import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSpinCommand, spinKeyboard, spinCommand, syncSpinMenu, SPIN_URL } from '../src/telegram-spin.js';

test('Spin accepts an exact command, including a bot mention', () => {
  for (const s of ['/spin', '/spin@mybase_bot', '/spin test']) assert.ok(isSpinCommand(s));
  for (const s of ['spin', '/spinner', '/web']) assert.ok(!isSpinCommand(s));
});

test('only private chats use a Web App button', () => {
  assert.equal(spinKeyboard(true).reply_markup.inline_keyboard[0][0].web_app.url, SPIN_URL);
  const button = spinKeyboard(false).reply_markup.inline_keyboard[0][0];
  assert.equal(button.url, SPIN_URL);
  assert.equal(button.web_app, undefined);
});

test('menu sync targets the owner and checks the returned button', async () => {
  const commands = [{ command: 'web', description: 'mYBase' }, spinCommand];
  const calls = [];
  const result = await syncSpinMenu('123', commands, async (method, body) => {
    calls.push([method, body]);
    return { ok: true, result: method === 'getChatMenuButton' ? calls[1][1].menu_button : true };
  });
  assert.equal(result, true);
  assert.deepEqual(calls, [
    ['setMyCommands', { commands }],
    ['setChatMenuButton', { chat_id: 123, menu_button: { type: 'web_app', text: 'Spin', web_app: { url: SPIN_URL } } }],
    ['getChatMenuButton', { chat_id: 123 }],
  ]);
});

test('menu sync never sets a global button or marks mismatches as ready', async () => {
  for (const id of [null, '0', '-42', 'unknown']) assert.equal(await syncSpinMenu(id, [], assert.fail), false);
  assert.equal(await syncSpinMenu('123', [], async () => ({ ok: false })), false);
  assert.equal(await syncSpinMenu('123', [], async () => ({ ok: true, result: { type: 'commands' } })), false);
});
