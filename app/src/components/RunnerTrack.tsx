// Petit coureur qui traverse une ligne de piste en boucle (page de présentation).
// Deux poses qui alternent + un déplacement horizontal : léger, pas de librairie d'animation en plus.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { C } from '../lib/theme';

function Runner({ pose, color, size }: { pose: 0 | 1; color: string; size: number }) {
  const p = { stroke: color, strokeWidth: 3.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityElementsHidden importantForAccessibility="no">
      <Circle cx="24" cy="7" r="3.6" fill={color} />
      <Path d="M22 12 L18 23" {...p} />
      {pose === 0 ? (
        <>
          <Path d="M21 14 L27 18 L31 15" {...p} />
          <Path d="M21 14 L15 16 L12 21" {...p} />
          <Path d="M18 23 L25 28 L24 36" {...p} />
          <Path d="M18 23 L13 30 L7 30" {...p} />
        </>
      ) : (
        <>
          <Path d="M21 14 L16 19 L19 23" {...p} />
          <Path d="M21 14 L26 16 L28 21" {...p} />
          <Path d="M18 23 L20 30 L17 36" {...p} />
          <Path d="M18 23 L22 29 L27 31" {...p} />
        </>
      )}
    </Svg>
  );
}

export function RunnerTrack({ width, color = C.cream, count = 3 }: { width: number; color?: string; count?: number }) {
  const x = useRef(new Animated.Value(0)).current;
  const [pose, setPose] = useState<0 | 1>(0);
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: 7000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    const t = setInterval(() => setPose((v) => (v ? 0 : 1)), 220);
    return () => { loop.stop(); clearInterval(t); };
  }, [x]);
  const size = 40;
  // les coureurs partent ensemble, légèrement décalés : un petit groupe, c'est le club
  return (
    <View style={{ width, height: size + 6, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 2, height: 2, backgroundColor: color, opacity: 0.5 }} />
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} style={{ position: 'absolute', bottom: 3, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-size * (1 + i * 1.7), width + size] }) }] }}>
          <Runner pose={(i % 2 ? (pose ? 0 : 1) : pose) as 0 | 1} color={color} size={size} />
        </Animated.View>
      ))}
    </View>
  );
}
