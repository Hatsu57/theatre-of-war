// Full-screen shaders used by the render pipeline.

export const quadVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const lum = /* glsl */ `float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }`;

/** Catmull-Rom filtered sample from 9 bilinear taps (sharp, used for history and upscaling). */
const catmull = /* glsl */ `
  vec3 sampleCatmull(sampler2D tex, vec2 uv, vec2 texSize) {
    vec2 samplePos = uv * texSize;
    vec2 texPos1 = floor(samplePos - 0.5) + 0.5;
    vec2 f = samplePos - texPos1;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 offset12 = w2 / w12;
    vec2 texPos0 = (texPos1 - 1.0) / texSize;
    vec2 texPos3 = (texPos1 + 2.0) / texSize;
    vec2 texPos12 = (texPos1 + offset12) / texSize;
    vec3 r = vec3(0.0);
    r += texture2D(tex, vec2(texPos0.x, texPos0.y)).rgb * w0.x * w0.y;
    r += texture2D(tex, vec2(texPos12.x, texPos0.y)).rgb * w12.x * w0.y;
    r += texture2D(tex, vec2(texPos3.x, texPos0.y)).rgb * w3.x * w0.y;
    r += texture2D(tex, vec2(texPos0.x, texPos12.y)).rgb * w0.x * w12.y;
    r += texture2D(tex, vec2(texPos12.x, texPos12.y)).rgb * w12.x * w12.y;
    r += texture2D(tex, vec2(texPos3.x, texPos12.y)).rgb * w3.x * w12.y;
    r += texture2D(tex, vec2(texPos0.x, texPos3.y)).rgb * w0.x * w3.y;
    r += texture2D(tex, vec2(texPos12.x, texPos3.y)).rgb * w12.x * w3.y;
    r += texture2D(tex, vec2(texPos3.x, texPos3.y)).rgb * w3.x * w3.y;
    return max(r, vec3(0.0));
  }
`;

/**
 * A lit pixel fit to be averaged with others: no NaN and nothing endless. One such pixel would otherwise stay in the
 * history for good and spread over the picture as a black block. Tested on the bits, which no compiler optimises away.
 */
const sane = /* glsl */ `
  vec3 sane(vec3 c) {
    uvec3 b = floatBitsToUint(c) & uvec3(0x7fffffffu);
    if (any(greaterThan(b, uvec3(0x7f800000u)))) return vec3(0.0);
    return min(c, vec3(4000.0));
  }
`;

