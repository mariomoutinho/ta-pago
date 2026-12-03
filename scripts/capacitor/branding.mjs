import fs from 'node:fs';
import { generateImageAsync } from '@expo/image-utils';
import path from 'node:path';
import { Palette } from '../../src/constants/palette.ts';
const { default: Jimp } = await import('jimp-compact');
const res = 'native-capacitor/android/app/src/main/res';
const mark = await Jimp.read('assets/branding/logo-dark.png');
const canvas = new Jimp(1024, 1024, Palette.dark.canvas);
canvas.composite(mark.clone().resize(256, 256), 384, 384);
for (const dir of fs.readdirSync(res)) {
  if (dir.startsWith('drawable') && fs.existsSync(path.join(res, dir, 'splash.png'))) await canvas.writeAsync(path.join(res, dir, 'splash.png'));
  if (dir.startsWith('mipmap') && fs.statSync(path.join(res, dir)).isDirectory()) {
    for (const file of fs.readdirSync(path.join(res, dir))) {
      if (!/^ic_launcher(?:_round|_foreground)?\.png$/.test(file)) continue;
      const original = await Jimp.read(path.join(res, dir, file));
      const size = original.bitmap.width, side = Math.max(1, Math.round(size * 0.65)), offset = Math.floor((size - side) / 2);
      const icon = new Jimp(size, size, Palette.dark.canvas); icon.composite(mark.clone().resize(side, side), offset, offset);
      await icon.writeAsync(path.join(res, dir, file));
    }
  }
}
fs.writeFileSync(path.join(res, 'values/colors.xml'), `<resources><color name="colorPrimary">${Palette.dark.accent}</color><color name="colorPrimaryDark">${Palette.dark.canvas}</color><color name="colorAccent">${Palette.dark.accent}</color></resources>\n`);
const iconDir = 'native-capacitor/ios/App/App/Assets.xcassets/AppIcon.appiconset';
const splashDir = 'native-capacitor/ios/App/App/Assets.xcassets/Splash.imageset';
if (fs.existsSync(iconDir)) {
  const { source } = await generateImageAsync({ projectRoot: process.cwd(), cacheType: 'tapago-capacitor' }, { src: 'assets/branding/logo-dark.png', width: 1024, height: 1024, resizeMode: 'contain', backgroundColor: '#151412', removeTransparency: true });
  fs.writeFileSync(iconDir + '/AppIcon-512@2x.png', source);
  const splash = new Jimp(2732, 2732, Palette.dark.canvas);
  splash.composite(mark.clone().resize(560, 560), 1086, 1086);
  for (const name of ['splash-2732x2732.png','splash-2732x2732-1.png','splash-2732x2732-2.png']) await splash.writeAsync(splashDir + '/' + name);
}
