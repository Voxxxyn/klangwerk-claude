// Erzeugt die PNG-App-Icons aus public/icons/icon.svg (einmalig, Ergebnis wird eingecheckt).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const svg = readFileSync('public/icons/icon.svg', 'utf8');
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-maskable-512.png', 512, 0.1], ['apple-touch-icon.png', 180, 0]]) {
  await p.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  await p.setContent(`<body style="margin:0;background:#5bbac0;display:grid;place-items:center;height:${size}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `).replace(pad || name.startsWith('apple') ? 'rx="112"' : '__', 'rx="0"')}</body>`);
  await p.screenshot({ path: `public/icons/${name}` });
}
await b.close();