/** Ambient occlusion and indirect light, applied to the linear HDR image. */
export const compositeFrag = /* glsl */ `
  uniform sampler2D tColor;
  uniform sampler2D tAO;
  uniform float uAO;       // 0..1 strength
  uniform float uMulti;    // multi-bounce AO (coloured, keeps bright surfaces from going grey)
  uniform float uBleed;    // screen-space colour bleeding
  uniform float uBleedLod;
  varying vec2 vUv;
  ${lum}
  ${sane}
  void main() {
    vec3 c = sane(texture2D(tColor, vUv).rgb);
    float shade = texture2D(tAO, vUv).r;
    if (texture2D(tColor, vUv).a < 0.5) { // level ground: its contact shade is smoothed over the ground about it, never over the men and things on it
      vec2 px = 1.0 / vec2(textureSize(tColor, 0)); float w = 1.0;
      for (int i = 0; i < 12; i++) {
        float an = float(i) * 2.39996, r = 1.2 + float(i) * 0.42; vec2 q = vUv + vec2(cos(an), sin(an)) * r * px;
        float k = textureLod(tColor, q, 0.0).a < 0.5 ? 1.0 : 0.0; shade += textureLod(tAO, q, 0.0).r * k; w += k;
      }
      shade /= w;
    }
    float ao = uAO > 0.0 ? mix(1.0, shade, uAO) : 1.0;
    vec3 aoc = vec3(ao);
    if (uMulti > 0.5) {
      // Jimenez et al. 2016, "Practical realtime strategies for accurate indirect occlusion".
      vec3 albedo = clamp(c / (luma(c) + 0.35) * 0.45, 0.0, 1.0);
      vec3 a = 2.0404 * albedo - 0.3324;
      vec3 b = -4.7951 * albedo + 0.6417;
      vec3 d = 2.7552 * albedo + 0.6903;
      aoc = max(vec3(ao), ((ao * a + b) * ao + d) * ao);
    }
    c *= aoc;
    if (uBleed > 0.0) {
      // Light bounced from nearby lit surfaces into occluded areas.
      vec3 near = sane(texture2D(tColor, vUv, uBleedLod).rgb);
      c += near * (1.0 - ao) * uBleed;
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

/** Temporal anti-aliasing: reprojected history, variance-clipped against the current frame. */
export const taaFrag = /* glsl */ `
  uniform sampler2D tCur;
  uniform sampler2D tHist;
  uniform sampler2D tDepth;
  uniform mat4 uInvVP;
  uniform mat4 uPrevVP;
  uniform vec2 uSize;
  uniform float uAlpha;
  uniform float uValid;
  varying vec2 vUv;
  ${catmull}
  ${sane}
  vec3 toY(vec3 c) { return vec3(c.r * 0.25 + c.g * 0.5 + c.b * 0.25, c.r * 0.5 - c.b * 0.5, -c.r * 0.25 + c.g * 0.5 - c.b * 0.25); }
  vec3 fromY(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
  vec3 tm(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
  vec3 itm(vec3 c) { return c / max(1e-4, 1.0 - max(c.r, max(c.g, c.b))); }
  void main() {
    vec2 texel = 1.0 / uSize;
    vec3 cur = tm(sane(texture2D(tCur, vUv).rgb));
    vec3 m1 = vec3(0.0), m2 = vec3(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 s = toY(tm(sane(texture2D(tCur, vUv + vec2(float(x), float(y)) * texel).rgb)));
      m1 += s; m2 += s * s;
    }
    m1 /= 9.0;
    vec3 sig = sqrt(max(m2 / 9.0 - m1 * m1, 0.0));
    vec3 mn = m1 - 1.15 * sig, mx = m1 + 1.15 * sig;
    float d = texture2D(tDepth, vUv).x;
    vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    w /= w.w;
    vec4 pc = uPrevVP * w;
    vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
    float a = uAlpha;
    if (uValid < 0.5 || puv.x < 0.0 || puv.y < 0.0 || puv.x > 1.0 || puv.y > 1.0) a = 1.0;
    vec3 hist = tm(sane(max(sampleCatmull(tHist, puv, uSize), 0.0)));
    hist = fromY(clamp(toY(hist), mn, mx));
    // Less history where the pixel moved a lot (fast pans stay crisp).
    float motion = length((puv - vUv) * uSize);
    a = mix(a, 1.0, clamp(motion * 0.02, 0.0, 0.5));
    gl_FragColor = vec4(itm(mix(hist, cur, a)), 1.0);
  }
`;

/** Depth of field: golden-angle disc gather sized by the circle of confusion. */
export const dofFrag = /* glsl */ `
  #include <packing>
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uSize;
  uniform float uNear;
  uniform float uFar;
  uniform float uFocus;
  uniform float uRange;
  uniform float uMaxBlur;
  varying vec2 vUv;
  float viewDist(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
  // A lens stopped well down, as the eye is: only the blades right under it and the far distance soften a little.
  float cocAt(float z) { return z < uFocus ? 0.6 * clamp((min(uFocus * 0.3, 1.5) - z) / 1.5, 0.0, 1.0) : 0.34 * clamp((z - uFocus * 3.0 - 150.0) / 1600.0, 0.0, 1.0); }
  void main() {
    vec3 base = texture2D(tColor, vUv).rgb;
    float z = viewDist(vUv);
    float coc = cocAt(z);
    if (coc < 0.02) { gl_FragColor = vec4(base, 1.0); return; }
    float r = coc * uMaxBlur;
    vec3 acc = base; float wsum = 1.0;
    const float GA = 2.39996323;
    for (int i = 1; i < 28; i++) {
      float fi = float(i);
      float rr = sqrt(fi / 28.0) * r;
      vec2 off = vec2(cos(fi * GA), sin(fi * GA)) * rr / uSize;
      vec2 uv = vUv + off;
      float zs = viewDist(uv);
      // A sharp background sample must not bleed into a blurred foreground and vice versa.
      float w = clamp(cocAt(zs) * uMaxBlur - rr + 1.0, 0.0, 1.0);
      acc += texture2D(tColor, uv).rgb * w; wsum += w;
    }
    gl_FragColor = vec4(acc / wsum, 1.0);
  }
`;

/** Shafts of sunlight between clouds, trees and men: the bright sky round the sun drawn out away from it. */
export const shaftFrag = /* glsl */ `
  uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec3 uSunAt; uniform vec3 uTint; uniform float uAspect; uniform float uSeed;
  varying vec2 vUv;
  void main() {
    vec3 base = texture2D(tColor, vUv).rgb; vec2 to = uSunAt.xy - vUv; float far = length(to * vec2(uAspect, 1.0));
    float k = uSunAt.z * (1.0 - smoothstep(0.15, 1.35, far)); if (k < 0.004) { gl_FragColor = vec4(base, 1.0); return; }
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSeed * 5.588238, vec2(0.06711056, 0.00583715)))), sum = 0.0, w = 1.0, W = 0.0;
    vec2 st = to * min(1.0, 0.75 / max(far, 1e-3)) / 26.0;
    for (int i = 0; i < 26; i++) {
      vec2 p = vUv + st * (float(i) + j); w *= 0.955; W += w;
      if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) continue;
      float sky = step(0.999999, textureLod(tDepth, p, 0.0).x), l = dot(textureLod(tColor, p, 0.0).rgb, vec3(0.3, 0.5, 0.2));
      sum += w * sky * smoothstep(0.55, 1.6, l);
    }
    gl_FragColor = vec4(base + uTint * (sum / W) * k, 1.0);
  }
