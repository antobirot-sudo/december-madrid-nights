/* Points générés mathématiquement par la carte graphique : aucune image, aucun calcul par point côté JavaScript.
   Rien n’est redessiné tant qu’aucune valeur ne change, donc aucun coût au repos. */
import { Skia } from '@shopify/react-native-skia';

const make = (src: string) => {
  const e = Skia.RuntimeEffect.Make(src);
  if (!e) throw new Error('NIVAL : shader illisible');
  return e;
};

const COMMON = `
const float PI = 3.14159265;
const float TAU = 6.2831853;
float wrap(float a) { return mod(a + PI, TAU) - PI; }
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
half4 over(half4 top, half4 under) { return top + under * (1.0 - top.a); }
half4 dot4(float d, float r, float aa, half3 col, float a) { float k = smoothstep(r + aa, r - aa, d) * a; return half4(col * k, k); }
`;

/** Couronne de points. `cursor` et `speed` : réaction au doigt ; `wave` : onde de validation ; `arc` : portion allumée. */
let ring: ReturnType<typeof make> | null = null;
export const ringEffect = () => (ring ??= make(`
uniform float2 c;
uniform float R;
uniform float gap;
uniform float count;
uniform float rows;
uniform float aa;
uniform float cursor;
uniform float near;
uniform float speed;
uniform float wave;
uniform float waveAt;
uniform float2 arc;
uniform float arcOn;
uniform float dim;
uniform float reveal;
${COMMON}
half4 main(float2 p) {
  float2 d = p - c;
  float r = length(d);
  float span = gap * (rows - 1.0);
  if (r < R - gap * 2.5 || r > R + span + gap * 7.0) return half4(0.0);
  float a = atan(d.x, -d.y); if (a < 0.0) a += TAU;
  half4 col = half4(0.0);
  // halo très léger derrière la couronne
  float h = smoothstep(R + span + gap * 6.5, R + span * 0.3, r) * smoothstep(R - gap * 2.0, R + gap, r) * 0.10 * dim;
  col = half4(half3(0.55, 0.76, 1.0) * h, h);
  float idx = floor(a / TAU * count + 0.5);
  float ai = idx / count * TAU;
  float da = wrap(ai - cursor);
  float pull = near * exp(-da * da * 26.0) * (0.30 + 1.25 * abs(speed));
  // les points s’écartent devant le geste et se resserrent derrière
  float side = clamp(da * sign(speed) * 6.0, -1.0, 1.0) * abs(speed);
  float ripple = 0.0;
  if (wave > 0.0 && wave < 1.0) { float w = abs(wrap(ai - waveAt)) - wave * 3.6; ripple = exp(-w * w * 9.0) * (1.0 - wave); }
  float spread = 1.0 + pull * (0.55 + 0.35 * side) + ripple * 0.9;
  float row = clamp(floor((r - R) / (gap * spread) + 0.5), 0.0, rows - 1.0);
  float rd = R + row * gap * spread;
  float2 q = c + rd * float2(sin(ai), -cos(ai));
  float k = row / (rows - 1.0);
  float inside = 1.0;
  if (arcOn > 0.0) { float len = mod(arc.y - arc.x, TAU); float t = mod(ai - arc.x, TAU); inside = mix(1.0, step(t, len), arcOn); }
  float size = gap * mix(0.36, 0.17, k) * (1.0 + 0.55 * pull + 0.7 * ripple) * mix(0.86, 1.0 + 0.34 * arcOn, inside);
  half3 hue = mix(half3(0.067, 0.384, 0.749), half3(0.50, 0.72, 0.96), pow(k, 0.7));
  hue = mix(mix(hue, half3(0.55, 0.74, 0.95), 0.75), mix(hue, half3(0.07, 0.40, 0.84), arcOn * 0.6), inside);
  float light = 0.80 + 0.20 * sin(ai * 2.0 + 0.9) * (1.0 - arcOn);
  float alpha = mix(1.0, 0.30, k) * light * mix(0.62, 1.0, inside) * dim;
  alpha = min(1.0, alpha + 0.35 * pull + 0.5 * ripple);
  // apparition : les points se posent un à un dans le sens horaire
  alpha *= smoothstep(0.0, 0.12, reveal * 1.14 - ai / TAU);
  return over(dot4(length(p - q), size, aa, hue, alpha), col);
}`));

/** Eau : deux nappes de points accrochées à une surface ondulée, dans un cercle. */
let water: ReturnType<typeof make> | null = null;
export const waterEffect = () => (water ??= make(`
uniform float2 c;
uniform float R;
uniform float level;
uniform float phase;
uniform float amp;
uniform float s;
uniform float aa;
uniform float bubble;
uniform float show;
${COMMON}
float surf(float x, float ph, float k) { float u = x / R; return sin(u * 2.5 * k + ph) * 0.62 + sin(u * 4.3 * k - ph * 1.35 + 1.1) * 0.22; }
half4 sheet(float2 p, float ph, float k, float lift, half3 hot, half3 cold, float gain) {
  float2 d = p - c;
  float x = floor(d.x / s + 0.5) * s;
  half4 best = half4(0.0);
  float base = R - level * 2.0 * R + lift;
  float y0 = base + surf(x, ph, k) * amp;
  float j = floor((d.y - y0) / s + 0.5);
  if (j < 0.0) return best;
  float2 q = float2(x, y0 + j * s);
  float edge = length(q);
  if (edge > R - s * 0.3) return best;
  float depth = clamp((q.y - y0) / (R * 1.15), 0.0, 1.0);
  float side = smoothstep(R, R * 0.72, edge);
  float size = s * mix(0.43, 0.24, pow(depth, 0.7)) * mix(0.72, 1.0, side);
  half3 col = mix(hot, cold, smoothstep(0.0, 0.62, depth));
  float a = mix(1.0, 0.16, smoothstep(0.05, 0.95, depth)) * mix(0.35, 1.0, side) * gain;
  return dot4(length(d - q), size, aa, col, a);
}
half4 main(float2 p) {
  float2 d = p - c;
  if (length(d) > R || show <= 0.0) return half4(0.0);
  half4 back = sheet(p, phase * 0.8 + 2.6, 0.85, -amp * 0.22, half3(0.58, 0.78, 0.99), half3(0.78, 0.89, 1.0), 0.72);
  half4 front = sheet(p, phase, 1.0, amp * 0.30, half3(0.067, 0.41, 0.92), half3(0.47, 0.71, 0.99), 1.0);
  half4 col = over(front, back * (1.0 - front.a));
  if (bubble > 0.0 && bubble < 1.0) {
    float top = R - level * 2.0 * R;
    for (int i = 0; i < 7; i++) {
      float n = float(i) + 1.0;
      float t = clamp(bubble * (1.25 + hash(n) * 0.5) - hash(n + 9.0) * 0.3, 0.0, 1.0);
      float bx = (hash(n + 3.0) - 0.5) * R * 1.05 + sin(t * 7.0 + n) * 3.0;
      float by = mix(R * 0.82, top, t);
      float br = 1.3 + hash(n + 5.0) * 2.1;
      float dd = length(d - float2(bx, by));
      float ringA = smoothstep(br + aa, br, dd) * smoothstep(br - 1.5, br - 0.4, dd) * (1.0 - t) * step(0.01, t);
      col = over(half4(half3(1.0) * ringA, ringA), col);
    }
  }
  return col * show;
}`));
