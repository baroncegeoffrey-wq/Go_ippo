import { Text, View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { C, F, FS } from '../lib/theme';

/** Anneau de progression (0..1) */
export function Ring({ value, size = 96, color = C.accent, track = C.darkLine, label, labelColor = C.bg }: {
  value: number; size?: number; color?: string; track?: string; label?: string; labelColor?: string;
}) {
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} accessibilityLabel={label}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={8} />
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={8}
        strokeDasharray={`${c * v} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      {label ? <SvgText x={size / 2} y={size / 2 + 5} textAnchor="middle" fontFamily="Archivo" fontWeight="800" fontSize={14} fill={labelColor}>{label}</SvgText> : null}
    </Svg>
  );
}

/** Barres verticales (jours de la semaine). `track` : fond gris derrière chaque barre (accueil). */
export function Bars({ values, labels, highlight, height = 110, color = C.text, accent = C.accent, track, gap = 5 }: {
  values: number[]; labels: string[]; highlight?: number; height?: number; color?: string; accent?: string; track?: boolean; gap?: number;
}) {
  const max = Math.max(1, ...values);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap, height }}>
        {values.map((v, i) => (
          <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', backgroundColor: track ? C.panel2 : 'transparent' }}>
            {/* @ts-expect-error dataSet existe sur le web */}
            <View dataSet={{ kk: 'bar' }} style={{ height: `${v > 0 ? Math.max(6, (v / max) * 100) : track ? 0 : 3}%`, backgroundColor: track ? accent : v === 0 ? C.soft : i === highlight ? accent : color }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap, marginTop: 6 }}>
        {labels.map((l, i) => (
          <Text key={i} numberOfLines={1} style={{ flex: 1, overflow: 'visible', textAlign: track ? 'left' : 'center', fontFamily: F.body, fontWeight: i === highlight || track ? '800' : '500', fontSize: FS.xs, color: C.text }}>{l}</Text>
        ))}
      </View>
    </View>
  );
}

/** Courbe avec aire (volume sur plusieurs semaines), pour panneau sombre */
export function Line({ values, width = 320, height = 86, color = C.accent }: { values: number[]; width?: number; height?: number; color?: string }) {
  const max = Math.max(1, ...values);
  const n = Math.max(1, values.length - 1);
  const pts = values.map((v, i) => [(i / n) * width, height - 6 - (v / max) * (height - 14)]);
  const line = pts.map((p) => p.join(',')).join(' ');
  const last = pts[pts.length - 1] ?? [0, 0];
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <G stroke={C.darkLine} strokeWidth={1}>
        {[0.25, 0.5, 0.75].map((f) => <Path key={f} d={`M0 ${height * f} H${width}`} />)}
      </G>
      <Polygon points={`${line} ${width},${height} 0,${height}`} fill={color} fillOpacity={0.14} />
      <Polyline points={line} fill="none" stroke={color} strokeWidth={2} />
      <Circle cx={last[0]} cy={last[1]} r={3.5} fill={C.dark} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

/** Donut (parts) */
export function Donut({ parts, size = 64 }: { parts: { value: number; color: string }[]; size?: number }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.panel2} strokeWidth={12} />
      {total > 0 && parts.map((p, i) => {
        const len = (p.value / total) * c;
        const el = (
          <Circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={12}
            strokeDasharray={`${len} ${c}`} strokeDashoffset={-offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        );
        offset += len;
        return el;
      })}
    </Svg>
  );
}
