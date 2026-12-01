import fs from 'node:fs';
import Jimp from 'jimp-compact';
import { BrandPalette, Palette } from '../../src/constants/palette.ts';

// Somente recursos institucionais locais. Nunca processa fotos dos usuários.
fs.mkdirSync('assets/branding', { recursive: true });
for (const [theme, crop] of [['light', [48, 56, 1152]], ['dark', [120, 124, 1024]]]) {
  const image = await Jimp.read(`assets/branding/originals/logo-${theme}.png`);
  const [x, y, size] = crop;
  await image.crop(x, y, size, size).resize(1024, 1024).writeAsync(`assets/branding/logo-${theme}.png`);
}
for (const theme of ['light', 'dark']) {
  const image = await Jimp.read(`assets/images/routine-dumbbells${theme === 'light' ? '-light' : ''}.png`);
  image.scan(0, 0, image.bitmap.width, image.bitmap.height, function (x, y, index) {
    const r = this.bitmap.data[index], g = this.bitmap.data[index + 1], b = this.bitmap.data[index + 2];
    if (r > g * 1.15 && r > b * 1.15) {
      // Conserva textura e luminância; aquece apenas a iluminação vermelha incorporada.
      this.bitmap.data[index + 1] = Math.round(Math.max(g, b + (r - b) * 0.35));
      this.bitmap.data[index + 2] = Math.round(Math.min(b, g * 0.65));
    }
  });
  await image.writeAsync(`assets/branding/routine-${theme}.png`);
}
const icon = await Jimp.read('assets/branding/logo-dark.png');
await icon.clone().resize(192, 192).writeAsync('native-android/app/src/main/res/mipmap-xxxhdpi/ic_brand.png');
await icon.clone().resize(64, 64).writeAsync('assets/branding/favicon.png');
fs.writeFileSync('native-android/app/src/main/res/values/brand_colors.xml', `<resources>\n    <color name="brand_orange">${BrandPalette.orange}</color>\n    <color name="brand_canvas">${Palette.dark.canvas}</color>\n</resources>\n`);
