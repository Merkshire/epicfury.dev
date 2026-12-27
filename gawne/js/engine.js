// Renderer, post-processing, portals, camera paths and the small helpers every world shares.
import * as T from '../lib/three.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Uniforms shared by every shader on the page.
export const G = {
  uTime: { value: 0 }, uBeat: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uNoise: { value: null }, uNext: { value: null }, uWall: { value: null },
};
export const env = { phone: false, calm: false, low: false };

export const NOISE = /* glsl */`
uniform sampler2D uNoise;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){return texture2D(uNoise,p).r;}
float fbm(vec2 p){return n2(p)*.5+n2(p*2.03+.37)*.27+n2(p*4.1+.71)*.15+n2(p*8.3+.13)*.08;}
`;

// One tiling texture: soft noise in R, its slope in G and B, white noise in A.
export function makeNoise(size = 256) {
  const r = rng(7), H = new Float32Array(size * size);
  let amp = 1, sum = 0;
  for (let cells = 4; cells <= 64; cells *= 2) {
    const g = Array.from({ length: cells * cells }, () => r());
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * cells, fy = y / size * cells, x0 = fx | 0, y0 = fy | 0;
      let u = fx - x0, v = fy - y0; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
      const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      H[y * size + x] += amp * lerp(lerp(g[y0 * cells + x0], g[y0 * cells + x1], u), lerp(g[y1 * cells + x0], g[y1 * cells + x1], u), v);
    }
    sum += amp; amp *= .55;
  }
  let lo = 9, hi = -9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const d = new Uint8Array(size * size * 4), at = (x, y) => (H[((y + size) % size) * size + (x + size) % size] - lo) / (hi - lo);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    d[i] = at(x, y) * 255; d[i + 1] = clamp(.5 + (at(x + 1, y) - at(x - 1, y)) * 4) * 255; d[i + 2] = clamp(.5 + (at(x, y + 1) - at(x, y - 1)) * 4) * 255; d[i + 3] = r() * 255;
  }
  const t = new T.DataTexture(d, size, size); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const FSV = `varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
class Pass {
  constructor(frag, uniforms) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.m = new T.ShaderMaterial({ vertexShader: FSV, fragmentShader: `varying vec2 vUv;\n${frag}`, uniforms, depthTest: false, depthWrite: false });
    this.mesh = new T.Mesh(g, this.m); this.mesh.frustumCulled = false; this.scene = new T.Scene(); this.scene.add(this.mesh); this.cam = new T.Camera(); this.u = uniforms;
  }
  draw(r, target) { r.setRenderTarget(target); r.render(this.scene, this.cam); }
}

const LEVELS = 6;
export class Stage {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = T.NoToneMapping; r.autoClear = true; r.info.autoReset = false; r.setPixelRatio(1);
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.scale = 1; this.pmrem = new T.PMREMGenerator(r);
    const hf = { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false };
    this.main = new T.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: true, samples: env.low ? 0 : 4 });
    this.next = new T.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: true, samples: env.low ? 0 : 2 });
    G.uNext.value = this.next.texture;
    this.down = []; this.up = [];
    for (let i = 0; i < LEVELS; i++) { this.down.push(new T.WebGLRenderTarget(4, 4, hf)); this.up.push(new T.WebGLRenderTarget(4, 4, hf)); }
    this.pDown = new Pass(/* glsl */`uniform sampler2D t;uniform vec2 px;uniform float thr;
      vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(40.));}
      void main(){vec3 c=s(vec2(0.))*4.+s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));c/=8.;
      if(thr>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(thr*.6,thr*1.8,l);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new T.Vector2() }, thr: { value: 0 } });
    this.pUp = new Pass(/* glsl */`uniform sampler2D t,b;uniform vec2 px;uniform float k;
      void main(){vec3 c=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture2D(t,vUv+vec2(cos(a),sin(a))*px*1.6).rgb;}
      gl_FragColor=vec4(texture2D(b,vUv).rgb+c/8.*k,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: .9 } });
    this.pOut = new Pass(/* glsl */`uniform sampler2D tMain,tNext,tBloom,tSoft;uniform float uMix,uExp,uBloom,uVig,uSat,uGrain,uCon,uTime,uCA,uSoft,uFocus,uFlash,uFade,uCrt;uniform vec3 uShadow,uHigh;uniform vec2 uRes;
      vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
      vec3 toS(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.0031308),vec3(1./2.4))-.055,step(.0031308,c));}
      float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
      void main(){vec2 uv=vUv,d=uv-.5;float r2=dot(d,d);vec2 ca=d*r2*uCA;
        vec3 c=vec3(texture2D(tMain,uv-ca).r,texture2D(tMain,uv).g,texture2D(tMain,uv+ca).b);
        if(uSoft>0.){float m=smoothstep(.12,.55,abs(uv.y-uFocus))*uSoft;c=mix(c,texture2D(tSoft,uv).rgb,m);}
        c+=texture2D(tBloom,uv).rgb*uBloom;
        if(uMix>0.)c=mix(c,texture2D(tNext,uv).rgb,uMix);
        c*=uExp;c=aces(c*1.05);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c=max(vec3(0.),mix(vec3(.5),c,uCon));
        c=c*mix(uShadow,uHigh,smoothstep(0.,.8,l));
        c*=1.-uVig*smoothstep(.1,.62,r2*1.15);
        if(uCrt>0.){float y=abs(uv.y-.5),x=abs(uv.x-.5);float a=smoothstep(0.,.55,uCrt),b=smoothstep(.5,1.,uCrt);float on=step(y,.5*(1.-a)+.004)*step(x,.5*(1.-b)+.003);c=mix(c*on,vec3(1.),on*a*.85);}
        c=toS(clamp(c+uFlash,0.,1.));c+=(h(uv*uRes+fract(uTime)*61.)-.5)*uGrain;c*=uFade;gl_FragColor=vec4(c,1.);}`,
      { tMain: { value: null }, tNext: G.uNext, tBloom: { value: null }, tSoft: { value: null }, uMix: { value: 0 }, uExp: { value: 1 }, uBloom: { value: .6 }, uVig: { value: .5 }, uSat: { value: 1.05 }, uGrain: { value: .035 }, uCon: { value: 1 }, uTime: G.uTime, uCA: { value: .02 }, uSoft: { value: 0 }, uFocus: { value: .5 }, uFlash: { value: 0 }, uFade: { value: 0 }, uCrt: { value: 0 }, uShadow: { value: new T.Vector3(1, 1, 1) }, uHigh: { value: new T.Vector3(1, 1, 1) }, uRes: G.uRes });
  }
  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr; this.apply();
  }
  apply() {
    // Cap the pixels drawn, so a big monitor or a dense phone screen stays smooth.
    const cap = env.phone ? 1.5e6 : 3.2e6; let k = Math.min(this.dpr, env.phone ? 2.2 : 2); k = Math.min(k, Math.sqrt(cap / (this.w * this.h))) * this.scale;
    const W = Math.max(2, Math.round(this.w * k)), H = Math.max(2, Math.round(this.h * k));
    this.r.setSize(W, H, false); G.uRes.value.set(W, H);
    this.main.setSize(W, H); this.next.setSize(W, H);
    let a = W, b = H; for (let i = 0; i < LEVELS; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.down[i].setSize(a, b); this.up[i].setSize(a, b); }
  }
  finish(look, extra) {
    const r = this.r, D = this.pDown.u, U = this.pUp.u, O = this.pOut.u; let src = this.main;
    for (let i = 0; i < LEVELS; i++) { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.thr.value = i === 1 ? look.thr : 0; this.pDown.draw(r, this.down[i]); src = this.down[i]; }
    for (let i = LEVELS - 2; i >= 1; i--) { U.t.value = src.texture; U.b.value = this.down[i].texture; U.px.value.set(1 / src.width, 1 / src.height); this.pUp.draw(r, this.up[i]); src = this.up[i]; }
    O.tMain.value = this.main.texture; O.tBloom.value = src.texture; O.tSoft.value = this.down[1].texture; O.tSoft.value = this.down[0].texture;
    O.uExp.value = look.exp; O.uBloom.value = look.bloom / LEVELS * 2; O.uVig.value = look.vig; O.uSat.value = look.sat; O.uCon.value = look.con; O.uShadow.value.fromArray(look.shadow); O.uHigh.value.fromArray(look.high); O.uSoft.value = look.soft; O.uFocus.value = look.focus;
    O.uGrain.value = look.grain; O.uMix.value = extra.mix; O.uFlash.value = extra.flash; O.uFade.value = extra.fade; O.uCrt.value = extra.crt; O.uCA.value = .012 + extra.kick * .25;
    this.pOut.draw(r, null);
  }
  // Studio lighting made from glowing cards: [x,y,z, w,h, colour, strength]
  studio(cards, ground = 0x000000, sky = 0x000000) {
    const s = new T.Scene(), dome = new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color(ground) }, b: { value: new T.Color(sky) } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(a,b,smoothstep(-.25,.6,normalize(p).y)),1.);}' }));
    s.add(dome);
    for (const [x, y, z, w, h, c, k] of cards) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    return this.pmrem.fromScene(s, .02).texture;
  }
}
export const LOOK = { exp: 1, bloom: .8, thr: 1, vig: .5, sat: 1.05, shadow: [1, 1, 1], high: [1, 1, 1], soft: 0, focus: .5, grain: .03, con: 1 };

// A surface that shows the next world, lined up with the screen so walking through has no cut.
export function portalMaterial({ closed = 'vec3(0.02)', alpha = '1.', rim = 'vec3(0.)', body = '', side = T.FrontSide } = {}) {
  return new T.ShaderMaterial({
    transparent: alpha !== '1.', side, uniforms: { uNext: G.uNext, uRes: G.uRes, uTime: G.uTime, uNoise: G.uNoise, uOpen: { value: 0 }, uWall: G.uWall },
    vertexShader: 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uNext,uWall;uniform vec2 uRes;uniform float uTime,uOpen;varying vec2 vUv;varying vec3 vW;${NOISE}
    void main(){vec2 s=gl_FragCoord.xy/uRes;float wob=(1.-uOpen)*.03;vec2 q=vUv*2.-1.;s+=vec2(n2(vUv*1.3+uTime*.05)-.5,n2(vUv*1.3-uTime*.04)-.5)*wob;
    vec3 next=texture2D(uNext,s).rgb,shut=${closed};float k=smoothstep(0.,1.,uOpen);vec3 c=mix(shut,next,k);${body}c+=${rim}*(1.-uOpen*.8);gl_FragColor=vec4(c,${alpha});}`,
  });
}

