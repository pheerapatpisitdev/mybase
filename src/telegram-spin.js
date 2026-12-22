// The scheduled job has no request origin. Always link the bot to production.
export const SPIN_URL = 'https://wardrobe-bot.pheerapatpisit.workers.dev/spin';
export const SPIN_MENU_VERSION = 'spin-v1';
export const spinCommand = { command: 'spin', description: 'เปิด Spin สุ่มชุดจากตู้เสื้อผ้า' };
export const isSpinCommand = text => /^\/spin(?:@\w+)?(?:\s|$)/i.test(text);

export function spinKeyboard(privateChat) {
  const link = privateChat ? { web_app: { url: SPIN_URL } } : { url: SPIN_URL };
  return { reply_markup: { inline_keyboard: [[{ text: '🎡 เปิด Spin สุ่มชุด', ...link }]] } };
}

export async function syncSpinMenu(owner, commands, call) {
  const chat_id = Number(owner);
  // Never fall back to changing the default button for every chat.
  if (!Number.isSafeInteger(chat_id) || chat_id <= 0) return false;
  const menu_button = { type: 'web_app', text: 'Spin', web_app: { url: SPIN_URL } };
  if (!(await call('setMyCommands', { commands }))?.ok) return false;
  if (!(await call('setChatMenuButton', { chat_id, menu_button }))?.ok) return false;
  const current = await call('getChatMenuButton', { chat_id });
  return current?.ok && current.result?.type === menu_button.type &&
    current.result.text === menu_button.text && current.result.web_app?.url === SPIN_URL;
}
