/* Shaders GLSL ES 3.00 — unités : x ∈ [-1, 1] sur la largeur, y vers le haut, origine au centre de l’écran. */

export const POINT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aA;
layout(location=1) in vec4 aB;
layout(location=2) in vec4 aS;
uniform float uT, uMix, uAsp, uPx, uScroll, uFlow, uLevel, uPulse, uOrbit, uVol, uAnswer, uFade, uDrop, uSlow;
uniform vec2 uAncA, uAncB, uTilt, uZoom;
uniform vec3 uTouch;
uniform vec4 uNav, uLens;
uniform vec3 uC1A, uC2A, uC1B, uC2B;
out vec4 vC;

mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }

/* xyz = position, w = lumière ; hot = blancheur ; sz = taille */
vec4 place(vec4 p, vec2 anc, out float hot, out float sz){
  int g = int(floor(p.w)); float b = fract(p.w); vec3 q = p.xyz; hot = 0.0; sz = 1.0;
  float t = uT;
  if (g == 1) {                       /* ruban du bas : ancré au bas de l’écran */
    float v = q.z;
    q.y = -uAsp - q.y - 1.62 + 0.50 - v*0.46 + 0.085*sin(q.x*2.6 + t*0.28 + v*1.7) + 0.05*sin(q.x*4.9 - t*0.21 + v*3.0);
    float crest = 0.5+0.5*sin(q.x*2.6 + t*0.28 + v*1.7);
    b *= 0.45 + 1.0*crest*crest; q.z = 0.6;
    return vec4(q, b);
  }
  if (g == 0) {                       /* poussière lointaine */
    q.y += 0.03*sin(t*0.13 + aS.x*6.3); q.x += 0.03*cos(t*0.1 + aS.y*6.3);
    b *= 0.6 + 0.4*sin(t*0.6 + aS.z*6.3); q.z *= 0.15; sz = 0.8;
  } else if (g == 2) {                /* relief */
    q.y += 0.004*sin(t*0.5 + q.x*4.0 + q.z*5.0);
    hot = 0.8*smoothstep(0.62, 1.0, b);
  } else if (g == 3) {
    q.x += 0.0035*sin(t*0.8 + q.y*9.0 + aS.x*2.0); hot = smoothstep(0.7,1.0,b); sz = 0.9;
  } else if (g == 4) {                /* goutte */
    float br = 1.0 + 0.012*sin(t*0.9 + q.y*3.0);
    q.xz = rot(t*0.12) * q.xz * br;
    float lv = mix(-0.66, 0.42, uLevel);
    float w = 0.028*sin(q.x*7.0 + t*1.4) + 0.012*sin(q.z*9.0 - t*1.1) + uPulse*0.05*sin(length(q.xz)*22.0 - t*9.0);
    float under = smoothstep(0.012, -0.012, q.y - lv - w);
    float line = exp(-abs(q.y - lv - w)*34.0) * step(0.004, uLevel);
    float rim = pow(length(q.xy*vec2(1.0,0.0)) / max(0.001, length(q.xz)), 3.0);
    float front = smoothstep(-0.35, 0.3, q.z);
    b = (0.17 + 0.42*rim) * mix(0.3, 1.0, front) + under*0.2 + line*0.7;
    hot = max(line*0.35, (1.0-under)*0.7*(0.4+0.6*rim)); sz = 0.95 + line*0.4 + rim*0.2;
  } else if (g == 11) {               /* surface de l’eau, ou goutte qui tombe */
    float lv = mix(-0.66, 0.42, uLevel);
    float yy = clamp((0.72 - lv)/1.4, 0.0, 1.0); float th = acos(clamp((lv-0.02)/0.7,-1.0,1.0));
    float rad = sin(th)*pow(sin(th*0.5),1.55)*0.60;
    float r0 = length(q.xz);
    vec3 s = vec3(q.x*rad, lv + 0.028*sin(q.x*rad*7.0+t*1.4) + 0.012*sin(q.z*rad*9.0-t*1.1) + uPulse*0.05*sin(r0*rad*22.0-t*9.0), q.z*rad);
    b = (0.22 + 0.5*pow(r0,4.0)) * step(0.004, uLevel); hot = 0.25;
    if (aS.w < 0.16 && uDrop > 0.0 && uDrop < 1.0) {
      float fall = uDrop*uDrop; vec3 d = vec3(q.x*0.034, mix(1.02, lv, fall) + q.z*0.045 + max(0.0, 0.03 - abs(q.x)*0.05), q.z*0.03);
      s = d; b = 0.95; hot = 0.8;
    }
    q = s;
  } else if (g == 5 || g == 6 || g == 7) { /* ECHO : trois coques */
    float k = float(g-5); float dir = g==6 ? -1.0 : 1.0; float sp = (0.10 + 0.07*k)*uSlow;
    float R = length(q); vec3 n = q/R;
    n.xz = rot(dir*t*sp) * n.xz; n.xy = rot(dir*0.35 + 0.15*sin(t*0.11*uSlow + k)) * n.xy;
    float def = 0.045*sin(n.x*4.0 + t*0.7*uSlow + k*2.0)*sin(n.y*5.0 - t*0.5*uSlow) + 0.02*sin(n.z*9.0 + t*0.9*uSlow);
    float voice = uVol*(0.10 + 0.13*sin(n.y*8.0 + t*7.0 + k)*sin(n.x*7.0 - t*5.0));
    float breathe = 1.0 + 0.035*sin(t*0.75*uSlow);
    vec3 sph = n*R*(breathe + def + voice);
    float ring = floor(aS.x*5.0); float ang = aS.y*6.2832 + t*(0.9 + 0.25*ring)*(mod(ring,2.0)*2.0-1.0);
    float rr = 0.30 + ring*0.085 + (aS.z-0.5)*0.02;
    vec3 o = vec3(cos(ang)*rr, (aS.w-0.5)*0.012, sin(ang)*rr); o.yz = rot(0.5+ring*0.62)*o.yz; o.xy = rot(ring*0.9)*o.xy;
    q = mix(sph, o, uOrbit) * uZoom.x;
    float front = smoothstep(-0.55, 0.5, q.z/max(0.2,uZoom.x)); float rim = 1.0 - abs(n.z);
    float wave = uAnswer*exp(-pow((q.y - (fract(t*0.55)*1.7-0.85))*6.0, 2.0));
    float vein = pow(0.5+0.5*sin(n.x*5.0 + n.y*3.0 + t*0.5*uSlow + k*1.7)*sin(n.y*4.0 - n.z*5.0 - t*0.35*uSlow), 2.0);
    b = b*(0.10 + 0.42*rim*rim*rim + front*(0.20 + 1.15*vein)) + wave*0.6 + uVol*0.15; b = mix(b, 0.55, uOrbit*0.6)*mix(0.42, 1.0, smoothstep(0.2, 0.5, uZoom.x));
    hot = (g==7 ? 0.45 : 0.05) + wave*0.6 + 0.35*vein*front; sz = (0.8 + 0.3*front + 0.5*vein*front + wave*0.5)*mix(0.72,1.0,uZoom.x);
  } else if (g == 8) {                /* tunnel du sélecteur de durée */
    float v = fract(q.z + uFlow); float s = v*2.0-1.0; float e = sign(s)*(1.0-pow(1.0-abs(s),1.7));
    float gap = 0.235 + 0.36*pow(abs(q.x),1.9) + 0.02*sin(q.x*2.0+t*0.3);
    q.y = e*gap; float edge = pow(abs(s), 3.0); float side = 0.25 + 0.85*pow(abs(q.x),1.3);
    b = (0.06 + 0.62*edge)*side*smoothstep(0.0,0.05,min(v,1.0-v)+0.03) + 0.05; hot = edge*side*0.15; q.z = 0.3*abs(s); sz = 0.85+0.35*edge;
  } else if (g == 9) {
    b *= 0.7 + 0.5*sin(t*0.8 - q.z*7.0); sz = 0.85; 
  } else if (g == 10) {               /* nappe qui monte */
    float v = q.z; float x = q.x; float up = smoothstep(-0.55, 1.0, x);
    float f = -0.42 + 0.56*up*up*(1.0-0.55*v) + 0.05*sin(x*3.4 + t*0.35)*(1.0-v*0.4);
    q.y = f - v*0.46 + v*0.10*sin(x*2.1 - t*0.25 + v*2.4) + 0.10*v*x;
    float crest = exp(-v*16.0); float fold = pow(0.5+0.5*sin(x*3.1 - t*0.25 + v*5.5 + 0.6),5.0);
    b = 0.16 + 0.42*crest + 0.5*fold*(1.0-v*0.8) + 0.12*up; b *= smoothstep(1.02,0.45,v); hot = 0.3*crest + 0.35*fold; q.z = 0.4 - v*0.3; sz = 0.85 + 0.25*crest;
  } else if (g == 12) {
    q.y -= 0.1; q.xz = rot(t*0.02)*q.xz; float R = 0.44;
    float lit = clamp(dot(normalize(q), normalize(vec3(-0.55,0.35,0.7))), 0.0, 1.0); float front = smoothstep(-0.05,0.08,q.z);
    b = b*(0.04 + 1.0*pow(lit,1.3))*front; hot = 0.55*lit; q.y += 0.1; sz = 1.05;
  } else if (g == 13) {
    float v = q.z; q.x += 0.02*sin(t*0.9 + q.y*60.0 + aS.x*4.0); b *= 0.35 + 0.65*pow(0.5+0.5*sin(t*1.2 + q.y*90.0 + aS.y*6.3),2.0); hot = 0.3; q.z = 0.4;
  } else if (g == 14) {
    q.xz = rot(0.30*sin(t*0.22) + uTilt.x*0.35)*q.xz; hot = smoothstep(0.45,1.0,b); sz = 0.95;
  } else if (g == 15) {               /* ruban flottant */
    float v = q.z; float y0 = q.y;
    q.y = y0 - v*0.26 + 0.16*sin(q.x*1.9 + t*0.24 + y0 + v*0.9) + 0.06*sin(q.x*4.2 - t*0.3 + v*2.6);
    b *= 0.2 + 0.7*pow(0.5+0.5*sin(q.x*1.9 + t*0.2 + 1.2),1.5); q.z = 0.2; sz = 0.85;
  }
  float ps = 1.0/(1.0 - q.z*0.16); q.xy *= ps; sz *= ps;
  q.xy += uTilt*q.z*0.10;
  q.xy += anc; q.y += uScroll; if (g >= 5 && g <= 7) q.y += uZoom.y;
  b *= uFade;
  return vec4(q, b);
}