// Mirror for wet floors, ice and sea: draws the scene again from below into a small picture.
export class Mirror {
  constructor(y = 0, scale = .4) {
    this.y = y; this.k = scale; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true }); this.cam = new T.PerspectiveCamera(); this.tex = { value: this.rt.texture }; this.mat = { value: new T.Matrix4() }; this.hide = [];
    this.cam.layers.enableAll(); this.cam.layers.disable(2);
  }
  draw(r, scene, cam) {
    const W = Math.round(G.uRes.value.x * this.k), H = Math.round(G.uRes.value.y * this.k); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
    const c = this.cam; c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = cam.far; c.updateProjectionMatrix();
    const p = cam.position, f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    c.position.set(p.x, 2 * this.y - p.y, p.z); c.up.set(u.x, -u.y, u.z); c.lookAt(p.x + f.x, 2 * this.y - (p.y + f.y), p.z + f.z);
    // Mirroring flips left and right; the shader reads the picture back with a projective lookup.
    c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.mat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const vis = this.hide.map(o => o.visible); this.hide.forEach(o => { o.visible = false; });
    const clip = r.clippingPlanes; r.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), -this.y + .02)];
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.clippingPlanes = clip; this.hide.forEach((o, i) => { o.visible = vis[i]; });
  }
}
export const MIRROR_V = 'uniform mat4 uMirM;varying vec4 vMir;';

