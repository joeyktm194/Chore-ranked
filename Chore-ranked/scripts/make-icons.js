// Maakt de PNG-iconen (voor iPhone, Android en meldingen) uit public/icon.svg.
import sharp from 'sharp';
import fs from 'node:fs';

const svg = fs.readFileSync('public/icon.svg');
const square = Buffer.from(svg.toString().replace('rx="112"', 'rx="0"'));
const badge = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 120 120"><polygon points="60,6 106,24 106,64 60,112 14,64 14,24" fill="#fff"/></svg>'
);

await sharp(square).resize(180, 180).png().toFile('public/icon-180.png');
await sharp(svg).resize(192, 192).png().toFile('public/icon-192.png');
await sharp(svg).resize(512, 512).png().toFile('public/icon-512.png');
await sharp(badge).png().toFile('public/badge-96.png');
console.log('Iconen gemaakt.');
