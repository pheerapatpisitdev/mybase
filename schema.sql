-- D1 schema for the wardrobe bot (database: wardrobe)
CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS outfits (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL, created INTEGER NOT NULL);
-- kv keys: owner_id (Telegram user id of the owner), page_key (secret for the web page), page_html (the web page)
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pending (chat_id TEXT PRIMARY KEY, item_id TEXT NOT NULL, created INTEGER NOT NULL);
-- income/expense entries (รายรับรายจ่าย); photo = stored slip image path
CREATE TABLE IF NOT EXISTS money (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
-- big images (over ~1.5 MB) are split into base64 parts; photos.bytes then holds 'parts:N'
CREATE TABLE IF NOT EXISTS photo_parts (id TEXT NOT NULL, seq INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (id, seq));
