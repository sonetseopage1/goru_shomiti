// হিন্দ শিলিগুড়ি ফন্টকে base64 করে www/css/fonts.css বানায় (অফলাইন + file:// দুটোতেই চলে)
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';

const dir = 'node_modules/@fontsource/hind-siliguri';
const ranges = {
  bengali: 'U+0951-0952, U+0964-0965, U+0980-09FE, U+1CD0-1CF9, U+200C-200D, U+20B9, U+25CC, U+A8F1',
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
};
let css = '/* auto-generated: npm run fonts */\n';
for (const weight of [400, 500, 600, 700]) {
  for (const [subset, range] of Object.entries(ranges)) {
    const b64 = readFileSync(`${dir}/files/hind-siliguri-${subset}-${weight}-normal.woff2`).toString('base64');
    css += `@font-face{font-family:'ShomitiFont';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${range};}\n`;
  }
}
mkdirSync('www/css', { recursive: true });
writeFileSync('www/css/fonts.css', css);
copyFileSync(`${dir}/LICENSE`, 'www/css/fonts-LICENSE.txt');
console.log('www/css/fonts.css', (css.length / 1024).toFixed(0), 'KB');
