import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" rx="112" fill="#173b3d"/><path d="M92 302V208q0-24 24-24h195q18 0 29 16l77 98v58H92z" fill="#c5edb6"/><path d="M115 210h62v67h-62zm78 0h62v67h-62zm80 0h38l48 67h-86z" fill="#527977"/><circle cx="164" cy="354" r="37" fill="#173b3d"/><circle cx="164" cy="354" r="15" fill="#a8c9b2"/><circle cx="344" cy="354" r="37" fill="#173b3d"/><circle cx="344" cy="354" r="15" fill="#a8c9b2"/><path d="m126 153 65-48 52 33 53-61 83 76" fill="none" stroke="#81b5a6" stroke-width="8" stroke-linejoin="round"/></svg>`;
for (const n of [192,512]) await sharp(Buffer.from(svg)).resize(n,n).png().toFile(`public/icon-${n}.png`);
await sharp(Buffer.from(svg)).resize(180,180).png().toFile('public/apple-touch-icon.png');

writeFileSync('public/favicon.svg',svg);