`;

/**
 * Final pass to the screen: upscale (or downsample when supersampling) and contrast-adaptive
 * sharpening, both in display space.
 */
export const finalFrag = /* glsl */ `
  uniform sampler2D tColor;
  uniform vec2 uSrcSize;
  uniform vec2 uDstSize;
  uniform int uMode;       // 0 bilinear, 1 bicubic, 2 Lanczos
  uniform float uSharp;    // 0..1
  uniform vec3 uGrade;     // strength of the film look, darkening of the corners, moving grain
  varying vec2 vUv;
  ${catmull}
  float lanczos2(float x) {
    if (abs(x) < 1e-5) return 1.0;
    if (abs(x) >= 2.0) return 0.0;
    float px = 3.14159265 * x;
    return 2.0 * sin(px) * sin(px * 0.5) / (px * px);
  }
  vec3 sampleLanczos(vec2 uv) {
    vec2 p = uv * uSrcSize - 0.5;
    vec2 f = fract(p);
    vec2 base = floor(p);
    vec3 acc = vec3(0.0); float wsum = 0.0;
    vec3 mn = vec3(1e4), mx = vec3(-1e4);
    for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
      vec2 o = vec2(float(i), float(j));
      vec3 s = texture2D(tColor, (base + o + 0.5) / uSrcSize).rgb;
      float w = lanczos2(o.x - f.x) * lanczos2(o.y - f.y);
      acc += s * w; wsum += w;
      // De-ringing: clamp to the four nearest texels, as edge-adaptive upscalers do.
      if (i >= 0 && i <= 1 && j >= 0 && j <= 1) { mn = min(mn, s); mx = max(mx, s); }
    }
    return clamp(acc / wsum, mn, mx);
  }
  vec3 fetch(vec2 uv) {
    if (uSrcSize.x > uDstSize.x * 1.01) {
      // Supersampled: average a small footprint for a clean downsample.
      vec2 o = 0.25 / uDstSize;
      return 0.25 * (texture2D(tColor, uv + vec2(-o.x, -o.y)).rgb + texture2D(tColor, uv + vec2(o.x, -o.y)).rgb
                   + texture2D(tColor, uv + vec2(-o.x, o.y)).rgb + texture2D(tColor, uv + vec2(o.x, o.y)).rgb);
    }
    if (uSrcSize.x > uDstSize.x * 0.99 || uMode == 0) return texture2D(tColor, uv).rgb;
    if (uMode == 1) return sampleCatmull(tColor, uv, uSrcSize);
    return sampleLanczos(uv);
  }
  void main() {
    vec3 e = fetch(vUv);
    if (uSharp > 0.001) {
      // Contrast-adaptive sharpening (after AMD FidelityFX CAS, MIT licence): sharpen more where
      // local contrast is low, less where it is already high, so edges do not ring.
      vec2 t = 1.0 / min(uSrcSize, uDstSize);
      vec3 a = texture2D(tColor, vUv + vec2(0.0, -t.y)).rgb;
      vec3 b = texture2D(tColor, vUv + vec2(-t.x, 0.0)).rgb;
      vec3 c = texture2D(tColor, vUv + vec2(t.x, 0.0)).rgb;
      vec3 d = texture2D(tColor, vUv + vec2(0.0, t.y)).rgb;
      vec3 mn = min(min(min(a, b), min(c, d)), e);
      vec3 mx = max(max(max(a, b), max(c, d)), e);
      vec3 amp = sqrt(clamp(min(mn, 2.0 - mx) / max(mx, vec3(1e-4)), 0.0, 1.0));
      vec3 w = amp * (-1.0 / mix(8.0, 4.5, uSharp));
      e = clamp((e + (a + b + c + d) * w) / (1.0 + 4.0 * w), 0.0, 1.0);
    }
    if (uGrade.x > 0.0) {
      // A film's curve: soft shoulder and foot, shadows a little cool, lights a little warm; colours a touch calmer in the lights.
      float l = dot(e, vec3(0.2126, 0.7152, 0.0722));
      vec3 c = e * e * (3.0 - 2.0 * e); c = mix(e, c, 0.2);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.0 - 0.1 * smoothstep(0.5, 1.0, l) - 0.05);
      c += vec3(0.012, 0.002, -0.014) * smoothstep(0.25, 0.9, l) + vec3(0.004, 0.008, 0.016) * (1.0 - smoothstep(0.0, 0.4, l));
      vec2 q = vUv - 0.5; c *= 1.0 - uGrade.y * smoothstep(0.12, 0.62, dot(q, q) * 1.3);
      e = mix(e, c, uGrade.x);
    }
    // less than one step of the screen's brightness: keeps smooth skies from showing bands
    float g = fract(sin(dot(gl_FragCoord.xy + uGrade.z, vec2(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(gl_FragCoord.yx + uGrade.z * 1.7, vec2(39.346, 11.135))) * 24634.6345) - 1.0;
    e += g / 255.0 * (1.0 + 1.6 * uGrade.x);
    gl_FragColor = vec4(e, 1.0);
  }
`;

/** Weighted add, used to accumulate supersampling (SSAA) passes. */
export const accumFrag = /* glsl */ `
  uniform sampler2D tColor;
  uniform float uWeight;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(texture2D(tColor, vUv).rgb * uWeight, 1.0); }
