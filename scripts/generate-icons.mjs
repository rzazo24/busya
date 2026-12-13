// Genera favicon.svg y los PNG de icons/ a partir de un mismo dibujo (autobús de frente).
// No es un paso de build: solo hace falta volver a ejecutarlo si cambia el dibujo.
// Uso: node scripts/generate-icons.mjs
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const G = '#3ef27a', D = '#0a0f0a';
const bus = `
  <path d="M146 208h-14a6 6 0 0 0-6 6v40M366 208h14a6 6 0 0 1 6 6v40" fill="none" stroke="${G}" stroke-width="12" stroke-linecap="round"/>
  <rect x="168" y="360" width="48" height="52" rx="12" fill="${G}"/>
  <rect x="296" y="360" width="48" height="52" rx="12" fill="${G}"/>
  <rect x="146" y="104" width="220" height="276" rx="40" fill="${G}"/>
  <rect x="178" y="128" width="156" height="26" rx="8" fill="${D}"/>
  <rect x="168" y="172" width="176" height="114" rx="16" fill="${D}"/>
  <circle cx="190" cy="330" r="15" fill="${D}"/>
  <circle cx="322" cy="330" r="15" fill="${D}"/>
  <rect x="226" y="323" width="60" height="14" rx="7" fill="${D}"/>`;
// rounded: esquinas propias (favicon, iconos "any"); full: lienzo entero (iOS y Android recortan); scale: margen para la zona segura de maskable.
const svg = ({ rounded = true, scale = 1 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="${D}"/>
  <g transform="translate(256 258) scale(${scale}) translate(-256 -258)">${bus}
  </g>
</svg>
`;
const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
writeFileSync(`${repo}/favicon.svg`, svg());
const browser = await chromium.launch();
const page = await browser.newPage();
async function png(file, size, opts) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(opts)}`);
  await page.screenshot({ path: `${repo}/icons/${file}`, omitBackground: true });
}
await png('icon-192.png', 192, {});
await png('icon-512.png', 512, {});
await png('icon-512-maskable.png', 512, { rounded: false, scale: 0.82 });
await png('apple-touch-icon.png', 180, { rounded: false, scale: 0.9 });
await browser.close();
