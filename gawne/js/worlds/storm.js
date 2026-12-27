// Home: a black chrome G rising out of a storm at sea. Tap anywhere for lightning.
import { T, G, env, NOISE, LOOK, Mirror, portalMaterial, path, solid, shapesOf, rng, unpack, smooth, damp, clamp } from '../engine.js';

const WAVES = `const vec4 W[4]=vec4[4](vec4(.8,.6,.16,.55),vec4(-.5,.86,.24,.34),vec4(.95,-.3,.41,.17),vec4(-.2,-.98,.7,.08));
vec3 wave(vec2 p,float t,float fade,out vec3 n){float h=0.;vec2 d=vec2(0.);for(int i=0;i<4;i++){float f=W[i].z,a=W[i].w*fade;float ph=dot(W[i].xy,p)*f+t*sqrt(f)*1.9;h+=a*sin(ph);d+=a*f*cos(ph)*W[i].xy;}n=normalize(vec3(-d.x,1.,-d.y));return vec3(0.,h,0.);}`;

export function boltGeometry(from, to, r, forks = 4) {
  const pos = [], uv = [];
  const run = (a, b, w, depth) => {
    let pts = [a.clone(), b.clone()], sway = a.distanceTo(b) * .16;
    for (let k = 0; k < 6; k++) { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const m = pts[i - 1].clone().lerp(pts[i], .5); m.x += (r() - .5) * sway; m.z += (r() - .5) * sway * .5; m.y += (r() - .5) * sway * .3; o.push(m, pts[i]); } pts = o; sway *= .52; }
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], s = w * (1 - i / pts.length * .5);
      for (const [dx, dz] of [[s, 0], [0, s]]) { pos.push(p.x - dx, p.y, p.z - dz, p.x + dx, p.y, p.z + dz, q.x + dx, q.y, q.z + dz, p.x - dx, p.y, p.z - dz, q.x + dx, q.y, q.z + dz, q.x - dx, q.y, q.z - dz); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
      if (depth && r() < forks / pts.length) { const e = q.clone().add(new T.Vector3((r() - .5) * 26, -8 - r() * 18, (r() - .5) * 14)); run(q, e, w * .45, depth - 1); }
    }
  };
  run(from, to, .16, 2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g;
}

