// The render pipeline shared by the map / replay view and the ground view.
//
// scene ─► HDR target (MSAA optional, SSAA accumulation optional, TAA jitter)
//       ─► GTAO ambient occlusion + indirect-light composite
//       ─► TAA resolve (reprojected history)
//       ─► bloom ─► depth of field ─► tone mapping (OutputPass)
//       ─► FXAA / SMAA ─► upscale + contrast-adaptive sharpening ─► screen
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { quadVert, compositeFrag, taaFrag, dofFrag, finalFrag, accumFrag, copyFrag, shaftFrag, meterFrag } from './shaders.js';
import { AIR } from './air.js';
import { frameHeight, detail } from './gfx.js';

// three r169's GTAOPass reads a normal buffer it never made when given only a depth texture.
//
// Grass is thousands of separate blades, each thinner than a pixel of the occlusion picture: taken for
// solid things they sprinkle a meadow with dark dots. Grass and turf therefore mark themselves in the
// scene's alpha (0, everything else 1). Among themselves they cast no occlusion, and they are shaded as
// the level ground they cover, so that a man, a tent or a wall still darkens the grass at its foot.
const SOFT_PARS = /* glsl */ `
  uniform sampler2D tSoft;
  uniform vec3 uSoftN;
  bool softAt(vec2 uv) { return textureLod(tSoft, uv, 0.0).a < 0.5; }
`;
class DepthGTAOPass extends GTAOPass {
  constructor(...a) {
    super(...a);
    this.soft = { tSoft: { value: null }, uSoftN: { value: new THREE.Vector3(0, 1, 0) } };
    const patch = (m, list) => {
      let f = m.fragmentShader;
      for (const [from, to] of list) { if (!f.includes(from)) return; f = f.replaceAll(from, to); }
      m.fragmentShader = f; Object.assign(m.uniforms, this.soft);
    };
    const normal = ['vec3 getViewNormal(const vec2 uv) {', `${SOFT_PARS}\n vec3 getViewNormal(const vec2 uv) { if (softAt(uv)) return uSoftN;`];
    patch(this.gtaoMaterial, [normal,
      ['vec3 viewNormal = getViewNormal(vUv);', 'vec3 viewNormal = getViewNormal(vUv); bool softHere = softAt(vUv);'],
      ['if (abs(viewDelta.z) < thickness) {', 'if (abs(viewDelta.z) < thickness && !(softHere && softAt(sampleSceneUvDepth.xy))) {']]);
    patch(this.pdMaterial, [normal]);
  }
  /** The scene's picture (its alpha marks the grass) and the way up as the camera sees it, leaning to the eye. */
  setSoft(texture, camera) {
    this.soft.tSoft.value = texture;
    const n = this.soft.uSoftN.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); n.z += 0.3; n.normalize();
  }
  setGBuffer(depthTexture, normalTexture) {
    if (!this.normalRenderTarget || this.normalRenderTarget.isStub) this.normalRenderTarget = { isStub: true, depthTexture, dispose() {}, setSize() {} };
    super.setGBuffer(depthTexture, normalTexture);
  }
}

const HALTON = (() => {
  const h = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  return Array.from({ length: 16 }, (_, i) => [h(i + 1, 2) - 0.5, h(i + 1, 3) - 0.5]);
})();
// SSAA offsets (rotated grid / Poisson-like), in pixels.
const SSAA = {
  2: [[-0.25, 0.25], [0.25, -0.25]],
  4: [[-0.125, -0.375], [0.375, -0.125], [0.125, 0.375], [-0.375, 0.125]],
  8: [[-0.375, -0.125], [-0.125, -0.375], [0.125, -0.375], [0.375, -0.125], [0.375, 0.125], [0.125, 0.375], [-0.125, 0.375], [-0.375, 0.125]],
};
SSAA[16] = Array.from({ length: 16 }, (_, i) => [((i % 4) + 0.5) / 4 - 0.5, (Math.floor(i / 4) + 0.5) / 4 - 0.5]);

