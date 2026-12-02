// Бүх хичээлийн картыг хэвлэх PDF болгоно: npm run cards:pdf [-- гаралтын/зам.pdf]
// A4 хуудсанд A6 хэмжээтэй 4 карт, тасдах зураастай. Chrome эсвэл Edge хэрэгтэй (CHROME_PATH-аар зааж болно).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { grade6 } from '../src/content/grade6.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || join(root, '..', 'Түүх VI - хичээлийн картууд.pdf'));

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const imgUrl = (src) => pathToFileURL(join(root, 'public', src)).href;

// Бүх картыг дарааллаар нь, сэдвийн мэдээлэлтэй нь
const cards = [];
const credits = [];
for (const [ci, ch] of grade6.chapters.entries()) {
  for (const t of ch.topics) {
    t.cards.forEach((k, i) => {
      cards.push({ ...k, ch, ci, t, n: i + 1, of: t.cards.length, no: cards.length + 1 });
      if (k.img) credits.push({ no: cards.length, title: k.title, ...k.img });
    });
  }
}

const card = (k) => `
  <article class="card" style="--c:${k.ch.color}">
    <header><span>Бүлэг ${k.ci + 1} · ${esc(k.t.emoji)} ${esc(k.t.title)}</span><span>${k.n}/${k.of}</span></header>
    ${k.img
      ? `<figure><img src="${imgUrl(k.img.src)}" alt="${esc(k.img.alt)}"><figcaption>${esc(k.img.alt)}</figcaption></figure>`
      : `<div class="emoji">${esc(k.emoji)}</div>`}
    <h2>${k.img ? esc(k.emoji) + ' ' : ''}${esc(k.title)}</h2>
    <p>${esc(k.text)}</p>
    <footer>№${k.no}</footer>
  </article>`;

const pages = [];
for (let i = 0; i < cards.length; i += 4) pages.push(`<section class="sheet">${cards.slice(i, i + 4).map(card).join('')}</section>`);

const cover = `
<section class="page cover">
  <div class="big">📚</div>
  <h1>${esc(grade6.title)}</h1>
  <p class="sub">Хичээлийн картууд · ${cards.length} карт</p>
  ${grade6.chapters.map((ch, ci) => `
    <h3 style="border-color:${ch.color}">${esc(ch.title)}</h3>
    <ul>${ch.topics.map((t) => `<li>${esc(t.emoji)} <b>${esc(t.title)}</b> — ${t.cards.length} карт<br><span>${esc(t.summary || '')}</span></li>`).join('')}</ul>`).join('')}
  <p class="tip">Хэвлэх зөвлөгөө: A4 цаасанд «Бодит хэмжээ (100%)» сонгоод хэвлэнэ. Тасархай зураасаар хайчилбал A6 хэмжээтэй 4 карт гарна.</p>
</section>`;

const creditPage = credits.length ? `
<section class="page credits">
  <h2>Зургийн эх сурвалж</h2>
  <p>Зургуудыг Wikimedia Commons-оос авсан бөгөөд тус бүр нь чөлөөт лицензтэй (CC) эсвэл нийтийн өмч. Зарим зургийг жижигрүүлж, тайрсан.</p>
  <ol>${credits.map((c) => `<li value="${c.no}"><b>${esc(c.title)}</b> — ${esc(c.alt)}. ${esc(c.credit)}.<br><span>${esc(decodeURI(c.href))}</span></li>`).join('')}</ol>
</section>` : '';

const html = `<!DOCTYPE html>
<html lang="mn"><head><meta charset="utf-8"><title>${esc(grade6.title)} — хичээлийн картууд</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Segoe UI', 'Noto Sans', Arial, sans-serif; color: #1f2633; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page, .sheet { width: 210mm; height: 297mm; page-break-after: always; break-after: page; overflow: hidden; }
  .page { padding: 18mm 20mm; }
  .cover .big { font-size: 46pt; }
  .cover h1 { font-size: 30pt; margin: 4mm 0 1mm; }
  .cover .sub { font-size: 13pt; color: #5f6b80; margin: 0 0 8mm; }
  .cover h3 { font-size: 13pt; margin: 6mm 0 2mm; padding-left: 3mm; border-left: 5px solid; }
  .cover ul { margin: 0; padding-left: 8mm; }
  .cover li { margin: 2mm 0; font-size: 11pt; }
  .cover li span { color: #5f6b80; font-size: 9.5pt; }
  .cover .tip { margin-top: 10mm; padding: 4mm; background: #f3f5f9; border-radius: 3mm; font-size: 9.5pt; color: #5f6b80; }
  .sheet { display: grid; grid-template-columns: 105mm 105mm; grid-template-rows: 148.5mm 148.5mm; }
  .card { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 2mm;
    padding: 0 7mm 6mm; border: 0.3mm dashed #b8c0cc; border-top: 0; border-left: 0; }
  .card:nth-child(2n) { border-right: 0; }
  .card:nth-child(n+3) { border-bottom: 0; }
  .card header { align-self: stretch; display: flex; justify-content: space-between; gap: 3mm; margin: 0 -7mm 1mm; padding: 2.2mm 5mm;
    background: var(--c); color: #fff; font-size: 7.5pt; font-weight: 600; text-align: left; }
  .card figure { margin: 1mm 0 0; display: flex; flex-direction: column; align-items: center; gap: 1mm; }
  .card img { display: block; height: 60mm; max-width: 90mm; object-fit: contain; border-radius: 2mm; }
  .card figcaption { font-size: 6.5pt; color: #6b7588; }
  .card .emoji { font-size: 56pt; line-height: 1; margin: 14mm 0 6mm; }
  .card h2 { font-size: 15pt; margin: 1mm 0 0; color: var(--c); }
  .card p { font-size: 11.5pt; line-height: 1.45; margin: 0; }
  .card footer { position: absolute; bottom: 3mm; right: 5mm; font-size: 6.5pt; color: #9aa3b2; }
  .credits h2 { font-size: 16pt; margin: 0 0 3mm; }
  .credits > p { font-size: 9.5pt; color: #5f6b80; }
  .credits ol { padding-left: 9mm; font-size: 9pt; }
  .credits li { margin: 2mm 0; }
  .credits li span { color: #5f6b80; font-size: 7.5pt; word-break: break-all; }
</style></head>
<body>${cover}${pages.join('')}${creditPage}</body></html>`;

function findChrome() {
  const c = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  const hit = c.find((p) => existsSync(p));
  if (!hit) throw new Error('Chrome/Edge олдсонгүй. CHROME_PATH орчны хувьсагчаар замыг нь зааж өгнө үү.');
  return hit;
}

const dir = mkdtempSync(join(tmpdir(), 'tuuh-cards-'));
const htmlPath = join(dir, 'cards.html');
writeFileSync(htmlPath, html, 'utf8');
try {
  execFileSync(findChrome(), [
    '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files',
    `--user-data-dir=${join(dir, 'profile')}`, `--print-to-pdf=${out}`, pathToFileURL(htmlPath).href,
  ], { stdio: 'pipe' });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
if (!existsSync(out)) throw new Error('PDF үүссэнгүй');
console.log(`✓ ${cards.length} карт, ${pages.length + 1 + (credits.length ? 1 : 0)} хуудас → ${out}`);