`;

export const copyFrag = /* glsl */ `
  uniform sampler2D tColor;
  varying vec2 vUv;
  ${sane}
  void main() { vec4 c = texture2D(tColor, vUv); gl_FragColor = vec4(sane(c.rgb), c.a); }
`;

/** The eye: how bright the view is, on the ground more than in the sky, eased from frame to frame (one pixel). */
export const meterFrag = /* glsl */ `
  uniform sampler2D tColor; uniform sampler2D tWas; uniform float uRate;
  void main() {
    float sum = 0.0, W = 0.0;
    for (int j = 0; j < 9; j++) for (int i = 0; i < 14; i++) {
      vec2 uv = (vec2(float(i), float(j)) + 0.5) / vec2(14.0, 9.0); vec3 c = min(textureLod(tColor, uv, 0.0).rgb, vec3(4.0)); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      if (!(l >= 0.0)) continue; float w = (1.0 - 0.85 * smoothstep(0.45, 0.65, uv.y)) * (1.0 - 0.6 * abs(uv.x - 0.5)); sum += log(max(l, 0.004)) * w; W += w;
    }
    float now = sum / max(W, 0.001), was = textureLod(tWas, vec2(0.5), 0.0).r; gl_FragColor = vec4(mix(was, now, uRate), 0.0, 0.0, 1.0);
  }`;