export default function storm({ stage, A }) {
  const scene = new T.Scene(), r = rng(21), mirror = new Mirror(0, env.low ? .25 : .45);
  const uFlash = { value: 0 }, uFDir = { value: new T.Vector3(0, .4, -1).normalize() };
  scene.fog = new T.FogExp2(0x0b1624, .0045);

  const sky = new T.Mesh(new T.SphereGeometry(600, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { uTime: G.uTime, uNoise: G.uNoise, uFlash, uFDir },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float uTime,uFlash;uniform vec3 uFDir;${NOISE}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec2 q=v.xz/(y+.22);
      float a=fbm(q*.10+uTime*.0035),b=fbm(q*.23-uTime*.005+a*.35);float c=smoothstep(.25,.78,a*.55+b*.55);
      float back=pow(max(dot(v,normalize(vec3(.02,.17,-1.))),0.),9.),core=pow(max(dot(v,normalize(vec3(.02,.2,-1.))),0.),70.);
      vec3 col=mix(vec3(.035,.062,.105),vec3(.006,.011,.022),pow(y,.45))*(.35+1.5*c);
      col+=vec3(.30,.45,.70)*back*(.12+c*.8)+vec3(.8,.93,1.)*core*(.25+c)*.6;
      float f=pow(max(dot(v,uFDir),0.),3.);col+=vec3(.62,.76,1.)*uFlash*(f*2.2*(.15+c*c*1.6)+.05*c);
      gl_FragColor=vec4(col,1.);}`,
  }));
  scene.add(sky);

  // Sea
  const seg = env.phone ? 130 : 190, sg = new T.PlaneGeometry(2, 2, seg, seg); sg.rotateX(-Math.PI / 2);
  { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), 2.4) * 420, 0, Math.sign(z) * Math.pow(Math.abs(z), 2.4) * 420); } }
  const uCam = { value: new T.Vector3() }, uHit = { value: new T.Vector4(0, 0, 0, -9) };
  const sea = new T.Mesh(sg, new T.ShaderMaterial({
    uniforms: { uTime: G.uTime, uNoise: G.uNoise, uFlash, uMir: mirror.tex, uMirM: mirror.mat, uCam, uHit },
    vertexShader: `uniform float uTime;uniform mat4 uMirM;varying vec4 vMir;varying vec3 vW,vN;varying float vH;${WAVES}
    void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;float dist=length(p.xz-cameraPosition.xz);vec3 n;vec3 w=wave(p.xz,uTime,exp(-dist*.006),n);vMir=uMirM*vec4(p,1.);p+=w;vH=w.y;vN=n;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uTime,uFlash;uniform sampler2D uMir;uniform vec4 uHit;varying vec4 vMir;varying vec3 vW,vN;varying float vH;${NOISE}
    void main(){vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
      vec2 a=texture2D(uNoise,vW.xz*.045+uTime*vec2(.012,.02)).gb-.5,b=texture2D(uNoise,vW.xz*.16-uTime*vec2(.03,.014)).gb-.5,c=texture2D(uNoise,vW.xz*.6+uTime*vec2(.05,.06)).gb-.5;
      float near=exp(-dist*.02);vec2 s=(a*1.1+b*.8+c*.55*near);
      float hd=length(vW.xz-uHit.xy),ht=uTime-uHit.w;s+=normalize(vW.xz-uHit.xy+.001)*sin(hd*3.-ht*14.)*exp(-ht*1.6)*smoothstep(ht*9.+1.,ht*9.-2.,hd)*.35;
      vec3 N=normalize(vN+vec3(s.x,0.,s.y));
      float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);
      vec2 m=vMir.xy/vMir.w+N.xz*vec2(.055,.10);vec3 refl=texture2D(uMir,clamp(m,.002,.998)).rgb;
      vec3 L=normalize(vec3(.02,.2,-1.)),H=normalize(L+V);float sp=pow(max(dot(N,H),0.),260.)*3.+pow(max(dot(N,H),0.),30.)*.12;
      vec3 deep=mix(vec3(.002,.008,.014),vec3(.012,.05,.07),smoothstep(-.7,1.1,vH));
      vec3 col=deep+refl*(F*.95+.05)+vec3(.65,.82,1.)*sp;
      float foam=smoothstep(.62,.95,fbm(vW.xz*.22+N.xz*.2)+vH*.28)*near;float ring=smoothstep(12.,4.,length(vW.xz*vec2(.72,1.1)))*smoothstep(.35,.7,fbm(vW.xz*.3+uTime*.02));
      col+=vec3(.20,.27,.34)*(foam*.45+ring*.55)*(1.+uFlash*4.);col+=vec3(.5,.65,.9)*uFlash*.06;
      float fog=1.-exp(-dist*.0062);vec3 hz=mix(vec3(.03,.055,.095),vec3(.22,.33,.5),pow(max(dot(-V,normalize(vec3(.02,0.,-1.))),0.),10.));
      gl_FragColor=vec4(mix(col,hz*(1.+uFlash*.8),fog*fog),1.);}`,
  }));
  scene.add(sea); mirror.hide.push(sea);

  // Studio-style reflections so the chrome has something to show.
  scene.environment = stage.studio([[0, 14, -26, 34, 16, 0xa9c8ff, 5], [-26, 8, 4, 8, 26, 0x6f9bd8, 3.2], [26, 10, 8, 5, 26, 0xdbe8ff, 5], [0, 26, 10, 26, 6, 0x8fb2e6, 2.2], [14, 3, 26, 18, 2, 0xff2a2a, 2.2], [-6, 20, 40, 60, 5, 0x9db9e6, 1.6], [10, 9, 44, 50, 3, 0x5f7fae, 1.5], [0, -6, 40, 90, 8, 0x1d2c44, 1]], 0x02060a, 0x0c1624);

  // The G, traced from the real logo.
  const k = 31 / 430, g = solid(shapesOf(A.paths.g), { depth: 74, bevel: 9, seg: 3, curve: 4 }); g.translate(-750, 477, -37); g.scale(k, k, k);
  const wet = tileNormal(); wet.repeat.set(.012, .006);
  const chrome = new T.MeshPhysicalMaterial({ color: 0x2a313c, metalness: 1, roughness: .2, normalMap: wet, normalScale: new T.Vector2(.28, .28), clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.7 });
  const mono = new T.Mesh(g, chrome); mono.position.y = -2.2; scene.add(mono);

  // Rocks around its feet.
  const rock = { geometry: unpack(A.m.rocks.mesh), material: A.m.rocks.mesh.material.clone() }; rock.material.color.set(0x55606c); rock.material.roughness = .5; rock.material.envMapIntensity = .5;
  for (const [x, z, s, ry, y] of [[-8, 4, 1.7, .3, -.7], [8.5, 3.5, 1.5, 2.2, -.8], [1, 5.6, 1.1, 4, -1], [-13, -2, 1.5, 1.2, -1.1], [14, -3, 1.9, 5, -1.1], [-3, -5, 2, 3.4, -.8], [24, -16, 3.2, 1, -1.4], [-28, -20, 3.6, 2.4, -1.4]]) { const m = new T.Mesh(rock.geometry, rock.material); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = ry; scene.add(m); }

  // Signature, traced from the real one.
  const sg2 = solid(shapesOf(A.paths.sig), { depth: 16, bevel: 3, seg: 1, curve: 2 }); sg2.translate(-562, 210, -8); const sk = 21 / 1125; sg2.scale(sk, sk, sk);
  const sigMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfeaff, emissiveIntensity: .9, roughness: .3, metalness: 0 }), sig = new T.Mesh(sg2, sigMat); sig.position.set(0, 4.4, 15); scene.add(sig);

  const back = new T.DirectionalLight(0xbfd6ff, 3.2); back.position.set(6, 30, -60); scene.add(back);
  const flash = new T.PointLight(0xcfe0ff, 0, 160, 1.2); flash.position.set(0, 34, 6); scene.add(flash, new T.AmbientLight(0x24344c, .8));
  const red = new T.PointLight(0xff2030, 60, 40, 1.6); red.position.set(-16, 3, 12); scene.add(red);

  // Rain: streaks that wrap around the camera.
  const N = env.phone ? 1400 : 2600, rp = new Float32Array(N * 6), re = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = r(), y = r(), z = r(); rp.set([x, y, z, x, y, z], i * 6); re.set([0, 1], i * 2); }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); rg.setAttribute('e', new T.BufferAttribute(re, 1));
  const rain = new T.LineSegments(rg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: G.uTime, uFlash },
    vertexShader: `attribute float e;uniform float uTime;varying float a;void main(){vec3 S=vec3(46.,30.,46.);vec3 p=position*S;p.y-=uTime*(34.+position.x*16.);p.x-=uTime*5.;vec3 c=cameraPosition;p=mod(p-c+S*.5,S)-S*.5;a=smoothstep(23.,6.,length(p))*(1.-e*.9);p+=c;p.y+=e*1.15;p.x+=e*.16;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying float a;uniform float uFlash;void main(){gl_FragColor=vec4(vec3(.55,.7,.95)*(1.+uFlash*3.),a*.34);}',
  })); rain.frustumCulled = false; rain.layers.set(2); scene.add(rain);

  // Lightning
  const bm = new T.MeshBasicMaterial({ color: new T.Color(9, 11, 16), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), bolt = new T.Mesh(new T.BufferGeometry(), bm); bolt.frustumCulled = false; bolt.visible = false; scene.add(bolt);
  let hitAt = -9, power = 0, next = 2.5, now = 0;
  function strike(x, y, z, pw = 1) {
    bolt.geometry.dispose(); bolt.geometry = boltGeometry(new T.Vector3(x + (Math.random() - .5) * 30, 95, z - 10 - Math.random() * 12), new T.Vector3(x, y, z), Math.random);
    hitAt = now; power = pw; bolt.visible = true; flash.position.set(x, y + 4, z + 4); uFDir.value.set(x, 45, z - 60).normalize(); if (y < 1) uHit.value.set(x, z, 0, G.uTime.value);
  }

  // The way in: the opening inside the G.
  const pm = portalMaterial({ closed: 'vec3(.010,.018,.03)+vec3(.35,.02,.03)*pow(fbm(vUv*vec2(1.1,.7)+uTime*vec2(.01,.03)),3.)*2.2' });
  const px = (660 + 905) / 2, py = (112 + 372) / 2, gate = new T.Mesh(new T.PlaneGeometry(245 * k, 262 * k), pm); gate.position.set((px - 750) * k, (477 - py) * k - 2.2, -1.2); scene.add(gate); mirror.hide.push(gate);
  const cx = (738 - 750) * k, cy = (477 - 185) * k - 2.2;

  const cam = path([[-.3, 0, 9, 84, 0, 13, 0, 34], [0, 0, 5.4, 64, 0, 13.2, 0, 34], [.3, -17, 3.2, 44, 1, 12.5, 0, 38], [.56, 13, 2.3, 27, -1, 13, 0, 46], [.8, 5, 15, 17, cx, cy, -2, 44], [.93, cx, cy, 6, cx, cy, -6, 42], [1, cx, cy, -.9, cx, cy, -14, 42]]);
  return {
    scene, cam, portal: { mesh: gate, from: .5, open: [.56, .78] }, look: { ...LOOK, exp: 1.15, bloom: .85, thr: .95, vig: .55, sat: .95, shadow: [.92, .98, 1.1], high: [1, 1.01, 1.03], soft: .5, focus: .5 },
    tap(ray, ndc) {
      const hit = ray.intersectObject(mono)[0]; if (hit) return strike(hit.point.x, hit.point.y, hit.point.z, 1.2), 'thunder';
      const d = ray.ray.direction, o = ray.ray.origin; if (d.y < -.004) { const t = -o.y / d.y; strike(o.x + d.x * Math.min(t, 120), 0, o.z + d.z * Math.min(t, 120)); } else { const t = clamp((o.z + 4) / -d.z, 10, 90); strike(o.x + d.x * t, Math.max(0, o.y + d.y * t), o.z + d.z * t); } return 'thunder';
    },
    update({ dt, p, cam: c, idle, sound }) {
      now += dt; next -= dt; if (next < 0 && p < .85 && p > -.05) { next = 7 + Math.random() * 6; if (!env.calm) { const s = Math.random() < .5; strike(s ? (Math.random() - .5) * 8 : (Math.random() < .5 ? -1 : 1) * (34 + Math.random() * 40), s ? 28.6 : 0, s ? 0 : -40 - Math.random() * 40, .8); sound?.('thunder', .5); } }
      const a = now - hitAt, fl = a < .7 ? power * Math.max(0, (1 - a / .7)) * (env.calm ? .4 : (.55 + .45 * Math.sign(Math.sin(a * 55) + .3))) : 0;
      uFlash.value = fl; flash.intensity = fl * 2600; bm.opacity = clamp(fl * 1.4); bolt.visible = a < .5;
      sig.position.y = 4.4 + Math.sin(now * .7) * .16; const slim = innerWidth / innerHeight < .85; sig.scale.setScalar(slim ? .84 : 1); sig.position.x = slim ? -5 * clamp(p / .3) : 0; sigMat.emissiveIntensity = .85 + fl * 1.5 + G.uBeat.value * .5; sig.visible = p < .62;
      sigMat.transparent = p > .3; sigMat.opacity = 1 - smooth(.42, .56, p); red.intensity = 60 + G.uBeat.value * 90;
      sea.position.set(Math.round(c.position.x / 4) * 4, 0, Math.round(c.position.z / 4) * 4); 
    },
    before(r, c, p) { if (p < .9) mirror.draw(r, scene, c); },
  };
  function tileNormal() { const t = new T.DataTexture(new Uint8Array(G.uNoise.value.image.data).map((v, i, a) => i % 4 === 0 ? a[i + 1] : i % 4 === 1 ? a[i + 1] : i % 4 === 2 ? 235 : 255), 256, 256); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
}
