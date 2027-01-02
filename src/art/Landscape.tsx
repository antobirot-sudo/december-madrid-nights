/* Paysage plein cadre. Une seule photo, mais plusieurs profondeurs : le ciel bouge à peine, le premier plan de quelques pixels.
   Redessiné uniquement quand une valeur change : aucun coût au repos. */
import React, { useEffect, useMemo } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { Canvas, Fill, ImageShader, Shader, SkImage, Skia, useImage } from '@shopify/react-native-skia';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { ease, reduced } from '../motion';
import { SCENES, Scene, SceneKey } from './scenes';

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> = null;
const landscape = () => (effect ??= Skia.RuntimeEffect.Make(`
uniform shader img;
uniform float2 size;
uniform float2 isz;
uniform float top;
uniform float scale;
uniform float line;
uniform float2 shift;
uniform float haze;
uniform float night;
uniform float sun;
uniform float3 fade;
uniform float flash;
uniform float2 peak;
uniform float3 ground;
half4 main(float2 p) {
  float v = (p.y - top) / (isz.y * scale);
  // le ciel reste presque fixe, les crêtes suivent un peu, le premier plan davantage
  float depth = 0.12 + 0.38 * smoothstep(line - 0.10, line + 0.02, v) + 0.50 * smoothstep(line + 0.02, 0.98, v);
  float2 q = p - shift * depth;
  float2 uv = float2((q.x - size.x * 0.5) / scale + isz.x * 0.5, (q.y - top) / scale);
  // au-dessus de la photo, le ciel continue en miroir, sans raccord visible
  if (uv.y < 1.0) uv.y = 2.0 - uv.y * 0.6;
  uv.y = clamp(uv.y, 1.0, isz.y - 2.0);
  half3 c = img.eval(uv).rgb;
  float sky = 1.0 - smoothstep(line - 0.14, line + 0.16, v);
  c = mix(c, half3(ground), half(haze * (0.55 + 0.25 * sky)));
  // nuit : bleu profond par le haut ; soleil : lueur chaude à l’horizon
  float lum = dot(c, half3(0.3, 0.59, 0.11));
  half3 dark = half3(0.36, 0.43, 0.66) * half(0.45 + 0.55 * lum);
  c = mix(c, dark, half(night * (0.25 + 0.55 * sky)));
  float horizon = exp(-pow((v - line) / 0.13, 2.0));
  c += half3(0.16, 0.085, 0.02) * half(sun * horizon);
  if (flash > 0.0 && flash < 1.0) {
    float2 d = (p - peak) / size.x;
    float ring = exp(-pow((length(d) - flash * 0.75) / 0.10, 2.0)) * (1.0 - flash);
    float glow = exp(-dot(d, d) * 26.0) * (1.0 - flash);
    c += half3(1.0, 0.97, 0.90) * half(ring * 0.30 + glow * 0.55);
  }
  float a = 1.0 - fade.z * smoothstep(fade.x, fade.y, p.y);
  return half4(clamp(c, 0.0, 1.0) * half(a), half(a));
}`));

const cache = new Map<unknown, SkImage>();
function useScene(src: Scene['src']) {
  const hit = cache.get(src), fresh = useImage(hit ? null : src);
  if (fresh && !hit) cache.set(src, fresh);
  return hit ?? fresh;
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** Position d’un point de l’image sur la toile. */
export function project(s: Scene, iw: number, ih: number, w: number, lineY: number, at: [number, number]) { const k = (w / iw) * (s.zoom ?? 1) * 1.05; return { x: w / 2 + (at[0] - 0.5) * iw * k, y: lineY + (at[1] - s.line) * ih * k }; }

export interface LandscapeProps { scene: SceneKey; width: number; height: number; /** hauteur à laquelle placer la ligne de crête */ lineY: number; bg: string; /** voile clair ajouté quand du texte recouvre le paysage */ soft?: number; /** début du fondu vers la surface claire */ fadeFrom?: number; /** hauteur où le fondu s’achève ; la toile peut continuer plus bas */ tall?: number; /** part du paysage qui reste visible sous le fondu, de 0 à 1 */ keep?: number; drift?: SharedValue<number>; scroll?: SharedValue<number>; night?: SharedValue<number>; sun?: SharedValue<number>; flash?: SharedValue<number>; zoom?: SharedValue<number>; style?: StyleProp<ViewStyle>; children?: React.ReactNode }
export function Landscape({ scene, width, height, lineY, bg, fadeFrom = 0.7, tall, keep = 0, drift, scroll, night, sun, flash, zoom, soft = 0, style, children }: LandscapeProps) {
  const s: Scene = SCENES[scene], image = useScene(s.src), on = useSharedValue(0);
  const iw = image?.width() ?? 1, ih = image?.height() ?? 1, ground = useMemo(() => rgb(bg), [bg]);
  useEffect(() => { if (image) on.value = ease(1, 420); }, [image, on]);
  const u = useDerivedValue(() => {
    const k = (width / iw) * (s.zoom ?? 1) * 1.05 * (1 + (zoom?.value ?? 0)), still = reduced.value;
    const pk = s.peak ? [width / 2 + (s.peak[0] - 0.5) * iw * k, lineY + (s.peak[1] - s.line) * ih * k] : [width / 2, lineY];
    return {
      size: [width, height], isz: [iw, ih], scale: k, top: lineY - s.line * ih * k, line: s.line,
      shift: still ? [0, 0] : [Math.max(-8, Math.min(8, drift?.value ?? 0)), Math.max(-8, Math.min(8, (scroll?.value ?? 0) * 0.05))],
      haze: Math.min(1, (s.haze ?? 0) + soft), night: night?.value ?? 0, sun: sun?.value ?? 0, fade: [(tall ?? height) * fadeFrom, tall ?? height, keep ? 1 - keep : 1], flash: flash?.value ?? 0, peak: pk, ground,
    };
  }, [width, height, lineY, iw, ih, s, ground, fadeFrom, soft, tall, keep]);
  const a = useAnimatedStyle(() => ({ opacity: on.value })), fx = landscape();
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height }, style, a]}>
      {image && fx ? <Canvas style={{ width, height }}><Fill><Shader source={fx} uniforms={u}><ImageShader image={image} fit="none" tx="mirror" ty="clamp" x={0} y={0} width={iw} height={ih} /></Shader></Fill>{children}</Canvas> : null}
    </Animated.View>
  );
}