// Camera path: rows of [p, x,y,z, lookx,looky,lookz, fov]
export function path(keys) {
  const n = keys.length, o = new Array(7);
  return p => {
    let i = 0; while (i < n - 2 && p > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], z = keys[Math.max(0, i - 1)], c = keys[Math.min(n - 1, i + 2)], h = b[0] - a[0], t = clamp((p - a[0]) / h, -.5, 1.2), t2 = t * t, t3 = t2 * t;
    for (let j = 1; j < 8; j++) {
      const ma = i ? (b[j] - z[j]) / (b[0] - z[0]) * h : (b[j] - a[j]), mb = i < n - 2 ? (c[j] - a[j]) / (c[0] - a[0]) * h : (b[j] - a[j]);
      o[j - 1] = t < 0 ? a[j] + ma * t : (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b[j] + (t3 - t2) * mb;
    }
    return o;
  };
}
export function wideFov(f, aspect, pow = .55) { const k = aspect < 1.6 ? Math.pow(1.6 / aspect, pow) : 1; return 2 * Math.atan(Math.tan(f * Math.PI / 360) * k) * 180 / Math.PI; }

// Letters and logos: outline to solid.
const svg = new T.SVGLoader();
export function shapesOf(d) { return svg.parse(`<svg><path d="${d}"/></svg>`).paths.flatMap(p => p.toShapes ? p.toShapes() : T.SVGLoader.createShapes(p)); }
export function solid(shapes, { depth = 10, bevel = 1.5, seg = 2, curve = 6 } = {}) {
  let g = new T.ExtrudeGeometry(shapes, { depth, bevelEnabled: bevel > 0, bevelSize: bevel * .6, bevelThickness: bevel, bevelSegments: seg, curveSegments: curve, steps: 1 });
  if (g.index) g = g.toNonIndexed();
  // SVG runs downwards; flip it, and swap two corners so faces still point out.
  for (const a of [g.attributes.position, g.attributes.uv]) {
    const s = a.itemSize, v = a.array;
    for (let i = 0; i < v.length; i += s * 3) for (let k = 0; k < s; k++) { const x = v[i + s + k]; v[i + s + k] = v[i + 2 * s + k]; v[i + 2 * s + k] = x; }
  }
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, -p.getY(i));
  g.computeVertexNormals(); return g;
}
export function word(glyphs, key, material, { height = 10, depth = 20, bevel = 2, space = 0, seg = 2, curve = 6 } = {}) {
  const grp = new T.Group(), list = glyphs[key], k = height / 86; let w = 0;
  list.forEach((g, i) => {
    const geo = solid(shapesOf(g.d), { depth, bevel, seg, curve }); geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new T.Vector3()); geo.translate(-c.x, 0, -c.z); geo.scale(k, k, k);
    const m = new T.Mesh(geo, material); m.position.x = (g.x + c.x + i * space) * k; m.userData.x = m.position.x; grp.add(m); w = Math.max(w, m.position.x + (geo.boundingBox.max.x - geo.boundingBox.min.x) * .5 * k);
  });
  grp.children.forEach(m => { m.position.x -= w / 2; m.userData.x = m.position.x; }); grp.userData.width = w; return grp;
}