void main(){
  float hA,hB,sA,sB;
  vec4 A = place(aA, uAncA, hA, sA), B = place(aB, uAncB, hB, sB);
  float m = clamp(uMix*1.55 - aS.x*0.55, 0.0, 1.0); m = m*m*(3.0-2.0*m);
  vec4 p = mix(A,B,m); float hot = mix(hA,hB,m), sz = mix(sA,sB,m);
  float sw = sin(m*3.14159);
  p.xy += sw*0.22*vec2(sin(aS.y*6.28 + p.y*2.0), cos(aS.z*6.28 + p.x*2.0));
  vec2 d = p.xy - uTouch.xy; float dl = length(d);
  float f = uTouch.z*exp(-dl*dl*11.0); p.xy += normalize(d + 1e-4)*f*0.13; p.w *= 1.0 + f*0.9;
  /* réfraction sous la capsule et la lentille */
  if (uNav.w > 0.0) {
    vec2 n = (p.xy - uNav.xy)/uNav.zw; float inN = step(abs(n.x),1.0)*step(abs(n.y),1.0);
    float e = inN*pow(abs(n.y),3.0); p.y -= sign(n.y)*e*uNav.w*0.42; p.w *= mix(1.0, 0.42, inN);
    vec2 l = (p.xy - uLens.xy)/uLens.zw; float r2 = dot(l,l); float inL = smoothstep(1.0,0.72,r2);
    p.xy = mix(p.xy, uLens.xy + l*uLens.zw*(0.62 + 0.38*r2), inL); p.w *= 1.0 + inL*0.7;
  }
  vec3 c1 = mix(uC1A,uC1B,m), c2 = mix(uC2A,uC2B,m);
  float b = p.w;
  vec3 col = mix(c2, c1, smoothstep(0.1,0.75,b)); col = mix(col, vec3(1.0,0.97,1.0), clamp(hot*0.75,0.0,1.0)*smoothstep(0.15,0.7,b));
  float big = step(0.9925, aS.w);
  gl_Position = vec4(p.x, p.y/uAsp, 0.0, 1.0);
  float size = (1.2 + 0.95*clamp(b,0.0,1.0))*sz*(0.8+0.4*aS.z);
  gl_PointSize = mix(size, 16.0, big*step(0.12,b))*uPx;
  vC = vec4(col, mix(clamp(b*1.25,0.0,1.0), 0.085*clamp(b*2.0,0.0,1.0), big*step(0.12,b)));
}`;

export const POINT_FS = `#version 300 es
precision mediump float;
in vec4 vC; out vec4 o;
void main(){ float r = length(gl_PointCoord - 0.5)*2.0; float a = smoothstep(1.0, 0.25, r)*vC.a; o = vec4(vC.rgb*a, a); }`;

export const QUAD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 p; uniform vec4 uRect; uniform float uAsp; out vec2 v;
void main(){ vec2 q = uRect.xy + p*uRect.zw; v = q; gl_Position = vec4(q.x, q.y/uAsp, 0.0, 1.0); }`;

