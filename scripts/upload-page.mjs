// Puts public/index.html into D1 (kv.page_html), which the worker serves at "/".
// Usage: node scripts/upload-page.mjs   (needs wrangler logged in to the BOYDEV account)
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execSync } from 'node:child_process';
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const hex = Buffer.from(html, 'utf8').toString('hex');
const sql = `INSERT INTO kv(k,v) VALUES('page_html', CAST(X'${hex}' AS TEXT)) ON CONFLICT(k) DO UPDATE SET v=excluded.v;`;
const tmp = new URL('../.page-upload.sql', import.meta.url);
writeFileSync(tmp, sql);
try { execSync(`npx wrangler d1 execute wardrobe --remote --file=${tmp.pathname}`, { stdio: 'inherit' }); }
finally { unlinkSync(tmp); }
