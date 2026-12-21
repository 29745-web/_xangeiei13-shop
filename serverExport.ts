import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import type { Order, ShirtProduct, StoreSettings } from './src/types.ts';

interface StoreExportPayload {
  products: ShirtProduct[];
  orders: Order[];
  settings: StoreSettings;
}

// Standard CRC-32 table for PKZIP
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(entries: { name: string; data: Buffer }[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf-8');
    const raw = entry.data;
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, endRecord]);
}

const ALLOWED_ROOT_FILES = [
  'index.html',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'metadata.json',
  '.env.example',
  '.gitignore',
  'eslint.config.mjs',
  'firestore.rules',
  'firebase-blueprint.json',
  'firebase-applet-config.json',
  'server.ts',
  'serverExport.ts',
];

const ALLOWED_DIRS = ['src', 'public'];

function readAllowedProjectFiles(
  rootDir: string,
  store: StoreExportPayload,
  prefix: string
): { name: string; data: Buffer }[] {
  const entries: { name: string; data: Buffer }[] = [];

  for (const file of ALLOWED_ROOT_FILES) {
    const abs = path.resolve(rootDir, file);
    if (abs.startsWith(rootDir + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      entries.push({
        name: `${prefix}/${file}`,
        data: fs.readFileSync(abs),
      });
    }
  }

  const walkDir = (dirAbs: string, relBase: string) => {
    if (!fs.existsSync(dirAbs)) return;
    const items = fs.readdirSync(dirAbs, { withFileTypes: true });
    for (const item of items) {
      if (item.name.startsWith('.') || item.name === 'node_modules' || item.name === 'dist') {
        continue;
      }
      const nextAbs = path.resolve(dirAbs, item.name);
      if (!nextAbs.startsWith(rootDir + path.sep)) continue;
      const nextRel = `${relBase}/${item.name}`;
      if (item.isDirectory()) {
        walkDir(nextAbs, nextRel);
      } else if (item.isFile()) {
        entries.push({
          name: `${prefix}/${nextRel}`,
          data: fs.readFileSync(nextAbs),
        });
      }
    }
  };

  for (const dir of ALLOWED_DIRS) {
    walkDir(path.resolve(rootDir, dir), dir);
  }

  entries.push({
    name: `${prefix}/data/store.json`,
    data: Buffer.from(JSON.stringify(store, null, 2), 'utf-8'),
  });

  return entries;
}

export function collectProjectZip(rootDir: string, store: StoreExportPayload): Buffer {
  const prefix = 'crownline-web-project';
  const entries = readAllowedProjectFiles(rootDir, store, prefix);

  const standaloneHtml = buildStandaloneHtml(store, rootDir);
  entries.push({
    name: `${prefix}/OPEN-ME-WEBSITE.html`,
    data: Buffer.from(standaloneHtml, 'utf-8'),
  });

  const readme = `# CROWNLINE — Wear Your Style (Full-Stack Web Project)

จัดทำโดย: นายจิรเดช ชารีงาม เลขที่ 24 ชั้น ม.5/12

## วิธีเปิดใช้งาน
1. **เปิดดูเว็บไซต์ทันที:** ดับเบิลคลิกที่ไฟล์ \`OPEN-ME-WEBSITE.html\`
2. **รันระบบ Full-Stack (React + Express + Firebase):**
   \`\`\`bash
   npm install
   npm run dev
   \`\`\`
   จากนั้นเปิดเบราว์เซอร์ที่ \`http://localhost:3000\`
`;
  entries.push({
    name: `${prefix}/README.md`,
    data: Buffer.from(readme, 'utf-8'),
  });

  return buildZipBuffer(entries);
}

export function collectGithubRepoZip(rootDir: string, store: StoreExportPayload): Buffer {
  const entries: { name: string; data: Buffer }[] = [];

  // Lightweight root-level index.html (~34 KB) ready immediately for GitHub Pages.
  // References ./CROWNLINE-Poster.png and automatically falls back to inline SVG if missing.
  const githubHtml = buildStandaloneHtml(store, rootDir, 'relative');
  const htmlBuf = Buffer.from(githubHtml, 'utf-8');
  entries.push({ name: 'index.html', data: htmlBuf });
  entries.push({ name: '404.html', data: htmlBuf });

  // Prevent GitHub Pages from running Jekyll processing
  entries.push({ name: '.nojekyll', data: Buffer.from('', 'utf-8') });

  const primaryPoster = path.resolve(rootDir, 'public/assets/aistudio/image_140aeed0.png');
  const fallbackPoster = path.resolve(rootDir, 'public/assets/aistudio/image_877cbf39.png');
  const posterAbs = fs.existsSync(primaryPoster) ? primaryPoster : fallbackPoster;
  if (posterAbs.startsWith(rootDir + path.sep) && fs.existsSync(posterAbs)) {
    entries.push({ name: 'CROWNLINE-Poster.png', data: fs.readFileSync(posterAbs) });
  }

  const githubReadme = `# CROWNLINE — Wear Your Style (GitHub Pages Ready)

ชุดไฟล์นี้มีเฉพาะ **5 ไฟล์ที่จำเป็นสำหรับ GitHub Pages** เท่านั้น ไม่มีโฟลเดอร์ซ้อนเพื่อป้องกันการอัปโหลดผิดไฟล์

จัดทำโดย: **นายจิรเดช ชารีงาม เลขที่ 24 ชั้น ม.5/12**

## ไฟล์ทั้งหมดในชุดนี้
- \`index.html\` — หน้าเว็บไซต์หลัก (ขนาดเบา โหลดไว)
- \`404.html\` — หน้าสำรองเพื่อให้เปิดลิงก์ย่อยได้ทุกหน้า
- \`CROWNLINE-Poster.png\` — รูปโปสเตอร์หลัก (วางคู่กับ \`index.html\`)
- \`.nojekyll\` — ปิด Jekyll เพื่อให้ GitHub Pages แสดงหน้าเว็บได้ทันที
- \`README.md\` — คู่มือการอัปโหลดไฟล์นี้

## วิธีอัปโหลดขึ้น GitHub Pages ให้เปิดเว็บได้แน่นอน
1. **แตกไฟล์ ZIP นี้ก่อน** (ห้ามอัปโหลดไฟล์ \`.zip\` ขึ้น GitHub ตรง ๆ)
2. เปิด Repository บน GitHub → กด **Add file → Upload files**
3. **ลากไฟล์ทั้ง 5 ไฟล์ข้างใน** มาวางที่หน้าแรกของ Repo โดยต้องเห็น \`index.html\` อยู่ชั้นนอกสุด (ไม่อยู่ในโฟลเดอร์ย่อย) → กด **Commit changes**
4. ไปที่ **Settings → Pages**
5. หัวข้อ **Build and deployment** เลือก Source = **Deploy from a branch**, Branch = **\`main\`**, Folder = **\`/ (root)\`** แล้วกด **Save**
6. รอประมาณ 1–2 นาที แล้วรีเฟรชหน้า Settings → Pages จะได้ลิงก์ \`https://<ชื่อผู้ใช้>.github.io/<ชื่อรีโป>/\` เปิดใช้งานได้ทันที

> หมายเหตุ: หากต้องการซอร์สโค้ด React + Express + Firebase ฉบับเต็ม ให้ดาวน์โหลดไฟล์ \`CROWNLINE-Fullstack-Project.zip\` แยกต่างหาก
`;
  entries.push({ name: 'README.md', data: Buffer.from(githubReadme, 'utf-8') });

  return buildZipBuffer(entries);
}

export function getExportableSourceFiles(
  rootDir: string,
  store: StoreExportPayload
): { path: string; label: string; content: string }[] {
  const candidates = [
    { path: 'src/App.tsx', label: 'หน้าร้านหลัก (src/App.tsx)' },
    { path: 'src/components/ShirtPreview.tsx', label: 'แบบเสื้อ SVG 8 สไตล์ (ShirtPreview.tsx)' },
    { path: 'src/components/ProductCard.tsx', label: 'การ์ดสินค้า (ProductCard.tsx)' },
    { path: 'src/components/OrderTracker.tsx', label: 'ระบบตามคำสั่งซื้อ (OrderTracker.tsx)' },
    { path: 'src/components/AdminDashboard.tsx', label: 'ระบบหลังบ้าน (AdminDashboard.tsx)' },
    { path: 'src/components/CartDrawer.tsx', label: 'ตะกร้าและสั่งซื้อ (CartDrawer.tsx)' },
    { path: 'server.ts', label: 'เซิร์ฟเวอร์ Backend (server.ts)' },
    { path: 'package.json', label: 'แพ็กเกจโปรเจกต์ (package.json)' },
  ];

  const results: { path: string; label: string; content: string }[] = [
    {
      path: 'index.html (GitHub Pages)',
      label: 'index.html สำหรับวางบน GitHub (ขนาดเบา โหลดไว ใช้คู่กับ CROWNLINE-Poster.png)',
      content: buildStandaloneHtml(store, rootDir, 'relative'),
    },
    {
      path: 'index.html (Offline Single File)',
      label: 'index.html ไฟล์เดียวจบ (รวมรูปโปสเตอร์ในตัว สำหรับเปิดออฟไลน์)',
      content: buildStandaloneHtml(store, rootDir, 'embedded'),
    },
  ];

  for (const item of candidates) {
    const abs = path.resolve(rootDir, item.path);
    if (abs.startsWith(rootDir + path.sep) && fs.existsSync(abs)) {
      results.push({
        path: item.path,
        label: item.label,
        content: fs.readFileSync(abs, 'utf-8'),
      });
    }
  }

  return results;
}

function escapeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type PosterMode = 'embedded' | 'relative' | 'svg';

export function buildStandaloneHtml(
  store: StoreExportPayload,
  rootDir: string,
  embedPoster: boolean | PosterMode = 'embedded'
): string {
  const mode: PosterMode =
    typeof embedPoster === 'string'
      ? embedPoster
      : embedPoster
        ? 'embedded'
        : 'svg';

  const primaryPoster = path.resolve(rootDir, 'public/assets/aistudio/image_140aeed0.png');
  const fallbackPoster = path.resolve(rootDir, 'public/assets/aistudio/image_877cbf39.png');
  const posterAbs = fs.existsSync(primaryPoster) ? primaryPoster : fallbackPoster;
  let posterDataUri = '';
  if (mode === 'embedded' && posterAbs.startsWith(rootDir + path.sep) && fs.existsSync(posterAbs)) {
    const b64 = fs.readFileSync(posterAbs).toString('base64');
    posterDataUri = `data:image/png;base64,${b64}`;
  }

  const initialSeed = escapeJsonForScript({
    products: store.products.filter((p) => p.active),
    orders: store.orders,
    settings: store.settings,
  });

  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CROWNLINE — Wear Your Style | ร้านค้าออนไลน์และระบบหลังบ้าน (ฉบับส่งงาน)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Noto+Sans+Thai:wght@400;500;600;700&family=Outfit:wght@600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root { --bg:#F7F7F5; --dark:#111215; --orange:#EA580C; --border:#E5E5E0; --muted:#6B7280; }
    * { box-sizing: border-box; }
    body { margin:0; font-family:'Noto Sans Thai','Outfit',system-ui,sans-serif; background:var(--bg); color:var(--dark); line-height:1.5; -webkit-font-smoothing:antialiased; }
    h1,h2,h3,.display { font-family:'Outfit','Noto Sans Thai',sans-serif; letter-spacing:-.02em; }
    .mono { font-family:'JetBrains Mono',monospace; font-variant-numeric:tabular-nums; }
    .container { max-width:1200px; margin:0 auto; padding:0 20px; }
    .top-strip { background:#18191D; color:#E4E4E7; font-size:12px; padding:7px 16px; text-align:center; border-bottom:1px solid #27272A; }
    header { position:sticky; top:0; z-index:30; background:rgba(250,250,250,.94); backdrop-filter:blur(10px); border-bottom:1px solid var(--border); }
    .nav-bar { display:flex; align-items:center; justify-content:space-between; gap:20px; height:64px; }
    .brand { font-size:20px; font-weight:800; letter-spacing:-.03em; cursor:pointer; background:none; border:none; display:inline-flex; align-items:center; gap:8px; color:var(--dark); }
    .brand span { color:var(--orange); }
    .nav-links { display:flex; gap:20px; align-items:center; }
    .nav-links button { background:none; border:none; font:inherit; font-size:14px; font-weight:500; color:#52525B; cursor:pointer; white-space:nowrap; transition:.15s; }
    .nav-links button:hover,.nav-links button.active { color:var(--dark); font-weight:600; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:10px 18px; border-radius:9px; border:1px solid transparent; font:inherit; font-size:14px; font-weight:600; cursor:pointer; transition:.15s; white-space:nowrap; text-decoration:none; }
    .btn-dark { background:var(--dark); color:#fff; }
    .btn-dark:hover { background:var(--orange); }
    .btn-orange { background:var(--orange); color:#fff; box-shadow:0 6px 20px rgba(234,88,12,.25); }
    .btn-orange:hover { background:#C2410C; }
    .btn-outline { background:#fff; color:var(--dark); border-color:#D4D4D8; }
    .btn-outline:hover { border-color:var(--dark); }
    .btn-glass { background:rgba(255,255,255,.07); color:#F4F4F5; border-color:rgba(255,255,255,.16); }
    .btn-glass:hover { background:rgba(255,255,255,.14); }
    .hero { background:radial-gradient(ellipse at 76% 18%, rgba(249,115,22,.19), transparent 52%), radial-gradient(circle at 12% 85%, rgba(234,88,12,.11), transparent 45%), #111215; color:#fff; padding:54px 0; border-bottom:1px solid #27272A; }
    .hero-grid { display:grid; grid-template-columns:1fr 1.25fr; gap:36px; align-items:center; }
    .poster-frame { background:#0B0C0E; border:1px solid rgba(255,255,255,.1); border-radius:18px; overflow:hidden; box-shadow:0 24px 60px rgba(0,0,0,.48); }
    .poster-frame img { width:100%; display:block; max-height:470px; object-fit:cover; }
    .pillars-bar { background:#fff; border-bottom:1px solid var(--border); padding:20px 0; }
    .pillars-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }
    .pillar-item { padding:12px 16px; border:1px solid var(--border); border-radius:12px; background:#FAFAF9; display:flex; gap:12px; align-items:flex-start; }
    .pillar-icon { width:34px; height:34px; border-radius:8px; background:#FFF7ED; color:var(--orange); display:flex; align-items:center; justify-content:center; flex-shrink:0; font-weight:700; font-size:15px; }
    .section { padding:56px 0; }
    .tabs { display:inline-flex; gap:4px; background:#E5E5E0; padding:4px; border-radius:10px; flex-wrap:wrap; margin-bottom:24px; }
    .tabs button { border:none; background:transparent; padding:8px 14px; border-radius:8px; font:inherit; font-size:13px; font-weight:600; color:#52525B; cursor:pointer; }
    .tabs button.active { background:#fff; color:var(--dark); box-shadow:0 1px 2px rgba(0,0,0,.06); }
    .grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:24px; }
    .grid-4 { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; }
    .card { background:#fff; border:1px solid var(--border); border-radius:16px; overflow:hidden; display:flex; flex-direction:column; transition:border-color .2s, box-shadow .2s, transform .2s; }
    .card:hover { border-color:#D4D4D8; box-shadow:0 14px 32px rgba(17,18,21,.07); transform:translateY(-2px); }
    .card-media { background:radial-gradient(circle at 50% 42%, #FFFFFF 0%, #EFEFE9 100%); aspect-ratio:4/3; padding:18px; display:flex; align-items:center; justify-content:center; position:relative; border-bottom:1px solid #EFEFEF; }
    .card-media svg { filter:drop-shadow(0 12px 18px rgba(17,18,21,.13)); transition:transform .25s ease; }
    .card:hover .card-media svg { transform:scale(1.04); }
    .card-tag { position:absolute; left:12px; top:12px; background:var(--dark); color:#fff; font-size:11px; font-weight:600; padding:3px 9px; border-radius:6px; }
    .card-body { padding:18px; display:flex; flex-direction:column; gap:10px; flex:1; justify-content:space-between; }
    .swatches { display:flex; gap:7px; align-items:center; }
    .swatch { width:19px; height:19px; border-radius:999px; border:1px solid #A1A1AA; cursor:pointer; }
    .swatch.active { outline:2px solid var(--orange); outline-offset:2px; }
    .flip-btn { position:absolute; right:10px; bottom:10px; background:rgba(255,255,255,.92); border:1px solid var(--border); border-radius:7px; padding:5px 10px; font-size:11px; font-weight:600; cursor:pointer; color:var(--dark); }
    .flip-btn:hover { border-color:var(--dark); }
    .panel { background:#fff; border:1px solid var(--border); border-radius:16px; padding:24px; }
    .studio-grid { display:grid; grid-template-columns:1.15fr 1fr; gap:24px; align-items:start; }
    .studio-stage { background:radial-gradient(circle at 50% 30%, rgba(249,115,22,.12), transparent 60%), #141518; border:1px solid #27272A; border-radius:16px; padding:24px; display:grid; grid-template-columns:1fr 1fr; gap:16px; color:#fff; }
    .input { width:100%; padding:10px 12px; border:1px solid #D4D4D8; border-radius:9px; font:inherit; font-size:14px; background:#fff; }
    .input:focus { outline:2px solid rgba(234,88,12,.25); border-color:var(--orange); }
    .step-track { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-top:16px; }
    .step-box { padding:10px 8px; border-radius:10px; border:1px solid var(--border); text-align:center; font-size:12px; font-weight:600; color:#71717A; background:#FAFAFA; }
    .step-box.done { background:#FFF7ED; border-color:#FDBA74; color:#C2410C; }
    .step-box.current { background:var(--orange); border-color:var(--orange); color:#fff; }
    .kpi-card { background:#fff; border:1px solid var(--border); border-radius:14px; padding:18px; border-top-width:3px; }
    .modal-backdrop { position:fixed; inset:0; background:rgba(0,0,0,.55); z-index:50; display:none; align-items:center; justify-content:center; padding:16px; }
    .modal-backdrop.open { display:flex; }
    .modal-box { background:#fff; border-radius:16px; max-width:820px; width:100%; max-height:90vh; overflow:auto; border:1px solid var(--border); }
    .drawer-backdrop { position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:50; display:none; justify-content:flex-end; }
    .drawer-backdrop.open { display:flex; }
    .drawer { background:#fff; width:100%; max-width:420px; height:100%; display:flex; flex-direction:column; }
    .hidden { display:none !important; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th,td { padding:10px 12px; border-bottom:1px solid var(--border); text-align:left; }
    th { background:#FAFAFA; color:var(--muted); font-weight:600; font-size:12px; }
    @media (max-width:960px) {
      .hero-grid,.studio-grid { grid-template-columns:1fr; }
      .grid-3,.pillars-grid { grid-template-columns:repeat(2,1fr); }
      .grid-4 { grid-template-columns:repeat(2,1fr); }
    }
    @media (max-width:640px) {
      .grid-3,.pillars-grid,.grid-4,.step-track { grid-template-columns:1fr; }
      .nav-links { display:none; }
    }
  </style>
</head>
<body>
  <div class="top-strip">
    ${escapeHtml(store.settings.announcementText)}
  </div>
  <header>
    <div class="container nav-bar">
      <button class="brand" onclick="showPage('store')">CROWN<span>LINE</span></button>
      <nav class="nav-links">
        <button onclick="goSection('hero')">หน้าหลัก</button>
        <button onclick="goSection('catalog')">คอลเลกชัน</button>
        <button onclick="goSection('customizer')">ออกแบบสกรีน</button>
        <button onclick="goSection('tracker')">ติดตามคำสั่งซื้อ</button>
        <button onclick="showPage('admin')">ระบบหลังบ้าน</button>
      </nav>
      <div style="display:flex;gap:8px;align-items:center;">
        <button class="btn btn-outline" style="padding:8px 12px;font-size:13px;" onclick="showPage('admin')">หลังบ้าน</button>
        <button class="btn btn-dark" onclick="openCart()">ตะกร้า (<span id="cart-count" class="mono">0</span>)</button>
      </div>
    </div>
  </header>

  <main id="page-store">
    <section id="hero" class="hero">
      <div class="container hero-grid">
        <div>
          <p style="color:#FB923C;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin:0 0 10px;">CROWNLINE · WEAR YOUR STYLE</p>
          <h1 style="font-size:clamp(2.1rem,3.8vw,3.15rem);line-height:1.12;margin:0 0 14px;">มากกว่าเสื้อ คือสไตล์ที่เป็นคุณ</h1>
          <p style="color:#D4D4D8;font-size:15px;margin:0 0 22px;max-width:520px;">
            ร้านค้าออนไลน์เสื้อโปโล เสื้อรุ่น เสื้อกีฬา และสตรีทแวร์คุณภาพพรีเมียม ผ้านุ่ม ใส่สบาย พร้อมระบบออกแบบชื่อ-เลขบนเสื้อ และระบบติดตามคำสั่งซื้อครบวงจร
          </p>
          <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:24px;">
            <button class="btn btn-orange" onclick="goSection('catalog')">เลือกชมแบบเสื้อทั้งหมด</button>
            <button class="btn btn-glass" onclick="goSection('customizer')">ทดลองออกแบบเสื้อ</button>
          </div>
          <div style="padding-top:16px;border-top:1px solid rgba(255,255,255,.1);font-size:12px;color:#A1A1AA;display:flex;gap:16px;flex-wrap:wrap;">
            <span>จัดทำโดย: <strong style="color:#fff;">นายจิรเดช ชารีงาม</strong></span>
            <span>เลขที่ <strong class="mono" style="color:#FB923C;">24</strong> · ชั้น <strong style="color:#fff;">ม.5/12</strong></span>
          </div>
        </div>
        <div class="poster-frame">
          ${
            mode === 'embedded' && posterDataUri
              ? `<img src="${posterDataUri}" alt="CROWNLINE Poster" />`
              : mode === 'relative'
                ? `<img src="./CROWNLINE-Poster.png" alt="CROWNLINE Poster" onerror="this.style.display='none';var f=document.getElementById('poster-svg-fallback');if(f)f.style.display='grid';" />
                  <div id="poster-svg-fallback" style="display:none;padding:28px;grid-template-columns:1fr 1fr;gap:16px;align-items:center;background:radial-gradient(circle at top right,rgba(234,88,12,.22),transparent 55%),#0B0C0E;">
                    <div style="text-align:center;">
                      <svg viewBox="0 0 240 270" style="width:100%;max-width:210px;"><path d="M90 46 C106 54,134 54,150 46 L190 62 L218 118 L184 132 L172 98 L170 242 C170 247,166 250,161 250 L79 250 C74 250,70 247,70 242 L68 98 L56 132 L22 118 L50 62 Z" fill="#141518" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/><polygon points="15,52 94,108 82,118 10,72" fill="#F97316"/><polygon points="56,142 184,232 178,255 50,168" fill="#F97316"/><polygon points="58,128 158,202 150,209 54,140" fill="#FFFFFF" opacity=".9"/><rect x="114" y="54" width="12" height="34" rx="2" fill="#F97316"/><path d="M90 45 L114 58 L106 69 L84 52 Z" fill="#141518" stroke="#F97316" stroke-width="1.2"/><path d="M150 45 L126 58 L134 69 L156 52 Z" fill="#141518" stroke="#F97316" stroke-width="1.2"/><text x="148" y="96" text-anchor="middle" fill="#FFFFFF" font-size="6" font-weight="800">CROWNLINE</text></svg>
                      <div style="font-size:11px;color:#A1A1AA;margin-top:6px;">ด้านหน้า (Front)</div>
                    </div>
                    <div style="text-align:center;">
                      <svg viewBox="0 0 240 270" style="width:100%;max-width:210px;"><path d="M90 46 C106 54,134 54,150 46 L190 62 L218 118 L184 132 L172 98 L170 242 C170 247,166 250,161 250 L79 250 C74 250,70 247,70 242 L68 98 L56 132 L22 118 L50 62 Z" fill="#141518" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/><polygon points="15,52 94,108 82,118 10,72" fill="#F97316"/><polygon points="56,142 184,232 178,255 50,168" fill="#F97316"/><polygon points="58,128 158,202 150,209 54,140" fill="#FFFFFF" opacity=".9"/><path d="M92 46 Q120 62 148 46" fill="none" stroke="#F97316" stroke-width="4"/><text x="120" y="96" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-weight="800">CROWN<tspan fill="#F97316">LINE</tspan></text><text x="120" y="114" text-anchor="middle" fill="#FFFFFF" font-size="8.5" font-weight="700">JIRADECH</text><text x="120" y="148" text-anchor="middle" fill="#F97316" font-size="25" font-weight="800">No.24</text><text x="120" y="164" text-anchor="middle" fill="#FFFFFF" font-size="8">M.5/12</text></svg>
                      <div style="font-size:11px;color:#FB923C;margin-top:6px;">ด้านหลัง (Back Print)</div>
                    </div>
                  </div>`
                : `<div style="padding:28px;display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:center;background:radial-gradient(circle at top right,rgba(234,88,12,.22),transparent 55%),#0B0C0E;">
                  <div style="text-align:center;">
                    <svg viewBox="0 0 240 270" style="width:100%;max-width:210px;"><path d="M90 46 C106 54,134 54,150 46 L190 62 L218 118 L184 132 L172 98 L170 242 C170 247,166 250,161 250 L79 250 C74 250,70 247,70 242 L68 98 L56 132 L22 118 L50 62 Z" fill="#141518" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/><polygon points="15,52 94,108 82,118 10,72" fill="#F97316"/><polygon points="56,142 184,232 178,255 50,168" fill="#F97316"/><polygon points="58,128 158,202 150,209 54,140" fill="#FFFFFF" opacity=".9"/><rect x="114" y="54" width="12" height="34" rx="2" fill="#F97316"/><path d="M90 45 L114 58 L106 69 L84 52 Z" fill="#141518" stroke="#F97316" stroke-width="1.2"/><path d="M150 45 L126 58 L134 69 L156 52 Z" fill="#141518" stroke="#F97316" stroke-width="1.2"/><text x="148" y="96" text-anchor="middle" fill="#FFFFFF" font-size="6" font-weight="800">CROWNLINE</text></svg>
                    <div style="font-size:11px;color:#A1A1AA;margin-top:6px;">ด้านหน้า (Front)</div>
                  </div>
                  <div style="text-align:center;">
                    <svg viewBox="0 0 240 270" style="width:100%;max-width:210px;"><path d="M90 46 C106 54,134 54,150 46 L190 62 L218 118 L184 132 L172 98 L170 242 C170 247,166 250,161 250 L79 250 C74 250,70 247,70 242 L68 98 L56 132 L22 118 L50 62 Z" fill="#141518" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/><polygon points="15,52 94,108 82,118 10,72" fill="#F97316"/><polygon points="56,142 184,232 178,255 50,168" fill="#F97316"/><polygon points="58,128 158,202 150,209 54,140" fill="#FFFFFF" opacity=".9"/><path d="M92 46 Q120 62 148 46" fill="none" stroke="#F97316" stroke-width="4"/><text x="120" y="96" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-weight="800">CROWN<tspan fill="#F97316">LINE</tspan></text><text x="120" y="114" text-anchor="middle" fill="#FFFFFF" font-size="8.5" font-weight="700">JIRADECH</text><text x="120" y="148" text-anchor="middle" fill="#F97316" font-size="25" font-weight="800">No.24</text><text x="120" y="164" text-anchor="middle" fill="#FFFFFF" font-size="8">M.5/12</text></svg>
                    <div style="font-size:11px;color:#FB923C;margin-top:6px;">ด้านหลัง (Back Print)</div>
                  </div>
                </div>`
          }
        </div>
      </div>
    </section>

    <section class="pillars-bar">
      <div class="container pillars-grid">
        <div class="pillar-item">
          <div class="pillar-icon">01</div>
          <div>
            <strong style="font-size:14px;">คุณภาพพรีเมียม</strong>
            <div style="font-size:12px;color:var(--muted);">ตัดเย็บประณีต สีสกรีนคมชัดทนทาน</div>
          </div>
        </div>
        <div class="pillar-item">
          <div class="pillar-icon">02</div>
          <div>
            <strong style="font-size:14px;">เนื้อผ้านุ่ม ใส่สบาย</strong>
            <div style="font-size:12px;color:var(--muted);">ระบายอากาศดีเยี่ยม ไม่อับชื้นตลอดวัน</div>
          </div>
        </div>
        <div class="pillar-item">
          <div class="pillar-icon">03</div>
          <div>
            <strong style="font-size:14px;">ดีไซน์ทันสมัย หลายรูปแบบ</strong>
            <div style="font-size:12px;color:var(--muted);">ครบทั้งโปโล เสื้อยืดสตรีท กีฬา และฮู้ดดี้</div>
          </div>
        </div>
      </div>
    </section>

    <section id="catalog" class="section">
      <div class="container">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:20px;">
          <div>
            <p style="font-size:12px;font-weight:700;color:var(--orange);margin:0 0 4px;">COLLECTION CATALOG</p>
            <h2 style="font-size:28px;margin:0;">คอลเลกชันเสื้อ CROWNLINE</h2>
          </div>
          <input id="search-input" class="input" style="max-width:260px;" placeholder="ค้นหาชื่อรุ่น หรือเนื้อผ้า..." oninput="renderCatalog()" />
        </div>
        <div class="tabs" id="cat-tabs"></div>
        <div class="grid-3" id="product-grid"></div>
      </div>
    </section>

    <section id="customizer" class="section" style="background:#fff;border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
      <div class="container">
        <div style="margin-bottom:24px;">
          <p style="font-size:12px;font-weight:700;color:var(--orange);margin:0 0 4px;">CUSTOM STUDIO</p>
          <h2 style="font-size:28px;margin:0 0 6px;">ออกแบบเสื้อรุ่น &amp; สกรีนชื่อ-เลขของคุณเอง</h2>
          <p style="font-size:14px;color:var(--muted);margin:0;">ดูตัวอย่างเสื้อด้านหน้าและด้านหลังแบบเรียลไทม์ก่อนกดสั่งซื้อ</p>
        </div>
        <div class="studio-grid">
          <div class="studio-stage">
            <div style="text-align:center;">
              <div id="studio-front"></div>
              <div style="font-size:12px;color:#A1A1AA;margin-top:8px;">ด้านหน้า (Front)</div>
            </div>
            <div style="text-align:center;">
              <div id="studio-back"></div>
              <div style="font-size:12px;color:#FB923C;margin-top:8px;">ด้านหลัง (Back Print)</div>
            </div>
          </div>
          <div class="panel" style="background:#FAFAF9;">
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div>
                <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">เลือกรูปแบบเสื้อ</label>
                <select id="st-product" class="input" onchange="onStudioProductChange()"></select>
              </div>
              <div>
                <label style="font-size:12px;font-weight:600;display:block;margin-bottom:6px;">เลือกชุดสี (Colorway)</label>
                <div id="st-colors" class="swatches"></div>
              </div>
              <div>
                <label style="font-size:12px;font-weight:600;display:block;margin-bottom:6px;">เลือกไซส์</label>
                <div id="st-sizes" style="display:flex;gap:6px;flex-wrap:wrap;"></div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 90px 1fr;gap:8px;">
                <div>
                  <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">ชื่อสกรีน</label>
                  <input id="st-name" class="input" value="JIRADECH" maxlength="20" oninput="renderStudioPreview()" />
                </div>
                <div>
                  <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">หมายเลข</label>
                  <input id="st-num" class="input mono" value="No.24" maxlength="8" oninput="renderStudioPreview()" />
                </div>
                <div>
                  <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">ชั้น / ทีม</label>
                  <input id="st-sub" class="input" value="M.5/12" maxlength="16" oninput="renderStudioPreview()" />
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid var(--border);">
                <div>
                  <div style="font-size:12px;color:var(--muted);">ราคารวมค่าสกรีน</div>
                  <div id="st-price" class="mono" style="font-size:22px;font-weight:700;color:var(--orange);">฿450</div>
                </div>
                <button class="btn btn-orange" onclick="addStudioToCart()">สั่งทำและเพิ่มลงตะกร้า</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="tracker" class="section">
      <div class="container" style="max-width:860px;">
        <div style="text-align:center;margin-bottom:24px;">
          <p style="font-size:12px;font-weight:700;color:var(--orange);margin:0 0 4px;">ORDER TRACKING</p>
          <h2 style="font-size:28px;margin:0 0 6px;">ระบบติดตามคำสั่งซื้อ</h2>
          <p style="font-size:14px;color:var(--muted);margin:0;">กรอกรหัสออเดอร์ (เช่น CL-1001, CL-1002) หรือเบอร์โทรศัพท์ผู้สั่งซื้อ</p>
        </div>
        <form onsubmit="trackOrder(event)" style="display:flex;gap:10px;max-width:560px;margin:0 auto;">
          <input id="track-input" class="input mono" placeholder="CL-1001 หรือ 089-245-5120" />
          <button type="submit" class="btn btn-dark">ตรวจสอบ</button>
          <button type="button" class="btn btn-outline" onclick="document.getElementById('track-input').value='CL-1001';trackOrder();">ตัวอย่าง</button>
        </form>
        <div id="track-result" style="margin-top:24px;"></div>
      </div>
    </section>
  </main>

  <main id="page-admin" class="section hidden">
    <div class="container">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px;">
        <div>
          <p style="font-size:12px;font-weight:700;color:var(--orange);margin:0 0 4px;">CROWNLINE ADMIN CONSOLE</p>
          <h2 style="margin:0;font-size:26px;">ระบบหลังบ้านและการจัดการร้านค้า</h2>
          <p style="margin:4px 0 0;font-size:13px;color:var(--muted);">ดูสถิติยอดขาย เพิ่มแบบเสื้อใหม่ และอัปเดตสถานะคำสั่งซื้อพร้อมเลขพัสดุ</p>
        </div>
        <button class="btn btn-outline" onclick="showPage('store')">กลับหน้าร้านค้า</button>
      </div>

      <div class="grid-4" style="margin-bottom:24px;" id="admin-kpis"></div>

      <div class="panel" style="margin-bottom:24px;">
        <h3 style="margin:0 0 14px;font-size:16px;">เพิ่มแบบเสื้อใหม่เข้าหน้าร้าน</h3>
        <form onsubmit="adminAddProduct(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
          <input id="adm-name" class="input" required placeholder="ชื่อแบบเสื้อ" />
          <select id="adm-cat" class="input">
            <option value="เสื้อโปโล">เสื้อโปโล</option>
            <option value="เสื้อยืดสตรีท">เสื้อยืดสตรีท</option>
            <option value="เสื้อกีฬา">เสื้อกีฬา</option>
            <option value="เสื้อฮู้ดดี้">เสื้อฮู้ดดี้</option>
          </select>
          <select id="adm-sil" class="input">
            <option value="polo-slash">โปโลลายเฉียง</option>
            <option value="polo-classic">โปโลคลาสสิก</option>
            <option value="polo-stripe">โปโลแถบข้าง</option>
            <option value="polo-varsity">โปโลแขนสโลป</option>
            <option value="tshirt-oversize">เสื้อยืดโอเวอร์ไซส์</option>
            <option value="tshirt-minimal">เสื้อยืดมินิมอล</option>
            <option value="jersey-esport">เสื้อกีฬาคอวี</option>
            <option value="hoodie-club">ฮู้ดดี้คลับ</option>
          </select>
          <input id="adm-price" class="input mono" type="number" required value="390" placeholder="ราคา (บาท)" />
          <input id="adm-c1" type="color" value="#141518" class="input" style="height:42px;padding:4px;" title="สีหลัก" />
          <input id="adm-c2" type="color" value="#F97316" class="input" style="height:42px;padding:4px;" title="สีรอง" />
          <button type="submit" class="btn btn-orange">เพิ่มสินค้า</button>
        </form>
      </div>

      <div class="panel" style="margin-bottom:24px;">
        <h3 style="margin:0 0 14px;font-size:16px;">รายการคำสั่งซื้อทั้งหมด</h3>
        <div style="overflow-x:auto;">
          <table>
            <thead>
              <tr><th>รหัส</th><th>ลูกค้า</th><th>รายการ</th><th>ยอดรวม</th><th>สถานะ</th><th>เลขพัสดุ</th></tr>
            </thead>
            <tbody id="admin-orders-body"></tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 14px;font-size:16px;">คลังแบบเสื้อในระบบ</h3>
        <div style="overflow-x:auto;">
          <table>
            <thead>
              <tr><th>SKU</th><th>ชื่อรุ่น</th><th>หมวดหมู่</th><th>ราคา</th><th>ลบ</th></tr>
            </thead>
            <tbody id="admin-products-body"></tbody>
          </table>
        </div>
      </div>
    </div>
  </main>

  <footer style="background:var(--dark);color:#A1A1AA;padding:32px 0;font-size:12px;border-top:1px solid #27272A;">
    <div class="container" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <span>© 2026 CROWNLINE — Wear Your Style · จัดทำโดย นายจิรเดช ชารีงาม เลขที่ 24 ชั้น ม.5/12</span>
      <span>CROWNLINE Standalone Storefront &amp; Admin Edition</span>
    </div>
  </footer>

  <!-- Product Modal -->
  <div id="product-modal" class="modal-backdrop">
    <div class="modal-box" id="product-modal-content"></div>
  </div>

  <!-- Cart Drawer -->
  <div id="cart-drawer" class="drawer-backdrop">
    <div class="drawer" id="cart-drawer-content"></div>
  </div>

  <script>
    const INITIAL_DATA = ${initialSeed};
    const STORAGE_KEY = 'crownline_standalone_v2';
    const STATUS_LABELS = { pending:'รอดำเนินการ', producing:'กำลังผลิต / สกรีน', shipped:'จัดส่งแล้ว', completed:'สำเร็จ', cancelled:'ยกเลิก' };
    const TRACK_STEPS = [
      { key:'pending', label:'รับออเดอร์แล้ว' },
      { key:'producing', label:'กำลังผลิต / สกรีน' },
      { key:'shipped', label:'จัดส่งแล้ว' },
      { key:'completed', label:'สำเร็จ' }
    ];

    function loadState() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0 && Array.isArray(parsed.orders) && parsed.settings) {
            return parsed;
          }
        }
      } catch (e) {}
      return JSON.parse(JSON.stringify(INITIAL_DATA));
    }

    function saveState() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    }

    let state = loadState();
    let cart = [];
    let activeCategory = 'ทั้งหมด';
    let cardColorIdx = {};
    let cardSide = {};
    let studioProdId = (state.products[0] && state.products[0].id) || '';
    let studioColorIdx = 0;
    let studioSize = 'L';

    function shirtSvg(sil, c1, c2, c3, side, cName, cNum, cSub) {
      const isPolo = sil.startsWith('polo');
      const isHoodie = sil === 'hoodie-club';
      const ink = (c1.toLowerCase() === '#ffffff' || c1.toLowerCase() === '#f4f4f2' || c1.toLowerCase() === '#f2f0ec' || c1.toLowerCase() === '#f1f5f9' || c1.toLowerCase() === '#d4d4d8') ? '#111215' : '#FFFFFF';
      const body = isHoodie
        ? 'M86 58 C100 50,140 50,154 58 L196 78 L222 162 L192 174 L178 122 L176 238 C176 244,172 248,166 248 L74 248 C68 248,64 244,64 238 L62 122 L48 174 L18 162 L44 78 Z'
        : 'M90 46 C106 54,134 54,150 46 L190 62 L218 118 L184 132 L172 98 L170 242 C170 247,166 250,161 250 L79 250 C74 250,70 247,70 242 L68 98 L56 132 L22 118 L50 62 Z';
      let gfx = '';
      if (sil === 'polo-slash') {
        gfx = '<polygon points="15,52 94,108 82,118 10,72" fill="'+c2+'"/><polygon points="56,142 184,232 178,255 50,168" fill="'+c2+'"/><polygon points="58,128 158,202 150,209 54,140" fill="'+c3+'" opacity=".9"/>';
      } else if (sil === 'polo-stripe') {
        gfx = '<polygon points="64,95 85,105 83,252 62,252" fill="'+c2+'"/><polygon points="176,95 155,105 157,252 178,252" fill="'+c2+'"/>';
      } else if (sil === 'polo-varsity') {
        gfx = '<polygon points="16,120 50,60 94,46 72,110 56,136" fill="'+c2+'"/><polygon points="224,120 190,60 146,46 168,110 184,136" fill="'+c2+'"/>'+(side==='front'?'<rect x="66" y="128" width="108" height="10" fill="'+c2+'"/>':'');
      } else if (sil === 'jersey-esport') {
        gfx = '<polygon points="56,158 120,192 184,158 184,174 120,208 56,174" fill="'+c2+'"/><polygon points="56,184 120,218 184,184 184,191 120,225 56,191" fill="'+c3+'"/>';
      } else if (sil === 'hoodie-club') {
        gfx = '<polygon points="16,150 50,164 47,174 13,160" fill="'+c2+'"/><polygon points="224,150 190,164 193,174 227,160" fill="'+c2+'"/>'+(side==='front'?'<path d="M84 176 H156 L162 224 H78 Z" fill="'+c1+'" stroke="rgba(160,160,160,.35)" stroke-width="1.2"/>':'');
      } else if (sil === 'tshirt-oversize') {
        gfx = '<polygon points="16,122 54,136 51,144 13,130" fill="'+c2+'"/><polygon points="224,122 186,136 189,144 227,130" fill="'+c2+'"/>';
      } else if (sil === 'tshirt-minimal') {
        gfx = '<rect x="76" y="236" width="14" height="5" rx="1" fill="'+c2+'"/>';
      } else {
        gfx = '<polygon points="20,111 58,125 55,134 17,120" fill="'+c2+'"/><polygon points="220,111 182,125 185,134 223,120" fill="'+c2+'"/>';
      }
      const collar = isPolo && side === 'front'
        ? '<rect x="114" y="54" width="12" height="34" rx="2" fill="'+c2+'"/><path d="M90 45 L114 58 L106 69 L84 52 Z" fill="'+c1+'" stroke="'+c2+'" stroke-width="1.2"/><path d="M150 45 L126 58 L134 69 L156 52 Z" fill="'+c1+'" stroke="'+c2+'" stroke-width="1.2"/>'
        : isHoodie
          ? '<path d="M86 58 Q90 22 120 20 Q150 22 154 58 Q120 70 86 58 Z" fill="'+c1+'" stroke="rgba(160,160,160,.35)" stroke-width="1.4"/>'
          : '<path d="M92 46 Q120 62 148 46" fill="none" stroke="'+c2+'" stroke-width="4"/>';
      const brand = side === 'front'
        ? '<text x="148" y="96" text-anchor="middle" fill="'+ink+'" font-size="6" font-weight="800">CROWNLINE</text>'
        : '<text x="120" y="96" text-anchor="middle" fill="'+ink+'" font-size="10.5" font-weight="800">CROWN<tspan fill="'+c2+'">LINE</tspan></text>'
          + (cName ? '<text x="120" y="114" text-anchor="middle" fill="'+ink+'" font-size="8.5" font-weight="700">'+esc(cName.toUpperCase())+'</text>' : '')
          + (cNum ? '<text x="120" y="148" text-anchor="middle" fill="'+c2+'" font-size="25" font-weight="800">'+esc(cNum)+'</text>' : '')
          + (cSub ? '<text x="120" y="164" text-anchor="middle" fill="'+ink+'" font-size="8">'+esc(cSub)+'</text>' : '');

      return '<svg viewBox="0 0 240 270" style="width:100%;height:100%;max-height:220px;"><path d="'+body+'" fill="'+c1+'" stroke="rgba(120,120,120,.25)" stroke-width="1.5"/>'+gfx+collar+brand+'</svg>';
    }

    function esc(s) {
      return String(s || '').replace(/[&<>"']/g, function(m){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]; });
    }

    function showPage(page) {
      document.getElementById('page-store').classList.toggle('hidden', page !== 'store');
      document.getElementById('page-admin').classList.toggle('hidden', page !== 'admin');
      if (page === 'admin') renderAdmin();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function goSection(id) {
      showPage('store');
      setTimeout(function(){ var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior:'smooth' }); }, 40);
    }

    function renderCatalog() {
      const cats = ['ทั้งหมด','เสื้อโปโล','เสื้อยืดสตรีท','เสื้อกีฬา','เสื้อฮู้ดดี้'];
      document.getElementById('cat-tabs').innerHTML = cats.map(function(c) {
        return '<button class="'+(activeCategory===c?'active':'')+'" onclick="setCategory(\\''+c+'\\')">'+c+'</button>';
      }).join('');

      const q = (document.getElementById('search-input').value || '').toLowerCase();
      const list = state.products.filter(function(p) {
        return (activeCategory === 'ทั้งหมด' || p.category === activeCategory) &&
          (!q || p.name.toLowerCase().includes(q) || p.fabric.toLowerCase().includes(q));
      });

      document.getElementById('product-grid').innerHTML = list.map(function(p) {
        const idx = cardColorIdx[p.id] || 0;
        const cw = p.colorways[idx] || p.colorways[0];
        const side = cardSide[p.id] || 'front';
        return '<article class="card">'
          + '<div class="card-media">'
          + (p.tag ? '<span class="card-tag">'+esc(p.tag)+'</span>' : '')
          + shirtSvg(p.silhouette, cw.primaryColor, cw.secondaryColor, cw.accentColor, side, side==='back'&&p.allowCustomPrint?'YOUR NAME':'', side==='back'&&p.allowCustomPrint?'24':'', '')
          + '<button class="flip-btn" onclick="flipCard(\\''+p.id+'\\')">'+(side==='front'?'ดูด้านหลัง':'ดูด้านหน้า')+'</button>'
          + '</div>'
          + '<div class="card-body">'
          + '<div><div style="font-size:12px;color:var(--muted);">'+esc(p.category)+' · '+esc(p.fabric)+'</div>'
          + '<h3 style="margin:4px 0;font-size:16px;">'+esc(p.name)+'</h3></div>'
          + '<div class="swatches">'
          + p.colorways.map(function(c, i){ return '<button class="swatch '+(i===idx?'active':'')+'" style="background:linear-gradient(135deg,'+c.primaryColor+' 55%,'+c.secondaryColor+' 55%);" onclick="pickColor(\\''+p.id+'\\','+i+')"></button>'; }).join('')
          + '</div>'
          + '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid #F4F4F5;">'
          + '<div><span class="mono" style="font-size:18px;font-weight:700;">฿'+p.price.toLocaleString()+'</span>'
          + (p.compareAtPrice && p.compareAtPrice > p.price ? ' <span class="mono" style="font-size:12px;color:#A1A1AA;text-decoration:line-through;">฿'+p.compareAtPrice.toLocaleString()+'</span>' : '')
          + '</div>'
          + '<button class="btn btn-dark" style="padding:8px 14px;font-size:12px;" onclick="openProduct(\\''+p.id+'\\')">เลือกไซส์ / สั่งซื้อ</button>'
          + '</div></div></article>';
      }).join('');
    }

    function setCategory(c) { activeCategory = c; renderCatalog(); }
    function flipCard(id) { cardSide[id] = cardSide[id] === 'back' ? 'front' : 'back'; renderCatalog(); }
    function pickColor(id, i) { cardColorIdx[id] = i; renderCatalog(); }

    function initStudio() {
      const customList = state.products.filter(function(p){ return p.allowCustomPrint; });
      const list = customList.length > 0 ? customList : state.products;
      if (!list.some(function(p){ return p.id === studioProdId; }) && list[0]) {
        studioProdId = list[0].id;
      }
      const sel = document.getElementById('st-product');
      if (!sel) return;
      sel.innerHTML = list.map(function(p){
        return '<option value="'+esc(p.id)+'" '+(p.id===studioProdId?'selected':'')+'>'+esc(p.name)+' (฿'+p.price+')</option>';
      }).join('');
      renderStudioPreview();
    }

    function onStudioProductChange() {
      studioProdId = document.getElementById('st-product').value;
      studioColorIdx = 0;
      renderStudioPreview();
    }

    function renderStudioPreview() {
      const p = state.products.find(function(x){ return x.id === studioProdId; }) || state.products[0];
      if (!p) return;
      const cw = p.colorways[studioColorIdx] || p.colorways[0];
      const cn = (document.getElementById('st-name') || {}).value || '';
      const cnum = (document.getElementById('st-num') || {}).value || '';
      const csub = (document.getElementById('st-sub') || {}).value || '';
      document.getElementById('studio-front').innerHTML = shirtSvg(p.silhouette, cw.primaryColor, cw.secondaryColor, cw.accentColor, 'front', '', '', '');
      document.getElementById('studio-back').innerHTML = shirtSvg(p.silhouette, cw.primaryColor, cw.secondaryColor, cw.accentColor, 'back', cn, cnum, csub);
      document.getElementById('st-colors').innerHTML = p.colorways.map(function(c, i){
        return '<button type="button" class="swatch '+(i===studioColorIdx?'active':'')+'" style="background:linear-gradient(135deg,'+c.primaryColor+' 55%,'+c.secondaryColor+' 55%);" onclick="studioColorIdx='+i+';renderStudioPreview();"></button>';
      }).join('');
      document.getElementById('st-sizes').innerHTML = ['S','M','L','XL','2XL','3XL'].map(function(s){
        return '<button type="button" class="btn '+(studioSize===s?'btn-dark':'btn-outline')+'" style="padding:6px 12px;font-size:12px;" onclick="studioSize=\\''+s+'\\';renderStudioPreview();">'+s+'</button>';
      }).join('');
      const hasCustom = Boolean(cn || cnum || csub);
      const totalUnit = p.price + (hasCustom ? (p.customPrintFee || 0) : 0);
      document.getElementById('st-price').textContent = '฿' + totalUnit.toLocaleString();
    }

    function addStudioToCart() {
      const p = state.products.find(function(x){ return x.id === studioProdId; }) || state.products[0];
      if (!p) return;
      const cw = p.colorways[studioColorIdx] || p.colorways[0];
      const cn = (document.getElementById('st-name') || {}).value || '';
      const cnum = (document.getElementById('st-num') || {}).value || '';
      const csub = (document.getElementById('st-sub') || {}).value || '';
      const hasCustom = Boolean(cn || cnum || csub);
      const unitPrice = p.price + (hasCustom ? (p.customPrintFee || 0) : 0);
      cart.push({ productId:p.id, sku:p.sku, productName:p.name, silhouette:p.silhouette, colorwayName:cw.name, primaryColor:cw.primaryColor, secondaryColor:cw.secondaryColor, accentColor:cw.accentColor, size:studioSize, quantity:1, unitPrice, customPrint: hasCustom ? { enabled:true, name:cn, number:cnum, subtitle:csub } : undefined });
      document.getElementById('cart-count').textContent = String(cart.length);
      openCart();
    }

    let modalProd = null, modalSize = 'L', modalSide = 'front';
    function openProduct(id) {
      modalProd = state.products.find(function(p){ return p.id === id; });
      if (!modalProd) return;
      modalSize = 'L'; modalSide = 'front';
      renderModal();
      document.getElementById('product-modal').classList.add('open');
    }

    function renderModal() {
      const p = modalProd;
      const cw = p.colorways[cardColorIdx[p.id] || 0] || p.colorways[0];
      const cn = (document.getElementById('m-cname') || {}).value || '';
      const cnum = (document.getElementById('m-cnum') || {}).value || '';
      const csub = (document.getElementById('m-csub') || {}).value || '';
      document.getElementById('product-modal-content').innerHTML =
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));">'
        + '<div style="background:radial-gradient(circle at 50% 42%,#fff 0%,#EFEFE9 100%);padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;">'
        + shirtSvg(p.silhouette, cw.primaryColor, cw.secondaryColor, cw.accentColor, modalSide, cn, cnum, csub)
        + '<button class="btn btn-outline" style="font-size:12px;padding:6px 12px;" onclick="modalSide=modalSide===\\'front\\'?\\'back\\':\\'front\\';renderModal();">สลับหน้า / หลัง</button>'
        + '</div>'
        + '<div style="padding:24px;display:flex;flex-direction:column;gap:14px;">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;"><span class="mono" style="font-size:12px;color:var(--muted);">'+esc(p.sku)+'</span><button onclick="closeModal()" style="border:none;background:none;font-size:20px;cursor:pointer;">×</button></div>'
        + '<h2 style="margin:0;font-size:20px;">'+esc(p.name)+'</h2>'
        + '<p style="margin:0;font-size:13px;color:#52525B;">'+esc(p.description)+'</p>'
        + '<div class="mono" style="font-size:22px;font-weight:700;">฿'+p.price.toLocaleString()+'</div>'
        + '<div style="display:flex;gap:6px;flex-wrap:wrap;">'
        + ['S','M','L','XL','2XL','3XL'].map(function(s){ return '<button type="button" class="btn '+(modalSize===s?'btn-dark':'btn-outline')+'" style="padding:6px 12px;font-size:12px;" onclick="modalSize=\\''+s+'\\';renderModal();">'+s+'</button>'; }).join('')
        + '</div>'
        + (p.allowCustomPrint ? '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;"><input id="m-cname" class="input" placeholder="ชื่อหลังเสื้อ" value="'+esc(cn)+'" oninput="modalSide=\\'back\\';renderModal()" /><input id="m-cnum" class="input" placeholder="เลข" value="'+esc(cnum)+'" oninput="modalSide=\\'back\\';renderModal()" /><input id="m-csub" class="input" placeholder="ชั้น/ทีม" value="'+esc(csub)+'" oninput="modalSide=\\'back\\';renderModal()" /></div>' : '')
        + '<button class="btn btn-orange" onclick="addFromModal()">เพิ่มลงตะกร้า</button>'
        + '</div></div>';
    }

    function closeModal() { document.getElementById('product-modal').classList.remove('open'); }
    function addFromModal() {
      const p = modalProd;
      const cw = p.colorways[cardColorIdx[p.id] || 0] || p.colorways[0];
      const cn = (document.getElementById('m-cname') || {}).value || '';
      const cnum = (document.getElementById('m-cnum') || {}).value || '';
      const csub = (document.getElementById('m-csub') || {}).value || '';
      const hasCustom = Boolean(cn || cnum || csub);
      const unitPrice = p.price + (hasCustom ? (p.customPrintFee || 0) : 0);
      cart.push({ productId:p.id, sku:p.sku, productName:p.name, silhouette:p.silhouette, colorwayName:cw.name, primaryColor:cw.primaryColor, secondaryColor:cw.secondaryColor, accentColor:cw.accentColor, size:modalSize, quantity:1, unitPrice, customPrint: hasCustom ? { enabled:true, name:cn, number:cnum, subtitle:csub } : undefined });
      document.getElementById('cart-count').textContent = String(cart.length);
      closeModal();
      openCart();
    }

    function openCart() {
      const subtotal = cart.reduce(function(s,i){ return s + i.unitPrice * i.quantity; }, 0);
      const ship = subtotal === 0 || subtotal >= state.settings.freeShippingThreshold ? 0 : state.settings.shippingFee;
      const total = subtotal + ship;
      document.getElementById('cart-drawer-content').innerHTML =
        '<div style="padding:18px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;"><strong>ตะกร้าสินค้า ('+cart.length+')</strong><button onclick="closeCart()" style="border:none;background:none;font-size:20px;cursor:pointer;">×</button></div>'
        + '<div style="flex:1;overflow:auto;padding:18px;">'
        + (cart.length === 0 ? '<p style="text-align:center;color:var(--muted);margin-top:40px;">ยังไม่มีสินค้าในตะกร้า</p>' :
          cart.map(function(it, idx){
            return '<div style="display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #F4F4F5;"><div><strong style="font-size:13px;">'+esc(it.productName)+'</strong><div style="font-size:12px;color:var(--muted);">'+esc(it.colorwayName)+' · ไซส์ '+it.size+(it.customPrint?' · สกรีน '+esc(it.customPrint.name+' '+it.customPrint.number):'')+'</div></div><div class="mono" style="font-size:13px;font-weight:700;">฿'+it.unitPrice+' <button onclick="cart.splice('+idx+',1);openCart();" style="border:none;background:none;color:#DC2626;cursor:pointer;">ลบ</button></div></div>';
          }).join('')
          + '<form onsubmit="submitOrder(event)" style="margin-top:16px;display:flex;flex-direction:column;gap:10px;">'
          + '<input id="co-name" class="input" required placeholder="ชื่อ-นามสกุลผู้รับ" />'
          + '<input id="co-phone" class="input" required placeholder="เบอร์โทรศัพท์" />'
          + '<textarea id="co-addr" class="input" required rows="2" placeholder="ที่อยู่จัดส่ง"></textarea>'
          + '<select id="co-pay" class="input"><option value="promptpay">พร้อมเพย์ (PromptPay)</option><option value="cod">เก็บเงินปลายทาง (COD)</option></select>'
          + '<div class="mono" style="display:flex;justify-content:space-between;font-weight:700;padding-top:8px;"><span>ยอดสุทธิ</span><span>฿'+total.toLocaleString()+'</span></div>'
          + '<button type="submit" class="btn btn-orange">ยืนยันการสั่งซื้อ</button></form>')
        + '</div>';
      document.getElementById('cart-drawer').classList.add('open');
    }

    function closeCart() { document.getElementById('cart-drawer').classList.remove('open'); document.getElementById('cart-count').textContent = String(cart.length); }

    function submitOrder(e) {
      e.preventDefault();
      const subtotal = cart.reduce(function(s,i){ return s + i.unitPrice * i.quantity; }, 0);
      const shippingFee = subtotal >= state.settings.freeShippingThreshold ? 0 : state.settings.shippingFee;
      const code = 'CL-' + (1001 + state.orders.length) + Math.floor(10 + Math.random() * 89);
      const order = {
        id: 'ord-' + Date.now(),
        orderCode: code,
        customerName: document.getElementById('co-name').value,
        customerPhone: document.getElementById('co-phone').value,
        customerAddress: document.getElementById('co-addr').value,
        paymentMethod: document.getElementById('co-pay').value,
        items: cart,
        subtotal,
        shippingFee,
        total: subtotal + shippingFee,
        status: 'pending',
        trackingNumber: '',
        createdAt: new Date().toISOString()
      };
      state.orders.unshift(order);
      saveState();
      cart = [];
      closeCart();
      document.getElementById('track-input').value = code;
      trackOrder();
      goSection('tracker');
    }

    function trackOrder(e) {
      if (e) e.preventDefault();
      const q = (document.getElementById('track-input').value || '').trim().toUpperCase();
      const normPhone = q.replace(/[^0-9]/g, '');
      const matches = state.orders.filter(function(o) {
        return o.orderCode.toUpperCase() === q || (normPhone.length >= 6 && o.customerPhone.replace(/[^0-9]/g,'').includes(normPhone));
      });
      const box = document.getElementById('track-result');
      if (matches.length === 0) {
        box.innerHTML = '<div class="panel" style="text-align:center;color:#DC2626;">ไม่พบคำสั่งซื้อที่ตรงกับ "' + esc(q) + '"</div>';
        return;
      }
      box.innerHTML = matches.map(function(o) {
        const curIdx = TRACK_STEPS.findIndex(function(s){ return s.key === o.status; });
        const stepsHtml = o.status === 'cancelled'
          ? '<div style="margin-top:12px;padding:10px;border-radius:8px;background:#FEF2F2;color:#DC2626;font-size:13px;font-weight:600;">คำสั่งซื้อนี้ถูกยกเลิก</div>'
          : '<div class="step-track">' + TRACK_STEPS.map(function(st, i){
              const cls = i < curIdx ? 'step-box done' : (i === curIdx ? 'step-box current' : 'step-box');
              return '<div class="'+cls+'">'+(i+1)+'. '+st.label+'</div>';
            }).join('') + '</div>';
        return '<div class="panel" style="margin-bottom:12px;">'
          + '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;padding-bottom:12px;border-bottom:1px solid var(--border);">'
          + '<div><strong class="mono" style="font-size:18px;">'+esc(o.orderCode)+'</strong><div style="font-size:13px;color:var(--muted);">ผู้สั่งซื้อ: '+esc(o.customerName)+'</div></div>'
          + '<div style="text-align:right;"><strong style="color:var(--orange);">'+esc(STATUS_LABELS[o.status] || o.status)+'</strong>'+(o.trackingNumber?'<div class="mono" style="font-size:12px;">เลขพัสดุ: '+esc(o.trackingNumber)+'</div>':'')+'</div>'
          + '</div>'
          + stepsHtml
          + '<div style="padding-top:12px;font-size:13px;display:flex;justify-content:space-between;"><span>รายการสินค้า '+o.items.length+' ชิ้น</span><span>ยอดสุทธิ <strong class="mono">฿'+o.total.toLocaleString()+'</strong></span></div>'
          + '</div>';
      }).join('');
    }

    function renderAdmin() {
      const rev = state.orders.filter(function(o){ return o.status !== 'cancelled'; }).reduce(function(s,o){ return s + o.total; }, 0);
      const pendingCount = state.orders.filter(function(o){ return o.status === 'pending' || o.status === 'producing'; }).length;
      const totalStock = state.products.reduce(function(sum, p){
        const vals = Object.values(p.stockBySize || {});
        return sum + vals.reduce(function(a,b){ return a + Number(b||0); }, 0);
      }, 0);
      document.getElementById('admin-kpis').innerHTML =
        '<div class="kpi-card" style="border-top-color:#10B981;"><div style="font-size:12px;color:var(--muted);">ยอดขายรวม</div><div class="mono" style="font-size:24px;font-weight:700;color:#059669;">฿'+rev.toLocaleString()+'</div></div>'
        + '<div class="kpi-card" style="border-top-color:#F97316;"><div style="font-size:12px;color:var(--muted);">คำสั่งซื้อทั้งหมด</div><div class="mono" style="font-size:24px;font-weight:700;color:#EA580C;">'+state.orders.length+'</div></div>'
        + '<div class="kpi-card" style="border-top-color:#2563EB;"><div style="font-size:12px;color:var(--muted);">รอดำเนินการ / กำลังสกรีน</div><div class="mono" style="font-size:24px;font-weight:700;color:#2563EB;">'+pendingCount+'</div></div>'
        + '<div class="kpi-card" style="border-top-color:#7C3AED;"><div style="font-size:12px;color:var(--muted);">แบบเสื้อ / สต็อกรวม</div><div class="mono" style="font-size:24px;font-weight:700;color:#7C3AED;">'+state.products.length+' / '+totalStock+'</div></div>';

      document.getElementById('admin-orders-body').innerHTML = state.orders.map(function(o, idx) {
        return '<tr><td class="mono"><strong>'+esc(o.orderCode)+'</strong></td><td>'+esc(o.customerName)+'<br/><span class="mono" style="font-size:11px;color:var(--muted);">'+esc(o.customerPhone)+'</span></td><td>'+o.items.length+' รายการ</td><td class="mono">฿'+o.total.toLocaleString()+'</td><td><select class="input" style="padding:4px 8px;font-size:12px;" onchange="state.orders['+idx+'].status=this.value;saveState();renderAdmin();">'
          + Object.keys(STATUS_LABELS).map(function(k){ return '<option value="'+k+'" '+(o.status===k?'selected':'')+'>'+STATUS_LABELS[k]+'</option>'; }).join('')
          + '</select></td><td><input class="input mono" style="padding:4px 8px;font-size:12px;width:130px;" value="'+esc(o.trackingNumber||'')+'" placeholder="เลขพัสดุ" onchange="state.orders['+idx+'].trackingNumber=this.value;saveState();" /></td></tr>';
      }).join('');

      document.getElementById('admin-products-body').innerHTML = state.products.map(function(p, idx) {
        return '<tr><td class="mono">'+esc(p.sku)+'</td><td><strong>'+esc(p.name)+'</strong></td><td>'+esc(p.category)+'</td><td class="mono">฿'+p.price.toLocaleString()+'</td><td><button class="btn btn-outline" style="padding:4px 10px;font-size:11px;color:#DC2626;" onclick="state.products.splice('+idx+',1);saveState();renderCatalog();initStudio();renderAdmin();">ลบ</button></td></tr>';
      }).join('');
    }

    function adminAddProduct(e) {
      e.preventDefault();
      state.products.unshift({
        id: 'prod-' + Date.now(),
        sku: 'CL-' + Math.floor(100 + Math.random()*899),
        name: document.getElementById('adm-name').value,
        subtitle: 'แบบเสื้อเพิ่มใหม่จากหลังบ้าน',
        category: document.getElementById('adm-cat').value,
        fabric: 'Micro-Sport Dry-Fit 180gsm',
        price: Number(document.getElementById('adm-price').value) || 390,
        silhouette: document.getElementById('adm-sil').value,
        colorways: [{ id:'cw-1', name:'Custom Color', primaryColor:document.getElementById('adm-c1').value, secondaryColor:document.getElementById('adm-c2').value, accentColor:'#FFFFFF' }],
        stockBySize: { S:15, M:20, L:25, XL:20, '2XL':10, '3XL':5 },
        allowCustomPrint: true,
        customPrintFee: 60,
        featured: true,
        active: true,
        tag: 'มาใหม่',
        description: 'ออกแบบและเพิ่มเข้าหน้าร้านผ่านระบบหลังบ้าน CROWNLINE'
      });
      saveState();
      renderCatalog();
      initStudio();
      renderAdmin();
      e.target.reset();
    }

    renderCatalog();
    initStudio();
  </script>
</body>
</html>`;
}