/* Lumière ambiante : halos doux, tramage contre les bandes. */
export const AMB_FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o; uniform float uT, uAsp, uSun; uniform vec3 uA1, uA2, uTouch; uniform vec4 uG1, uG2;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float a = exp(-dot((v-uG1.xy)/uG1.zw,(v-uG1.xy)/uG1.zw));
  float b = exp(-dot((v-uG2.xy)/uG2.zw,(v-uG2.xy)/uG2.zw));
  vec2 bt = (v - vec2(0.15*sin(uT*0.1), -uAsp+0.1))/vec2(1.3,0.42); float c = exp(-dot(bt,bt));
  vec3 col = uA1*(a*(0.75 + 0.6*uSun)) + uA2*b*0.7 + uA1*c*0.5;
  vec2 t = v-uTouch.xy; col += uA1*uTouch.z*exp(-dot(t,t)*9.0)*0.35;
  col += (h(gl_FragCoord.xy + uT)-0.5)/255.0*1.6;
  o = vec4(max(col,0.0), 1.0);
}`;

/* Capsule de navigation : verre fumé + lentille liquide (deux gouttes fusionnées). */
export const NAV_FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform vec4 uNav; uniform vec4 uL; /* x tête, x queue, demi-largeur, demi-hauteur */
uniform float uT, uRip, uPx1, uA, uVel, uPress; uniform vec3 uC, uC2;
float cap(vec2 p, vec2 h){ float r = h.y; vec2 q = abs(p) - vec2(h.x - r, 0.0); return length(vec2(max(q.x,0.0), p.y)) - r; }
float smin(float a, float b, float k){ float h = clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h) - k*h*(1.0-h); }
float lens(vec2 p){ vec2 h = vec2(uL.z, uL.w*(1.0 - 0.10*abs(uVel) - 0.05*uPress)); return smin(cap(p-vec2(uL.x-uNav.x,0.0), h), cap(p-vec2(uL.y-uNav.x,0.0), h*vec2(0.9,0.84)), 0.07); }
void main(){
  vec2 p = v - uNav.xy; float px = uPx1;
  float d = cap(p, uNav.zw);
  float cover = smoothstep(px, -px, d);
  if (cover <= 0.0) { float sh = exp(-max(d,0.0)*16.0)*0.35; o = vec4(0.0,0.0,0.0,sh*uA); return; }
  float ny = p.y/uNav.w;
  vec3 col = vec3(0.050,0.045,0.068) + uC*0.035; float a = 0.62;
  float edge = exp(d*46.0);
  col += (vec3(0.55,0.53,0.62)*0.16 + uC*0.10)*edge*(0.55+0.45*ny);
  float rim = smoothstep(2.0*px, 0.0, abs(d + px)); 
  col += (vec3(0.9,0.88,0.96)*(0.13 + 0.38*pow(max(ny,0.0),2.0)) + uC*0.18*max(-ny,0.0))*rim; a = max(a, rim*0.5);
  float spec = exp(-pow((p.x + uNav.z*0.45 - 0.05*sin(uT*0.4))*2.6,2.0))*smoothstep(3.0*px,0.0,abs(d+1.5*px))*step(0.0,ny); col += spec*0.45;
  float l = lens(p); float lc = smoothstep(px, -px, l);
  if (l < 0.12) {
    float glow = exp(-max(l,0.0)*26.0)*(1.0-lc); col += uC2*glow*0.55; 
    vec2 lp = p - vec2(uL.x-uNav.x, 0.0); float yn = lp.y/uL.w;
    float ed = exp(l*30.0), ed2 = exp(l*85.0);
    vec3 g = mix(uC2*0.42, uC*0.62, smoothstep(0.55,-1.0,yn))*0.72 + uC2*0.12;
    g += uC*ed*0.42 + mix(uC,vec3(1.0),0.55)*ed2*(0.42 + 0.35*abs(yn));
    g += vec3(1.0)*0.13*smoothstep(0.35,0.95,yn)*smoothstep(1.3,0.0,abs(lp.x)/uL.z);
    float caustic = exp(-pow(lp.x/uL.z + 0.15 + uVel*0.6,2.0)*5.0)*exp(-pow(yn+0.86,2.0)*26.0); g += mix(uC,vec3(1.0),0.6)*caustic*0.75;
    if (uRip < 1.0) { float r = length(lp*vec2(1.0,1.5)); g += vec3(1.0,0.95,1.0)*(1.0-uRip)*0.55*exp(-pow((r - uRip*uL.z*1.5)*34.0,2.0)); }
    col = mix(col, g, lc); a = mix(a, 0.9, lc);
  }
  if (uRip < 1.0) { float r = abs(p.x-(uL.x-uNav.x)); col += uC*(1.0-uRip)*(1.0-uRip)*0.35*exp(-pow((r - uRip*1.1)*13.0,2.0)); }
  o = vec4(col*cover, a*cover)*uA;
}`;

/* Points d’interface (chiffres, icônes, cadran) en dp. */
export const DOT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform vec2 uR; uniform float uPx; out vec4 vC;
void main(){ gl_Position = vec4(aP.x/uR.x*2.0-1.0, 1.0-aP.y/uR.y*2.0, 0.0, 1.0); gl_PointSize = aP.z*3.2*uPx; vC = aC; }`;
export const DOT_FS = `#version 300 es
precision mediump float;
in vec4 vC; out vec4 o;
void main(){ float r = length(gl_PointCoord-0.5)*2.0*3.2; float core = smoothstep(1.12,0.82,r); float glow = exp(-max(r-0.7,0.0)*2.3)*0.30*smoothstep(3.2,2.2,r); float a = core + glow*(1.0-core); o = vec4(vC.rgb*a*vC.a, core*vC.a); }`;
