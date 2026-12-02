import fs from 'node:fs';
import path from 'node:path';
import { Palette } from '../../src/constants/palette.ts';
import { generateImageAsync } from '@expo/image-utils';

// Exportação web para PHP. O worker opcional de notificações não cria cache offline.
export async function preparePwa(publicDir) {
  const iconsDir=path.join(publicDir,'assets/pwa');
  fs.mkdirSync(iconsDir,{recursive:true});
  for(const size of [180,192,512]){
    const {source}=await generateImageAsync({projectRoot:process.cwd(),cacheType:'tapago-pwa'}, {
      src:'assets/branding/logo-dark.png',width:size,height:size,resizeMode:'contain',backgroundColor:Palette.dark.canvas,removeTransparency:true,
    });
    fs.writeFileSync(path.join(iconsDir,`icon-${size}.png`),source);
    fs.writeFileSync(path.join(iconsDir,`icon-${size}-warm-v2.png`),source);
  }
  const { default: Jimp } = await import('jimp-compact');
  const mark = await Jimp.read('assets/branding/logo-dark.png');
  const safe = new Jimp(512,512,Palette.dark.canvas);
  safe.composite(mark.resize(320,320),96,96);
  await safe.writeAsync(path.join(iconsDir,'icon-maskable-512-warm-v2.png'));
  const manifest={id:'/',name:'Tá Pago',short_name:'Tá Pago',lang:'pt-BR',start_url:'/',scope:'/',display:'standalone',orientation:'portrait-primary',background_color:Palette.dark.canvas,theme_color:Palette.dark.canvas,icons:[...[192,512].map(size=>({src:`/assets/pwa/icon-${size}-warm-v2.png`,sizes:`${size}x${size}`,type:'image/png',purpose:'any'})),{src:'/assets/pwa/icon-maskable-512-warm-v2.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]};
  fs.writeFileSync(path.join(publicDir,'manifest.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
  const file=path.join(publicDir,'index.html');
  const html=fs.readFileSync(file,'utf8');
  if(!html.includes('</head>') || html.includes('rel="manifest"'))throw new Error('HTML Expo incompatível com geração PWA');
  const meta=[
    '<link rel="manifest" href="/manifest.webmanifest" />',
    `<meta name="theme-color" content="${Palette.dark.canvas}" />`,
    '<meta name="mobile-web-app-capable" content="yes" />',
    '<meta name="apple-mobile-web-app-capable" content="yes" />',
    '<meta name="apple-mobile-web-app-title" content="Tá Pago" />',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
    '<link rel="apple-touch-icon" sizes="180x180" href="/assets/pwa/icon-180-warm-v2.png" />',
  ].join('\n');
  fs.writeFileSync(file,html.replace(/<html\b[^>]*>/,'<html lang="pt-BR">').replace('</head>',meta+'\n</head>'));
}