/** Live numbers of the pipeline (render size and scale), read by things drawn in pixels (star sprites). */
export const renderStats = { w: 1, h: 1, outW: 1, outH: 1, scale: 1, dyn: 1 };

const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
const hdrTarget = (w, h, opts = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false, ...opts });

export class RenderPipeline {
  constructor(gl) {
    this.gl = gl;
    this.size = new THREE.Vector2(1, 1);   // internal (render) size
    this.out = new THREE.Vector2(1, 1);    // drawing buffer size
    this.quad = new FullScreenQuad(null);
    this.frame = 0;
    this.prevVP = new THREE.Matrix4();
    this.vp = new THREE.Matrix4();
    this.invVP = new THREE.Matrix4();
    this.historyValid = false;
    this.opts = null;

    this.mComposite = mat(compositeFrag, { tColor: { value: null }, tAO: { value: null }, uAO: { value: 0 }, uMulti: { value: 0 }, uBleed: { value: 0 }, uBleedLod: { value: 4 } });
    this.mTaa = mat(taaFrag, { tCur: { value: null }, tHist: { value: null }, tDepth: { value: null }, uInvVP: { value: new THREE.Matrix4() }, uPrevVP: { value: new THREE.Matrix4() }, uSize: { value: new THREE.Vector2() }, uAlpha: { value: 0.1 }, uValid: { value: 0 } });
    this.mShaft = mat(shaftFrag, { tColor: { value: null }, tDepth: { value: null }, uSunAt: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3(1, 0.86, 0.64) }, uAspect: { value: 1 }, uSeed: { value: 0 } });
    this.mDof = mat(dofFrag, { tColor: { value: null }, tDepth: { value: null }, uSize: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uFocus: { value: 50 }, uRange: { value: 60 }, uMaxBlur: { value: 6 } });
    this.mFinal = mat(finalFrag, { tColor: { value: null }, uSrcSize: { value: new THREE.Vector2() }, uDstSize: { value: new THREE.Vector2() }, uMode: { value: 2 }, uSharp: { value: 0.2 }, uGrade: { value: new THREE.Vector3() } });
    this.mAccum = mat(accumFrag, { tColor: { value: null }, uWeight: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mCopy = mat(copyFrag, { tColor: { value: null } });
    this.output = new OutputPass();
    // The eye opens and closes with the light of the view (ground view): a one-pixel meter, read by the tone mapping.
    this.mMeter = mat(meterFrag, { tColor: { value: null }, tWas: { value: null }, uRate: { value: 1 } });
    this.eye = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false })); this._eyeN = 0;
    { const m = this.output.material, line = 'gl_FragColor = texture2D( tDiffuse, vUv );'; if (!m.fragmentShader.includes(line)) console.warn('output shader has changed: no eye adaptation');
      this.output.uniforms.tEye = m.uniforms.tEye = { value: this.eye[0].texture }; this.output.uniforms.uEye = m.uniforms.uEye = { value: 0 };
      m.fragmentShader = m.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform sampler2D tEye; uniform float uEye;').replace(line, line + ' if ( uEye > 0.0 ) gl_FragColor.rgb *= clamp( pow( uEye / exp( texture2D( tEye, vec2( 0.5 ) ).r ), 0.62 ), 0.72, 2.3 );'); }
  }

  /** Apply settings. `o` = gfxNumbers(gfx) plus raw gfx and per-view options. */
  configure(o) {
    const prev = this.opts;
    this.opts = o;
    const msaa = o.aa === 'msaa4' ? 4 : o.aa === 'msaa8' ? 8 : 0;
    const need = !prev || prev.aa !== o.aa || prev.gi !== o.gi || this._msaa !== msaa;
    this._msaa = msaa;
    if (need) this._rebuildTargets();
    // Bloom
    if (o.bloom >= 0) {
      const strength = [0.18, 0.3, 0.42, 0.55][o.bloom] * (o.bloomScale ?? 1);
      if (!this.bloom) this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), strength, 0.5, 0.9);
      this.bloom.strength = strength;
      this.bloom.radius = [0.25, 0.4, 0.55, 0.65][o.bloom];
      this.bloom.threshold = o.bloomThreshold ?? 0.88;
    }
    this._gtaoParams();
    if (!this.smaa && o.aa === 'smaa' || o.aa === 'taa') this.smaa ||= new SMAAPass(256, 256);
    if (!this.fxaa && o.aa === 'fxaa') this.fxaa = new ShaderPass(FXAAShader);
    this.mFinal.uniforms.uMode.value = { bilinear: 0, bicubic: 1, lanczos: 2 }[o.upscaler] ?? 2;
    this.mFinal.uniforms.uSharp.value = (o.sharpen ?? 0) / 100;
    this.historyValid = false;
    this._sized = false;
  }

  _makeGtao(scene, camera) {
    this.gtao = new DepthGTAOPass(scene, camera, 256, 256, { depthTexture: this.sceneRT.depthTexture });
    this.gtao.output = GTAOPass.OUTPUT.Off;
    this._gtaoParams();
    this._sized = false;
  }

  _gtaoParams() {
    const o = this.opts, g = this.gtao;
    if (!g || !o) return;
    const q = Math.max(0, o.ssao);
    g.updateGtaoMaterial({
      radius: o.aoRadius ?? 1, distanceExponent: 1.2, thickness: o.aoThickness ?? (o.aoRadius ?? 1) * 1.5, scale: 1.0,
      samples: [8, 12, 16, 16][q], distanceFallOff: 1.0, screenSpaceRadius: false,
    });
    g.updatePdMaterial({ samples: [8, 12, 16, 16][q], rings: 2, radius: [6, 8, 10, 12][q], lumaPhi: 10, depthPhi: 2, normalPhi: 3 });
  }

  _rebuildTargets() {
    this._disposeTargets();
    const w = this.size.x, h = this.size.y;
    const depthTexture = new THREE.DepthTexture(w, h);
    depthTexture.type = THREE.UnsignedIntType;
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, samples: this._msaa, depthTexture, depthBuffer: true,
      generateMipmaps: (this.opts?.gi ?? 0) >= 3, minFilter: (this.opts?.gi ?? 0) >= 3 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    });
    this.accumRT = hdrTarget(w, h);
    this.linA = hdrTarget(w, h);
    this.linB = hdrTarget(w, h);
    this.hist = [hdrTarget(w, h), hdrTarget(w, h)];
    this.ldrA = hdrTarget(w, h);
    this.ldrB = hdrTarget(w, h);
    this.gtao?.setGBuffer(depthTexture);
    this._sized = false;
  }

  _disposeTargets() {
    for (const t of [this.sceneRT, this.accumRT, this.linA, this.linB, this.ldrA, this.ldrB, ...(this.hist || [])]) t?.dispose();
    this.sceneRT?.depthTexture?.dispose();
  }

  _resize(w, h, ow, oh) {
    this.size.set(w, h);
    this.out.set(ow, oh);
    for (const t of [this.sceneRT, this.accumRT, this.linA, this.linB, this.ldrA, this.ldrB, ...this.hist]) t.setSize(w, h);
    // The map is a height field seen from afar: its occlusion is soft and wide, so half resolution
    // is plenty there; replays and the ground view keep full resolution on High and Ultra.
    const aoScale = (this.opts?.ssao ?? 0) >= 2 && this.opts?.mode !== 'map' ? 1 : 0.5;
    this.gtao?.setSize(Math.max(1, Math.round(w * aoScale)), Math.max(1, Math.round(h * aoScale)));
    this.bloom?.setSize(w, h);
    this.smaa?.setSize(w, h);
    if (this.fxaa) this.fxaa.material.uniforms.resolution.value.set(1 / w, 1 / h);
    this.mTaa.uniforms.uSize.value.set(w, h);
    this.mDof.uniforms.uSize.value.set(w, h);
    this.mFinal.uniforms.uSrcSize.value.set(w, h);
    this.mFinal.uniforms.uDstSize.value.set(ow, oh);
    this.historyValid = false;
  }

  /**
   * Draws an effect that the picture can do without. True if it was drawn: while a shader of it is still being built
   * in the background the picture goes on without the effect, instead of standing still (scripts/three-patch.mjs).
   */
  _try(fn) {
    const gl = this.gl, was = gl.asyncShaders, n = gl.skipped;
    gl.asyncShaders = true; fn(); gl.asyncShaders = was;
    return gl.skipped === n;
  }

  _pass(material, target) {
    this.quad.material = material;
    this.gl.setRenderTarget(target);
    this.quad.render(this.gl);
  }

  /**
   * Times the graphics card itself (EXT_disjoint_timer_query_webgl2, where the browser has it), so that a
   * slow moment of the processor does not blur the picture and spare graphics power is put to use.
   */
  _gpuBegin() {
    const c = this.gl.getContext();
    if (this._tq === undefined) { this._tq = c.getExtension?.('EXT_disjoint_timer_query_webgl2') || null; this._qs = []; this.gpuMs = 0; }
    const x = this._tq; if (!x) return;
    while (this._qs.length && c.getQueryParameter(this._qs[0], c.QUERY_RESULT_AVAILABLE)) {
      const q = this._qs.shift();
      if (!c.getParameter(x.GPU_DISJOINT_EXT)) { const ms = c.getQueryParameter(q, c.QUERY_RESULT) / 1e6; if (ms > 0 && ms < 250 && !(this.gpuMs && ms > this.gpuMs * 4)) { this.gpuMs = this.gpuMs ? this.gpuMs * 0.85 + ms * 0.15 : ms; this._gpuAt = performance.now(); } }
      c.deleteQuery(q);
    }
    if (this._qs.length > 5) return;
    this._q = c.createQuery(); c.beginQuery(x.TIME_ELAPSED_EXT, this._q);
  }
  _gpuEnd() { if (!this._q) return; this.gl.getContext().endQuery(this._tq.TIME_ELAPSED_EXT); this._qs.push(this._q); this._q = null; }

  /**
   * Dynamic resolution: holds the chosen frame rate by lowering the render scale (to half at most)
   * when frames take too long, and raising it again in 5% steps when there is headroom. A level
   * that could not hold the rate is not tried again for ten seconds, so it does not flicker.
   */
  _dynamic(dt) {
    if (this.dyn === undefined) { this.dyn = 1; this._ema = 0; this._dynT = 0; this._good = 0; this._fail = {}; }
    const target = this.opts?.dynRes || 0;
    if (!target) { this.dyn = 1; this.thin = 1; return; }
    // A single long frame (a texture upload, a tab switch, a shader warm-up) says nothing about the
    // GPU's speed: it must not knock the resolution down.
    if (!dt) return;
    const ms = Math.min(250, Math.max(1, dt * 1000));
    if (this._ema && ms > 50 && ms > this._ema * 3) return;
    this._ema = this._ema ? this._ema * 0.9 + ms * 0.1 : ms;
    this._dynT += dt || 0.016;
    const T = 1000 / target, now = performance.now();
    if (this._dynT < 0.5) return;
    this._dynT = 0;
    // A smaller picture alone does not help where the models themselves are too much: then those far off get simpler too.
    if (this._ema > T * 1.12 && this.dyn < 0.8) this.thin = Math.min(2.4, (this.thin || 1) + 0.15);
    else if (this.thin > 1 && this._ema < T * 1.04 && this.dyn >= 0.95) this.thin = Math.max(1, this.thin - 0.05);
    const lv = Math.round(this.dyn * 20);
    if (this.gpuMs && now - this._gpuAt < 1500) {
      // Known graphics time: go straight to the scale that fills about three quarters of the frame.
      // Above 1 the picture is drawn larger than the screen and scaled down: finer edges and texture.
      const top = this.opts.mode === 'map' ? 1 : this.opts.aa === 'taa' ? 1.25 : 1, g = this.gpuMs;
      if (this.dyn > top) this.dyn = top;
      const want = this.dyn * Math.sqrt((T * 0.76) / g);
      if (g > T * 0.92 && this._ema > T * 1.05) this.dyn = Math.max(0.6, Math.min(lv - 1, Math.floor(want * 20)) / 20);
      // The rate is missed although this picture alone would fit: something else shares the card
      // (the browser's own compositing, another program), so take less of it.
      else if (this._ema > T * 1.2 && g > T * 0.4) { this.dyn = Math.max(0.6, (lv - 2) / 20); this._good = -8; }
      else if (g < T * 0.55 && this._ema < T * 1.1 && this.dyn < top) { if ((this._good += 1) >= 3) { this.dyn = Math.min(top, Math.max(lv + 1, Math.min(lv + 4, Math.floor(want * 20))) / 20); this._good = 0; } } else this._good = 0;
      return;
    }
    if (this.dyn > 1) this.dyn = 1;
    if (this._ema > T * 1.12) {
      this._fail[lv] = now;
      this.dyn = Math.max(0.5, (lv - (this._ema > T * 1.6 ? 3 : 1)) / 20);
      this._good = 0;
    } else if (this._ema < T * 1.04 && this.dyn < 1) {
      // Climb back: quickly while there is plenty of headroom, in single steps near the limit.
      // A level that failed is retried after ten seconds.
      const step = this._ema < T * 0.7 ? 3 : this._ema < T * 0.85 ? 2 : 1;
      const need = step > 1 ? 2 : 4;
      if ((this._good += 1) >= need) {
        let next = Math.min(20, lv + step);
        while (next > lv && now - (this._fail[next] || -1e9) < 10000) next -= 1;
        if (next > lv) this.dyn = next / 20;
        this._good = 0;
      }
    } else this._good = 0;
  }

  _jitter(camera, jx, jy) {
    const e = camera.projectionMatrix.elements;
    e[8] += (2 * jx) / this.size.x;
    e[9] += (2 * jy) / this.size.y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  render(scene, camera, dt) {
    const gl = this.gl;
    const o = this.opts;
    if (!o) return;
    gl.skipped = 0; gl.asyncShaders = true; // until everything has been drawn once, nothing waits for a shader
    const buf = gl.getDrawingBufferSize(this._buf || (this._buf = new THREE.Vector2()));
    this._dynamic(dt);
    this._gpuBegin();
    const scale = Math.min(o.renderScale * this.dyn, 4096 / Math.max(buf.x, buf.y));
    const w = Math.max(1, Math.round(buf.x * scale)), h = Math.max(1, Math.round(buf.y * scale));
    detail.far = Math.min(1.8, Math.max(1, 800 / (buf.y * Math.min(1, o.renderScale))) * (detail.lite ? 1.4 : 1)) * (this.thin || 1);
    const stats = this.stats || (this.stats = renderStats);
    stats.w = w; stats.h = h; stats.outW = buf.x; stats.outH = buf.y; stats.scale = scale; stats.dyn = this.dyn;
    if (typeof window !== 'undefined') window.__towRender = stats;
    if (o.ssao >= 0 && !this.gtao) this._makeGtao(scene, camera);
    if (!this._sized || w !== this.size.x || h !== this.size.y || buf.x !== this.out.x || buf.y !== this.out.y) {
      this._resize(w, h, buf.x, buf.y);
      this._sized = true;
    }
    const prevAuto = gl.autoClear;
    const prevTone = gl.toneMapping;
    gl.autoClear = true;
    gl.toneMapping = THREE.NoToneMapping;

    camera.updateMatrixWorld();
    frameHeight.value = this.size.y;
    const taa = o.aa === 'taa';
    const baseProj = (this._bp || (this._bp = new THREE.Matrix4())).copy(camera.projectionMatrix);
    let src;
    if (o.ssaa > 1) {
      // Supersampling: render the frame at several sub-pixel offsets and average them.
      const offs = SSAA[o.ssaa] || SSAA[4];
      const cc = gl.getClearColor(this._cc || (this._cc = new THREE.Color())).clone(), ca = gl.getClearAlpha();
      gl.setRenderTarget(this.accumRT); gl.setClearColor(0x000000, 1); gl.clear(); gl.setClearColor(cc, ca);
      this.mAccum.uniforms.uWeight.value = 1 / offs.length;
      for (const [jx, jy] of offs) {
        this._jitter(camera, jx, jy);
        gl.setRenderTarget(this.sceneRT);
        gl.render(scene, camera);
        camera.projectionMatrix.copy(baseProj);
        this.mAccum.uniforms.tColor.value = this.sceneRT.texture;
        gl.autoClear = false; this._pass(this.mAccum, this.accumRT); gl.autoClear = true;
      }
      camera.projectionMatrixInverse.copy(baseProj).invert();
      src = this.accumRT.texture;
    } else {
      if (taa) { const [jx, jy] = HALTON[this.frame % HALTON.length]; this._jitter(camera, jx, jy); }
      gl.setRenderTarget(this.sceneRT);
      gl.render(scene, camera);
      src = this.sceneRT.texture;
    }

    gl.asyncShaders = !this.warm;
    // Ambient occlusion (uses the same, possibly jittered, projection as the depth it reads).
    // On the map it only shows close to the relief: it fades out as the camera climbs and is not
    // computed at all from higher up.
    const aoFade = o.mode === 'map' ? 1 - THREE.MathUtils.smoothstep(camera.position.y, o.aoFadeFrom ?? 4, o.aoFadeTo ?? 9) : 1;
    let useAO = o.ssao >= 0 && this.gtao && aoFade > 0.01;
    if (useAO) {
      this.gtao.camera = camera; this.gtao.scene = scene; this.gtao.setSoft(this.sceneRT.texture, camera);
      useAO = this._try(() => this.gtao.render(gl, null, null));
    }
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.invVP.copy(this.vp).invert();
    camera.projectionMatrix.copy(baseProj);
    camera.projectionMatrixInverse.copy(baseProj).invert();

    const bleed = o.gi >= 3 ? 0.22 : 0;
    if (useAO || bleed) {
      const u = this.mComposite.uniforms;
      u.tColor.value = src; u.tAO.value = useAO ? this.gtao.pdRenderTarget.texture : null;
      u.uAO.value = useAO ? (o.aoIntensity ?? 0.9) * aoFade : 0;
      u.uMulti.value = o.gi >= 2 ? 1 : 0;
      u.uBleed.value = bleed;
      if (this._try(() => this._pass(this.mComposite, this.linA))) src = this.linA.texture;
    }

    if (taa) {
      const read = this.hist[this.frame & 1], write = this.hist[(this.frame + 1) & 1];
      const u = this.mTaa.uniforms;
      u.tCur.value = src; u.tHist.value = read.texture; u.tDepth.value = this.sceneRT.depthTexture;
      u.uInvVP.value.copy(this.invVP);
      u.uPrevVP.value.copy(this.prevVP);
      u.uValid.value = this.historyValid ? 1 : 0;
      this.historyValid = this._try(() => this._pass(this.mTaa, write));
      if (this.historyValid) src = write.texture;
    }
    // Unjittered view-projection for the next frame's reprojection.
    this.prevVP.multiplyMatrices(baseProj, camera.matrixWorldInverse);

    let lin = src === this.linA.texture ? this.linB : this.linA;
    if (o.mode === 'ground' && o.effects >= 1 && AIR.shafts > 0) {
      const u = this.mShaft.uniforms, v = u.uSunAt.value, d = this._sd || (this._sd = new THREE.Vector3()); d.copy(AIR.sun).transformDirection(camera.matrixWorldInverse);
      if (d.z < -0.12) {
        v.copy(d).multiplyScalar(100).applyMatrix4(camera.projectionMatrix); const k = AIR.shafts * THREE.MathUtils.smoothstep(-d.z, 0.12, 0.5);
        u.uSunAt.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, k); u.tColor.value = src; u.tDepth.value = this.sceneRT.depthTexture; u.uAspect.value = this.size.x / this.size.y; u.uSeed.value = taa ? this.frame % 16 : 0;
        if (this._try(() => this._pass(this.mShaft, lin))) { src = lin.texture; lin = lin === this.linA ? this.linB : this.linA; }
      }
    }
    if (o.bloom >= 0 && this.bloom) {
      this.mCopy.uniforms.tColor.value = src;
      if (this._try(() => { this._pass(this.mCopy, lin); this.bloom.render(gl, null, lin, dt, false); })) { src = lin.texture; lin = lin === this.linA ? this.linB : this.linA; }
    }
    if (o.dof && o.mode === 'ground') {
      const u = this.mDof.uniforms;
      u.tColor.value = src; u.tDepth.value = this.sceneRT.depthTexture;
      u.uNear.value = camera.near; u.uFar.value = camera.far;
      u.uFocus.value = o.focus?.() ?? 50;
      u.uRange.value = 40 + u.uFocus.value * 2.5;
      u.uMaxBlur.value = [2.5, 4, 6, 8][Math.max(0, o.effects)] * (this.size.x / 1600);
      if (this._try(() => this._pass(this.mDof, lin))) src = lin.texture;
    }

    if (o.mode === 'ground') {
      const was = this.eye[this._eyeN & 1], to = this.eye[++this._eyeN & 1], u = this.mMeter.uniforms; u.tColor.value = src; u.tWas.value = was.texture; u.uRate.value = this._eyeN < 4 ? 1 : 1 - Math.exp(-Math.min(dt || 0.016, 0.1) * 1.6);
      this._pass(this.mMeter, to); this.output.uniforms.tEye.value = to.texture; this.output.uniforms.uEye.value = 0.17 / (o.exposure ?? 1);
    } else this.output.uniforms.uEye.value = 0;
    // Tone mapping and display colour space.
    gl.toneMapping = o.toneMapping ?? THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = (o.exposure ?? 1) * (o.mode === 'ground' ? AIR.exposure : 1);
    this.output.render(gl, this.ldrA, { texture: src });
    gl.toneMapping = THREE.NoToneMapping;
    src = this.ldrA.texture;
    if ((o.aa === 'smaa' || taa) && this.smaa) {
      if (this._try(() => this.smaa.render(gl, this.ldrB, { texture: src }))) src = this.ldrB.texture;
    } else if (o.aa === 'fxaa' && this.fxaa) {
      if (this._try(() => this.fxaa.render(gl, this.ldrB, { texture: src }))) src = this.ldrB.texture;
    }

    this.mFinal.uniforms.tColor.value = src;
    this.mFinal.uniforms.uGrade.value.set(o.mode === 'map' ? 0 : 1, o.mode === 'ground' ? 0.2 : 0.12, this.frame % 64);
    gl.setRenderTarget(null);
    this.quad.material = this.mFinal;
    this.quad.render(gl);

    gl.asyncShaders = false; if (!gl.skipped) this.warm = true;
    stats.waiting = gl.skipped; stats.warm = !!this.warm;
    this._gpuEnd();
    stats.gpu = this.gpuMs || 0;
    gl.toneMapping = prevTone;
    gl.autoClear = prevAuto;
    this.frame++;
  }

  dispose() {
    this._disposeTargets();
    this.quad.dispose();
    for (const m of [this.mShaft, this.mComposite, this.mTaa, this.mDof, this.mFinal, this.mAccum, this.mCopy, this.mMeter]) m.dispose(); this.eye.forEach((t) => t.dispose());
    this.bloom?.dispose(); this.smaa?.dispose(); this.fxaa?.dispose?.(); this.output.dispose();
    if (this.gtao) { this.gtao.gtaoNoiseTexture.dispose(); this.gtao.pdNoiseTexture.dispose(); this.gtao.gtaoRenderTarget.dispose(); this.gtao.pdRenderTarget.dispose(); }
  }
}
