import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Line, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';
import { Label, Notice } from '@/components/personal/ui';
import { formatDate } from '@/features/personal/api';
import { formatLoad, type LoadPoint } from '../../../shared/load-evolution';

export function LoadChart({ points, name }: { points: LoadPoint[]; name: string }) {
  const t = useTheme(), [selected, setSelected] = useState<number | null>(null);
  if (!points.length) return <View style={{ minHeight: 190, justifyContent: 'center' }}><Notice>Nenhuma carga registrada neste período.</Notice></View>;
  const minimum = Math.min(...points.map(p => p.load)), maximum = Math.max(...points.map(p => p.load));
  const padding = Math.max(1, (maximum - minimum) * 0.25), low = Math.max(0, minimum - padding), high = maximum + padding;
  const first = Date.parse(points[0].date), last = Date.parse(points.at(-1)!.date);
  const positions = points.map(point => ({ x: first === last ? 176 : 40 + (Date.parse(point.date) - first) / (last - first) * 270, y: 136 - (point.load - low) / (high - low) * 112 }));
  const line = positions.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
  const labelCount = Math.min(5, points.length);
  const labels = new Set(Array.from({ length: labelCount }, (_, i) => Math.round(i * (points.length - 1) / Math.max(1, labelCount - 1))));
  const point = selected === null ? null : points[selected];
  return <View style={{ gap: 6 }}>
    <View style={{ height: 180 }} accessibilityLabel={`Gráfico de cargas de ${name}`}>
      <Svg width="100%" height="180" viewBox="0 0 320 180" preserveAspectRatio="none" accessible={false}>
        <Defs><LinearGradient id="load-chart-fill" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.accent} stopOpacity="0.3" /><Stop offset="1" stopColor={t.accent} stopOpacity="0" /></LinearGradient></Defs>
        {Array.from({ length: 5 }, (_, i) => { const y = 24 + i * 28, value = high - i * (high - low) / 4; return <ViewGrid key={i} y={y} value={value} border={t.border} text={t.textSecondary} />; })}
        {points.length > 1 && <><Path d={`${line} L ${positions.at(-1)!.x} 136 L ${positions[0].x} 156 Z`} fill="url(#load-chart-fill)" /><Path d={line} stroke={t.accent} strokeWidth="2.5" fill="none" /></>}
        {positions.map((p, i) => <Circle key={points[i].completionId} cx={p.x} cy={p.y} r={selected === i ? 5 : 3.5} fill={t.text} stroke={t.accent} strokeWidth="2" />)}
        {[...labels].map(i => <SvgText key={i} x={positions[i].x} y="159" fontSize="10" textAnchor="middle" fill={t.textSecondary}>{points[i].date.slice(8) + '/' + points[i].date.slice(5, 7)}</SvgText>)}
        {[...labels].map(i => <SvgText key={i} x={positions[i].x} y={positions[i].y - 12} fontSize="10" textAnchor="middle" fill={t.text}>{formatLoad(points[i].load)}</SvgText>)}
      </Svg>
      {positions.map((p, i) => <Pressable key={points[i].completionId} accessibilityRole="button" accessibilityLabel={`${formatDate(points[i].date)}: ${formatLoad(points[i].load)}`} onPress={() => setSelected(i)} style={{ position: 'absolute', left: `${p.x / 320 * 100}%`, top: p.y - 22, marginLeft: -22, width: 44, height: 44, borderRadius: 22 }} />)}
    </View>
    {point && <View accessibilityLiveRegion="polite"><Label size={12}>{formatDate(point.date)} · {formatLoad(point.load)}</Label></View>}
  </View>;
}
function ViewGrid({ y, value, border, text }: { y: number; value: number; border: string; text: string }) {
  return <><Line x1="40" y1={y} x2="310" y2={y} stroke={border} strokeWidth="0.8" /><SvgText x="34" y={y + 3} fontSize="10" textAnchor="end" fill={text}>{formatLoad(value)}</SvgText></>;
}