export function points(n, place, { size = 2, color = 0xffffff, vert = '', frag = 'float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);', extra = {}, blending = T.AdditiveBlending, attrs = 1 } = {}) {
  const pos = new Float32Array(n * 3), rnd = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const v = place(i); pos.set(v.slice(0, 3), i * 3); for (let k = 0; k < 4; k++) rnd[i * 4 + k] = Math.random(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('rnd', new T.BufferAttribute(rnd, 4));
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending, uniforms: { uTime: G.uTime, uBeat: G.uBeat, uRes: G.uRes, uSize: { value: size }, uCol: { value: new T.Color(color) }, uCam: { value: new T.Vector3() }, ...extra },
    vertexShader: `attribute vec4 rnd;uniform float uTime,uSize,uBeat;uniform vec2 uRes;uniform vec3 uCam;varying float vA;varying vec4 vR;${Object.entries(extra).map(([k, v]) => `uniform ${typeof v.value === 'number' ? 'float' : v.value.isVector3 || v.value.isColor ? 'vec3' : v.value.isVector2 ? 'vec2' : 'sampler2D'} ${k};`).join('')}
    void main(){vec3 p=position;float s=1.;vA=1.;vR=rnd;${vert}vec4 mv=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uSize*s*uRes.y/900.*20./max(.1,-mv.z),0.,uRes.y*.2);}`,
    fragmentShader: `uniform vec3 uCol;uniform float uTime;varying float vA;varying vec4 vR;void main(){vec3 col=uCol;${frag}gl_FragColor=vec4(col,a*vA);}`,
  });
  const o = new T.Points(g, m); o.frustumCulled = false; return o;
}

export function tex(img, { srgb = true, repeat = false } = {}) { const t = new T.Texture(img); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; }
// Models arrive packed as small integers; unpack to plain metres so they can be merged and instanced.
export function unpack(mesh) {
  const g = new T.BufferGeometry(), src = mesh.geometry, v = new T.Vector3(), N = new T.Matrix3().getNormalMatrix(mesh.matrixWorld), n = src.attributes.position.count, P = new Float32Array(n * 3), Q = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(mesh.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(N).normalize().toArray(Q, i * 3); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Q, 3)); if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv); g.setIndex(src.index); g.computeBoundingSphere(); return g;
}
export { T };
