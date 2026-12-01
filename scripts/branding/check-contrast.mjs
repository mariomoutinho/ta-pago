import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Palette } from '../../src/constants/palette.ts';
const luminance = hex => {
  const rgb = hex.slice(1).match(/../g).map(n => parseInt(n, 16) / 255).map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const ratio = (a,b) => { const values=[luminance(a),luminance(b)].sort((a,b)=>a-b);return (values[1]+0.05)/(values[0]+0.05); };
const results=[];
for (const [theme,t] of Object.entries(Palette)) {
  for (const surface of ['canvas','background','backgroundElement','backgroundSelected']) {
    for (const foreground of ['text','textSecondary','textMuted','accent']) results.push({theme,foreground,surface,ratio:ratio(t[foreground],t[surface]),minimum:4.5});
    for (const foreground of ['controlBorder','focusRing']) results.push({theme,foreground,surface,ratio:ratio(t[foreground],t[surface]),minimum:3});
  }
  for (const surface of ['primaryAction','primaryHover']) results.push({theme,foreground:'onPrimary',surface,ratio:ratio(t.onPrimary,t[surface]),minimum:4.5});
  for (const [foreground,surface] of [['accent','accentSoft'],['danger','dangerSoft'],['success','successSoft'],['warning','warningSoft']]) results.push({theme,foreground,surface,ratio:ratio(t[foreground],t[surface]),minimum:4.5});
  for (const [foreground,surface] of [['accent','border'],['onPrimary','controlBorder']]) results.push({theme,foreground,surface,ratio:ratio(t[foreground],t[surface]),minimum:3});
}
fs.mkdirSync('data/warm-brand',{recursive:true});fs.writeFileSync('data/warm-brand/contrast.json',JSON.stringify(results,null,2));
for (const row of results) assert.ok(row.ratio>=row.minimum,`${row.theme}: ${row.foreground}/${row.surface}: ${row.ratio.toFixed(2)} < ${row.minimum}`);
console.log(`${results.length} combinações AA aprovadas; menor contraste de texto: ${Math.min(...results.filter(r=>r.minimum===4.5).map(r=>r.ratio)).toFixed(2)}:1.`);
