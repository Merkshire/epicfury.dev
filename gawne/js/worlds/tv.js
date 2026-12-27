// TV Off: a mountain of old televisions. Switch them all off.
import { T, G, env, NOISE, LOOK, Mirror, portalMaterial, path, word, rng, smooth, clamp, points } from '../engine.js';

export default function tv({ stage, A }) {
  const scene = new T.Scene(), r = rng(5), mirror = new Mirror(0, env.low ? .25 : .45), uDark = { value: 0 }, uShow = { value: 0 };
  scene.fog = new T.Fog(0x07060c, 16, 52); scene.background = new T.Color(0x050409);
  scene.environment = stage.studio([[-14, 10, 12, 10, 14, 0x7f8dff, 3.2], [16, 7, 10, 8, 14, 0xff5a7a, 2.4], [0, 22, 4, 26, 6, 0xffffff, 2.2]], 0x05050a, 0x0a0a16);

  // Wet floor
  const floor = new T.Mesh(new T.PlaneGeometry(120, 120), new T.ShaderMaterial({ uniforms: { uTime: G.uTime, uNoise: G.uNoise, uMir: mirror.tex, uMirM: mirror.mat }, vertexShader: 'uniform mat4 uMirM;varying vec4 vMir;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vMir=uMirM*w;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform sampler2D uMir;uniform float uTime;varying vec4 vMir;varying vec3 vW;${NOISE}void main(){vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;float wet=smoothstep(.40,.62,fbm(p*.035));vec3 a=texture2D(uNoise,p*.35).rgb-.5,b=texture2D(uNoise,p*2.1).rgb-.5;vec2 s=(a.gb*.05+b.gb*.09)*(1.15-wet);
    vec3 m=vec3(0.);vec2 uv=vMir.xy/vMir.w+s*.35;for(int i=-2;i<=2;i++)m+=texture2D(uMir,clamp(uv+vec2(0.,float(i))*.012*(1.3-wet),.002,.998)).rgb;m/=5.;float F=.10+.9*pow(1.-max(V.y,0.),4.);vec3 c=vec3(.012,.011,.017)*(.6+n2(p*.4))+m*mix(.38,1.,wet)*(.35+F*.65);float d=length(cameraPosition-vW);c=mix(c,vec3(.006,.005,.010),smoothstep(18.,52.,d));gl_FragColor=vec4(c,1.);}` })); floor.rotation.x = -Math.PI / 2; scene.add(floor); mirror.hide.push(floor);

  // Two cabinets, any number of sets. Each remembers whether it is on and when it changed.
  const S = [
    { m: A.m.tv1.mesh, w: 1.52, sw: .40, sh: .33, sx: -.055, sy: .238, sz: .222 },
    { m: A.m.tv2.mesh, w: 1.02, sw: .30, sh: .235, sx: 0, sy: .225, sz: .172 },
  ];
  const sets = [], put = (k, x, y, z, ry, rz, s, f) => sets.push({ k, x, y, z, ry, rz, s, f, on: 1, at: -9 });
  // The wall: rows that lean and jostle, with one big set in the middle.
  const cols = env.phone ? 9 : 13, rows = env.phone ? 6 : 6, cw = 1.72, rh = 1.36, HOLE = [0, 2.75];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i - (cols - 1) / 2) * cw + (j % 2 ? .22 : -.22) + (r() - .5) * .14, y = j * rh, cx = Math.abs(x) - 1.62, hill = rows - Math.abs(i - (cols - 1) / 2) * .42 - r() * 1.1; if (j > hill) continue;
    if (Math.abs(x - HOLE[0]) < 2.65 && y > .2 && y < 4.0) continue;
    const k = r() < .34 ? 1 : 0; put(k, x, y, -Math.abs(x) * -.10 + (r() - .5) * .5, -x * .045 + (r() - .5) * .26, (r() - .5) * .05, k ? 3.35 : 2.72, 0);
  }
  // Loose ones on the ground
  for (let i = 0; i < (env.phone ? 8 : 20); i++) { const s = i % 2 ? 1 : -1, a = 3.4 + r() * 8.5, z = 2 + r() * 8; if (a < 5 && z > 6) continue; put(r() < .5 ? 1 : 0, s * a, 0, z, -s * (.25 + r() * .7), r() < .2 ? Math.PI / 2 * s : 0, 2.0 + r() * .9, 1); }

  const scr = [], meshes = [], q = new T.Object3D(), hit = [];
  const bend = (() => { const g = new T.PlaneGeometry(1, 1, 10, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (.25 - p.getX(i) ** 2) * .16 + (.25 - p.getY(i) ** 2) * .14); g.computeVertexNormals(); return g; })();
  const screenM = new T.ShaderMaterial({
    uniforms: { uTime: G.uTime, uNoise: G.uNoise, uWall: G.uWall, uCover: { value: A.img.tvoff }, uShow, uBeat: G.uBeat },
    vertexShader: 'attribute vec4 a;attribute vec4 b;varying vec2 vUv;varying vec4 vA,vB;varying vec3 vN,vE;void main(){vUv=uv;vA=a;vB=b;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(instanceMatrix)*normal);vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uWall,uCover;uniform float uTime,uShow,uBeat;varying vec2 vUv;varying vec4 vA,vB;varying vec3 vN,vE;${NOISE}
    // vA: seed, on, time changed, -   vB: patch of the cover
    vec3 pick(vec2 u,float seed,float t){float k=fract(seed*7.3+floor(t)*.377);vec2 at=(vec2(floor(k*4.),floor(fract(k*17.)*3.))+clamp(u,.015,.985))/vec2(4.,3.);vec3 c=texture2D(uWall,at).rgb;return c*c*.6+c*.5;}
    void main(){vec2 c2=vUv-.5;float rr=max(abs(c2.x)-.36,0.);float ry=max(abs(c2.y)-.36,0.);if(length(vec2(rr,ry))>.14)discard;vec2 u=c2*(1.+dot(c2,c2)*.12)+.5;
      float age=max(0.,uTime-vA.z),t=uTime*.16+vA.x*9.;float kind=fract(vA.x*13.7+floor(t*.5)*.61);vec2 px=vec2(120.,90.);
      float roll=fract(u.y+uTime*.13+vA.x);vec2 v=u;v.x+=(hash(vec2(floor(u.y*46.),floor(uTime*12.)))-.5)*.03*smoothstep(.93,1.,roll);
      vec3 pic=pick(v,vA.x,t);float st=hash(floor(v*px*1.4)+floor(uTime*24.)*vec2(3.1,7.7)+vA.x*50.);
      vec3 bars=clamp(abs(mod(floor(v.x*7.)*vec3(1.,2.,.5)/3.+vec3(0.,.67,.33),1.)*2.-1.)*1.6-.2,0.,1.);
      vec3 col=kind<.62?pic:kind<.80?vec3(st*.62):kind<.92?bars*bars*.55:vec3(.05,.10,.9);
      float cut=smoothstep(.10,.0,fract(t))+smoothstep(.93,1.,fract(t));col=mix(col,vec3(st),clamp(cut,0.,1.)*.8);
      vec3 cov=texture2D(uCover,mix(vB.xy,vB.zw,u)).rgb;float wave=smoothstep(0.,1.,uShow*2.4-vB.x-vB.y*.4);col=mix(col,cov*cov*1.5+cov*.2,wave);
      float line=.72+.28*sin(v.y*px.y*6.2832);vec3 mask=.75+.5*vec3(step(fract(v.x*px.x),.34),step(abs(fract(v.x*px.x)-.5),.17),step(.66,fract(v.x*px.x)));float far=clamp(fwidth(v.y*px.y)*1.6,0.,1.);col*=mix(line*mask,vec3(.82),far);col*=1.-dot(c2,c2)*1.3;
      // off: squeeze to a line, then a dot that lingers
      float on=vA.y;float a=clamp(age*5.,0.,1.);float ln=exp(-abs(c2.y)*mix(4.,140.,a))*exp(-abs(c2.x)*mix(1.,60.,clamp(age*3.-.6,0.,1.)));float off=ln*exp(-age*2.2)*7.*(1.-on);
      float wake=on>.5?smoothstep(0.,.5,age):1.-a;col*=wake*(1.+.6*exp(-age*3.)*on);col+=vec3(.75,.9,1.)*off;
      vec3 N=normalize(vN),E=normalize(vE);vec3 R=reflect(-E,N);float gl=smoothstep(.55,.62,R.y)*smoothstep(.95,.7,R.y)*smoothstep(-.7,.2,R.x)*smoothstep(.8,.3,R.x);col=col*1.45*(1.+uBeat*.5)+vec3(.007,.008,.012)+vec3(.05,.06,.08)*gl+vec3(.05,.06,.09)*pow(1.-max(dot(N,E),0.),3.);
      gl_FragColor=vec4(col,1.);}`,
  });
  S.forEach((o, k) => {
    const list = sets.filter(s => s.k === k), n = list.length, src = o.m, g = src.geometry.clone(); o.m.updateWorldMatrix(true, false);
    const mat = src.material.clone(); mat.roughness = .5; mat.envMapIntensity = 1.0; mat.color.setScalar(.72); const mesh = new T.InstancedMesh(g, mat, n), sm = bend.clone(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), sg = new T.InstancedMesh(sm, screenM, n);
    g.computeBoundingBox(); const bb = new T.Box3().setFromObject(src), low = bb.min.y, half = (bb.max.x - bb.min.x) / 2, ctr = (bb.min.y + bb.max.y) / 2;
    list.forEach((s, i) => {
      q.position.set(s.x, s.y - low * s.s, s.z); if (Math.abs(s.rz) > 1) q.position.y = s.y + half * s.s; q.rotation.set(0, s.ry, s.rz, 'YXZ'); q.scale.setScalar(s.s); q.updateMatrix(); const M = q.matrix.clone(); mesh.setMatrixAt(i, M.clone().multiply(src.matrixWorld));
      const L = new T.Matrix4().makeTranslation(o.sx, o.sy, o.sz).multiply(new T.Matrix4().makeScale(o.sw, o.sh, o.sh)); sg.setMatrixAt(i, M.clone().multiply(L)); s.pos = new T.Vector3(o.sx, o.sy, o.sz).applyMatrix4(M); s.i = i; s.a = a; s.g = sm; a.set([r(), 1, -9, 0], i * 4);
      const w = o.sw * s.s / 2, h = o.sh * s.s / 2, U = x => clamp(x / 11 + .5), Y = y => clamp((y - .1) / 11 * 1.35); s.f ? b.set([.02, .02, .1, .1], i * 4) : b.set([U(s.pos.x - w), Y(s.pos.y - h), U(s.pos.x + w), Y(s.pos.y + h)], i * 4);
    });
    sm.setAttribute('a', new T.InstancedBufferAttribute(a, 4).setUsage(T.DynamicDrawUsage)); sm.setAttribute('b', new T.InstancedBufferAttribute(b, 4)); mesh.frustumCulled = sg.frustumCulled = false; scene.add(mesh, sg); sg.userData.list = list; hit.push(sg); meshes.push(mesh);
  });

  // The big one
  const big = new T.Group(), src = A.m.tv1.mesh, bm = src.clone(); bm.material = src.material.clone(); bm.material.roughness = .42; bm.material.envMapIntensity = 1.2; src.matrixWorld.decompose(bm.position, bm.quaternion, bm.scale); big.add(bm); const K = 7.6, bb = new T.Box3().setFromObject(src); big.scale.setScalar(K); big.position.set(0, 1.36 - bb.min.y * K * 0, -.6); big.position.y = 1.30 - bb.min.y * K; scene.add(big);
  const pm = portalMaterial({ closed: 'vec3(0.)', alpha: 'step(length(max(abs(vUv-.5)-.36,0.)),.14)', body: `vec2 c2=vUv-.5;vec2 u=c2*(1.+dot(c2,c2)*.12)+.5;float ti=uTime*.12;float kk=fract(floor(ti)*.377+.1);vec2 at=(vec2(floor(kk*4.),floor(fract(kk*17.)*3.))+clamp(u,.015,.985))/vec2(4.,3.);vec3 pic=texture2D(uWall,at).rgb;pic=pic*pic*.6+pic*.5;float st=hash(floor(u*vec2(170.,130.))+floor(uTime*24.)*vec2(3.1,7.7));pic=mix(pic,vec3(st*.8),smoothstep(.06,.0,fract(ti)));
    float ln=.78+.22*sin(u.y*130.*6.2832);pic*=mix(ln,.85,clamp(fwidth(u.y*130.)*1.6,0.,1.));pic*=1.-dot(c2,c2)*1.2;c=mix(pic*1.5,next,k);c+=vec3(st)*(1.-k)*k*1.6;` });
  const bs = new T.Mesh(bend, pm); bs.position.set(S[0].sx, S[0].sy, S[0].sz + .003); bs.scale.set(S[0].sw, S[0].sh, S[0].sh); big.add(bs); big.updateMatrixWorld(true); const C = bs.getWorldPosition(new T.Vector3());

  // Title made of glowing pixels
  const neon = new T.MeshStandardMaterial({ color: 0x220008, emissive: 0xff1e3c, emissiveIntensity: 3.2, roughness: .4 }), title = word(A.glyphs, 'TVOFF', neon, { height: 1.9, depth: 14, bevel: 0, space: 4 }); title.position.set(0, rows * rh + .75, -.3); scene.add(title);

  const key = new T.SpotLight(0xaab4ff, 260, 40, .7, .7); key.position.set(-9, 12, 13); key.target.position.set(0, 3, 0); const warm = new T.SpotLight(0xff6a80, 190, 40, .7, .7); warm.position.set(11, 9, 11); warm.target.position.set(0, 3, 0); const glow = new T.PointLight(0x9fb4ff, 26, 16); glow.position.set(0, 3, 4); scene.add(key, key.target, warm, warm.target, glow, new T.HemisphereLight(0x3a3f66, 0x120a14, 1.1));
  const dust = points(env.phone ? 160 : 420, () => [(Math.random() - .5) * 24, Math.random() * 10, (Math.random() - .3) * 16], { size: 2.4, color: 0x9aa6d8, vert: 'p.x+=sin(uTime*.2+rnd.x*30.)*.6;p.y+=sin(uTime*.17+rnd.y*30.)*.5;vA=.16+.2*sin(uTime+rnd.z*20.);s=.4+rnd.w;' }); dust.layers.set(2); scene.add(dust);

  const cam = path([[-.3, 0, 7.4, 26, 0, 5, 0, 42], [0, 0, 3.6, 18.6, 0, 5.0, 0, 42], [.26, -5.6, 1.3, 13.2, .2, 4.9, 0, 46], [.46, 5.4, 2.6, 9.6, -.2, 4.2, 0, 48], [.64, 1.2, C.y + .2, 8, C.x, C.y, 0, 44], [.84, C.x, C.y, C.z + 3.1, C.x, C.y, 0, 42], [1, C.x, C.y, C.z + .1, C.x, C.y, C.z - 8, 42]]);
  const out = document.querySelector('#tvs'); let left = sets.length, party = -1, now = 0;
  const flip = (s, on, at) => { if (s.on === on) return; s.on = on; s.a[s.i * 4 + 1] = on; s.a[s.i * 4 + 2] = at; s.g.attributes.a.needsUpdate = true; left += on ? 1 : -1; };
  return {
    scene, cam, sets, portal: { mesh: bs, from: .56, open: [.72, .86] }, look: { ...LOOK, exp: 1.1, bloom: .85, thr: .95, vig: .6, sat: 1.1, shadow: [.94, .95, 1.1], soft: .3, focus: .5 },
    tap(ray, ndc, fx) {
      if (party >= 0) return; let best, far = 1e9; for (const s of sets) { const b = ray.ray.distanceToPoint(s.pos), d = ray.ray.origin.distanceTo(s.pos); if (b < s.s * .27 && d < far) { far = d; best = s; } } if (!best || !best.on) return;
      flip(best, 0, now); let count = 1; for (const s of sets) { const d = s.pos.distanceTo(best.pos); if (s !== best && s.on && d < 1.9) { flip(s, 0, now + .06 + d * .08); count++; } }
      out.textContent = left ? `${left} still on.` : 'All off. Nice.'; if (!left) party = now + 1.1; return 'click';
    },
    update({ dt, t, p, sound }) {
      now = t; neon.emissiveIntensity = (left ? 3 : .25) * (Math.sin(t * 31) * Math.sin(t * 7.3) > .86 ? .55 : 1) + G.uBeat.value * 1.5;
      if (party >= 0 && t > party) { sets.forEach(s => flip(s, 1, t + s.pos.distanceTo(C) * .12)); party = -2; uShow.value = 0; sound('good', 1); }
      // Every so often the whole wall becomes the cover.
      const loop = (t + 2) % 15, want = party === -2 ? 1 : smooth(4, 6.5, loop) * (1 - smooth(12, 14, loop)); uShow.value += (want - uShow.value) * Math.min(1, dt * 3); if (party === -2 && t > (this.end ??= t + 9)) { party = -1; this.end = undefined; }
      glow.intensity = 8 + 22 * left / sets.length;
    },
    before(rr, c, p) { if (p < .94) mirror.draw(rr, scene, c); },
    post(extra, p) { extra.crt = p > .955 ? smooth(.955, .985, p) * (1 - smooth(.985, 1, p)) : 0; },
  };
}
