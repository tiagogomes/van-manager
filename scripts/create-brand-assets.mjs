import fs from 'node:fs';import sharp from 'sharp';
// Keep the club's supplied wordmark intact. The icon uses its existing ladybird detail.
const mark=await sharp('public/aboua-logo-short.png').extract({left:552,top:19,width:287,height:287}).png().toBuffer();
for(const n of [192,512]) await sharp(mark).resize(Math.round(n*.72),Math.round(n*.72)).extend({top:Math.round(n*.14),bottom:n-Math.round(n*.72)-Math.round(n*.14),left:Math.round(n*.14),right:n-Math.round(n*.72)-Math.round(n*.14),background:'#ffffff'}).png().toFile(`public/icon-${n}.png`);
await sharp('public/icon-512.png').resize(180,180).png().toFile('public/apple-touch-icon.png');
fs.writeFileSync('public/favicon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="white"/><image href="/icon-512.png" width="512" height="512"/></svg>');
const manifest=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));Object.assign(manifest,{name:'Carrinha · Aboua Aboua Parapente',short_name:'Carrinha Aboua',lang:'pt-PT',description:'Reservas, subidas e viagens da carrinha do clube.',background_color:'#f7f7f8',theme_color:'#262626'});fs.writeFileSync('public/manifest.webmanifest',JSON.stringify(manifest,null,2)+'\n');
