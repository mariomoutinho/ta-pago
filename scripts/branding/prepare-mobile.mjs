import fs from 'node:fs';
import Jimp from 'jimp-compact';
import { Palette } from '../../src/constants/palette.ts';
// Não redesenha a marca: reduz o símbolo aprovado dentro da área segura adaptativa.
const icon = await Jimp.read('assets/branding/logo-dark.png');
const safe = new Jimp(432,432,Palette.dark.canvas);
safe.composite(icon.clone().resize(260,260),86,86);
await safe.writeAsync('native-android/app/src/main/res/mipmap-xxxhdpi/ic_brand.png');
// Sinal de descanso local, distinto do push social: três pulsos, duração total de 2,7 s.
const rate=22050, samples=Math.round(rate*2.7), pcm=Buffer.alloc(samples*2);
for(let i=0;i<samples;i++){
  const time=i/rate, pulse=time%0.9, envelope=pulse<0.55?Math.min(1,pulse/0.02,(0.55-pulse)/0.04):0;
  pcm.writeInt16LE(Math.round(Math.sin(2*Math.PI*880*time)*envelope*16000),i*2);
}
const header=Buffer.alloc(44);header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
const wav=Buffer.concat([header,pcm]);
fs.writeFileSync('assets/audio/rest-alert.wav',wav);
fs.writeFileSync('native-android/app/src/main/res/raw/rest_alert.wav',wav);
