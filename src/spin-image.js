// Spin picture for a NEW clothing upload (clothes, and belts, watches and socks shown as props): OpenAI redraws the garment as a clean, full-length product image.
// Costs the owner's OpenAI credit (about $0.05 per image, owner's choice Dec 23). The original photo is never changed.
export const SPIN_IMAGE_MODEL = 'gpt-image-2.6-flare';
const KIND = { top: 'top', shirt: 'shirt', outer: 'jacket', bottom: 'trousers', jeans: 'jeans', shoes: 'pair of shoes', belt: 'belt', watch: 'wristwatch', socks: 'pair of socks' };

export function spinPrompt(it) {
  const s = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const kind = KIND[it.cat] || 'garment';
  const facts = [
    s(it.brand) && `Brand: ${s(it.brand)}.`,
    s(it.model) && `Model: ${s(it.model)}.`,
    s(it.name) && `Name: ${s(it.name)}.`,
    s(it.color) && `Colour (Thai): ${s(it.color)}.`,
    s(it.material) && `Material (Thai): ${s(it.material)}.`,
    s(it.size) && `Size: ${s(it.size)}.`,
  ].filter(Boolean).join(' ');
  return `Create a clean e-commerce product photo of the exact ${kind} shown in the reference image. ${facts} ` +
    `Keep its real colour, fabric, wash, cut and details (logos, labels, buttons, stitching) as in the reference and as this model really looks. ` +
    `Show the WHOLE ${kind}, full length, nothing cropped, laid flat or on an invisible mannequin, seen from the front, centered with a small margin. ` +
    `Plain transparent or pure white background, soft even studio light. No people, no hands, no hanger, no text, no price, no phone or app interface. Portrait 2:3.`;
}

// returns { bytes: Uint8Array, mime, usage } or throws
export async function drawSpinImage(env, it, src) {
  if (!env.OPENAI_API_KEY) throw new Error('no OPENAI_API_KEY');
  const form = (bg) => {
    const f = new FormData();
    f.append('model', SPIN_IMAGE_MODEL);
    f.append('image[]', new Blob([src.bytes], { type: src.mime || 'image/jpeg' }), 'item.jpg');
    f.append('prompt', spinPrompt(it));
    f.append('size', '1024x1536'); f.append('quality', 'medium'); f.append('n', '1');
    if (bg) { f.append('background', 'transparent'); f.append('output_format', 'png'); }
    return f;
  };
  const call = bg => fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: 'Bearer ' + env.OPENAI_API_KEY }, body: form(bg) });
  let r = await call(true);
  if (r.status === 400) r = await call(false); // a 400 is refused before any image is made, so it costs nothing
  const j = await r.json().catch(() => ({}));
  const data = j.data && j.data[0] && j.data[0].b64_json;
  if (!r.ok || !data) throw new Error('openai ' + r.status + ' ' + (j.error && j.error.message || ''));
  const bin = atob(data); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, mime: 'image/png', usage: j.usage };
}
