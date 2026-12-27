// King Kong: a city above the clouds at golden hour. The name is part of the skyline.
import { T, G, env, NOISE, LOOK, portalMaterial, path, word, rng, smooth, clamp } from '../engine.js';

const SEA = -34, SUN = new T.Vector3(-.52, .2, -.9).normalize(), CLOUD = `
uniform vec3 uSun;
vec3 air(vec3 v){float y=max(v.y,0.),s=max(dot(v,uSun),0.);vec3 c=mix(vec3(1.05,.50,.24),vec3(.60,.30,.36),smoothstep(0.,.16,y));c=mix(c,vec3(.13,.17,.38),smoothstep(.08,.7,y));c+=vec3(1.4,.55,.16)*pow(s,7.)*.65+vec3(2.6,1.35,.5)*pow(s,60.)*.5;return c;}`;
export default function kong({ stage, A }) {
  const scene = new T.Scene(), r = rng(21), uSun = { value: SUN }, uShock = { value: 9 };
  scene.environment = stage.studio([[-40, 9, -80, 30, 14, 0xffa04a, 22], [-20, 6, 60, 80, 20, 0xffb98a, 1.5], [50, 20, 20, 30, 40, 0xff8f6a, 1.6], [0, 60, 0, 60, 60, 0x5a6cc0, 1.0]], 0xb0563a, 0x34427a);

  const sky = new T.Mesh(new T.SphereGeometry(900, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uTime: G.uTime, uNoise: G.uNoise, uSun }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float uTime;${NOISE}${CLOUD}void main(){vec3 v=normalize(d);vec3 c=air(v);float s=dot(v,uSun);c+=vec3(9.,5.6,2.6)*smoothstep(.9988,.99955,s);
    float h=max(v.y,.01);vec2 p=v.xz/(h+.12);float w=smoothstep(.50,.80,fbm(p*vec2(.05,.16)+uTime*.0015))*smoothstep(.02,.16,v.y);c=mix(c,vec3(1.5,.62,.34)*(.7+pow(max(s,0.),4.)*1.6),w*.65);gl_FragColor=vec4(c,1.);}` })); scene.add(sky);

  // Clouds: one rolling surface with a few thin layers on top, so towers sink into them softly.
  const cm = (k, n) => new T.ShaderMaterial({
    transparent: k > 0, depthWrite: k === 0, uniforms: { uTime: G.uTime, uNoise: G.uNoise, uSun, uK: { value: k / n }, uShock },
    vertexShader: `uniform float uTime,uK,uShock;varying vec3 vW;${NOISE}void main(){vec3 p=position;float R=length(p.xz);float h=fbm(p.xz*.0022+uTime*.0011);p.y+=(h-.5)*46.*smoothstep(10.,90.,R)+uK*7.5;p.y+=sin(clamp((R-uShock*70.)*.16,-3.14,3.14))*6.*exp(-uShock*.9)*step(uShock,5.);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uTime,uK;varying vec3 vW;${NOISE}${CLOUD}
    float D(vec2 p){return fbm(p*.0095+uTime*.0021)*.62+fbm(p*.031-uTime*.0032)*.38;}
    void main(){vec2 p=vW.xz;float d=D(p),e=D(p+uSun.xz*9.);float a=uK>0.?smoothstep(uK*.42+.30,uK*.42+.46,d):1.;if(a<.01)discard;
      float lit=clamp(.5+(d-e)*5.5+(d-.5)*1.5+uK*.22,0.,1.3);vec3 V=normalize(vW-cameraPosition);float s=max(dot(V,uSun),0.);
      vec3 c=mix(vec3(.27,.155,.27),vec3(1.12,.56,.36),lit);c+=vec3(1.7,.72,.26)*pow(s,5.)*(.25+lit*.6);c+=vec3(.5,.2,.1)*uK*lit;
      float dist=length(vW-cameraPosition);c=mix(c,air(vec3(V.x,.015,V.z)),smoothstep(120.,620.,dist));gl_FragColor=vec4(c,a*(uK>0.?.8:1.));}`,
  });
  const n = env.phone ? 3 : 6, sea = new T.PlaneGeometry(1300, 1300, 150, 150).rotateX(-Math.PI / 2);
  for (let k = 0; k <= n; k++) { const m = new T.Mesh(sea, cm(k, n)); m.position.y = SEA; m.frustumCulled = false; m.renderOrder = k; const v = m.material.vertexShader; m.material.vertexShader = v.replace('vW=p;', `p.y+=${SEA.toFixed(1)};vW=p;`); m.position.y = 0; scene.add(m); }

  // Buildings: glass, stone and lit windows from one material.
  const facade = (o, kind) => { const m = new T.MeshStandardMaterial(o); m.onBeforeCompile = s => { s.uniforms.uNoise = G.uNoise; s.uniforms.uTime = G.uTime; s.uniforms.uSun = uSun; s.uniforms.uBeat = G.uBeat;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP,wN;varying float wI;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 w4=vec4(position,1.);vec3 n4=normal;wI=0.;
      #ifdef USE_INSTANCING
      w4=instanceMatrix*w4;n4=mat3(instanceMatrix)*(n4/vec3(dot(instanceMatrix[0],instanceMatrix[0]),dot(instanceMatrix[1],instanceMatrix[1]),dot(instanceMatrix[2],instanceMatrix[2])));wI=fract(instanceMatrix[3].x*.173+instanceMatrix[3].z*.311);
      #endif
      wP=(modelMatrix*w4).xyz;wN=normalize(mat3(modelMatrix)*n4);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP,wN;varying float wI;uniform float uTime,uBeat;float gLit;vec3 gCol;${NOISE}${CLOUD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 aN=abs(wN);float wall=step(aN.y,.5);vec2 st=vec2(aN.x>aN.z?wP.z:wP.x,wP.y);vec2 cell=${kind ? 'vec2(.95,1.25)' : 'mix(vec2(.8,1.2),vec2(1.5,1.1),step(.5,wI))'};
      vec2 g=st/cell,id=floor(g),f=fract(g);vec2 fw=fwidth(g);float aa=clamp(max(fw.x,fw.y)*2.2,0.,1.);
      float win=smoothstep(.12-fw.x,.12+fw.x,f.x)*smoothstep(.88+fw.x,.88-fw.x,f.x)*smoothstep(.16-fw.y,.16+fw.y,f.y)*smoothstep(.86+fw.y,.86-fw.y,f.y);win=mix(win,.54,aa)*wall;
      float hs=hash(id+wI*91.+floor(aN.x+.5)*17.);gLit=step(${kind === 2 ? '.86' : '.76'},hs)*win*(1.-aa*.6);gCol=mix(vec3(1.,.55,.22),vec3(1.,.80,.52),fract(hs*7.));
      vec3 stone=mix(vec3(.20,.13,.12),vec3(.09,.085,.12),wI);${kind === 1 ? 'stone=vec3(.16,.09,.075);' : kind === 2 ? 'stone=vec3(.95,.50,.22);' : ''}diffuseColor.rgb=mix(stone*(.8+.4*n2(wP.xy*.05+wP.z*.03)),${kind === 2 ? 'vec3(.16,.06,.025)' : 'vec3(.035,.035,.055)'},win);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(${kind === 2 ? '.34' : '.72'},.10+.12*hs,win);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=mix(${kind === 2 ? '.75' : '.0'},.88,win);`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=gCol*gCol*gLit*(1.5+uBeat*2.5);`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      {vec3 V=normalize(wP-cameraPosition);float dist=length(wP-cameraPosition);float mist=smoothstep(9.,-3.,wP.y-(${SEA.toFixed(1)})-(fbm(wP.xz*.012+uTime*.002)-.5)*26.);vec3 cc=vec3(.86,.42,.32)+vec3(1.1,.45,.15)*pow(max(dot(V,uSun),0.),5.)*.5;gl_FragColor.rgb=mix(gl_FragColor.rgb,air(vec3(V.x,.02,V.z)),1.-exp(-dist*dist*.0000075));gl_FragColor.rgb=mix(gl_FragColor.rgb,cc,mist);}`); }; m.customProgramCacheKey = () => 'f' + kind; return m; };
  const glass = facade({ envMapIntensity: 1.5 }, 0), deco = facade({ envMapIntensity: 1.3 }, 1), brass = facade({ envMapIntensity: 1.5 }, 2);

  const tiers = [[1, 1, 1], [.8, .8, 1.16], [.56, .56, 1.28], [.2, .2, 1.42]], kinds = [1, 2, 3, 4].map(k => T.mergeGeometries(tiers.slice(0, k).map(([w, d, h]) => { const b = new T.BoxGeometry(w, h, d); b.translate(0, h / 2 - .5, 0); return b; })));
  const put = [[], [], [], []], q = new T.Object3D(); let guard = 0, total = env.phone ? 210 : 420, c = 0;
  while (c < total && guard++ < 9000) { const a = r() * 6.2832, R = 34 + Math.pow(r(), .75) * 330, x = Math.sin(a) * R, z = Math.cos(a) * R; if (z < 0 && z > -90 && Math.abs(x) < 95 && R < 130) continue; if (Math.abs(x) < 26 && z > 0 && z < 96) continue; if (x > 10 && x < 62 && z > 8 && z < 52) continue;
    const top = R < 60 ? -22 + r() * 12 : -20 + Math.pow(r(), 2.4) * (R > 130 ? 40 : 18), w = 9 + r() * 12, h = top - SEA + 30; q.position.set(x, top - h / 2, z); q.rotation.y = 0; q.scale.set(w, h * .8, 9 + r() * 12); q.updateMatrix(); put[r() * 4 | 0].push(q.matrix.clone()); c++; }
  put.forEach((l, k) => { const m = new T.InstancedMesh(kinds[k], glass, l.length); l.forEach((e, i) => m.setMatrixAt(i, e)); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });

  // The tower he stands on.
  const gold = new T.MeshStandardMaterial({ color: 0xffc070, metalness: 1, roughness: .26, envMapIntensity: 1.4 });
  for (const [w, top, h] of [[17, 0, 4], [21, -4, 9], [26, -13, 12], [33, -25, 40]]) { const m = new T.Mesh(new T.BoxGeometry(w, h, w), deco); m.position.y = top - h / 2; m.receiveShadow = m.castShadow = true; scene.add(m); const t = new T.Mesh(new T.BoxGeometry(w + .8, .5, w + .8), gold); t.position.y = top - .24; t.receiveShadow = true; scene.add(t);
    const f = new T.InstancedMesh(new T.BoxGeometry(.5, h, .5), gold, 20); for (let i = 0; i < 20; i++) { const s = i / 5 | 0, k = (i % 5 - 2) * w / 5; q.position.set(s % 2 ? (s - 2) * (w / 2 + .1) : k, top - h / 2, s % 2 ? k : (s - 1) * (w / 2 + .1)); q.rotation.set(0, 0, 0); q.scale.set(1, 1, 1); q.updateMatrix(); f.setMatrixAt(i, q.matrix); } scene.add(f); }
  const lamp = new T.MeshBasicMaterial({ color: 0xff2a10 }), beacons = []; for (const [x, z] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { const m = new T.Mesh(new T.SphereGeometry(.22, 10, 8), lamp); m.position.set(x, .35, z); scene.add(m); beacons.push(m); }

  // KING KONG as skyscrapers, with him in the gap between the words.
  const name = word(A.glyphs, 'KINGKONG', brass, { height: 34, depth: 34, bevel: 1.2, seg: 1 }), L = name.children;
  L.forEach((m, i) => { m.castShadow = false; });
  const left = L.slice(0, 4), right = L.slice(4), lay = narrow => { [left, right].forEach((w, s) => { const box = w.map(m => { m.geometry.boundingBox || m.geometry.computeBoundingBox(); return [m.userData.x + m.geometry.boundingBox.min.x, m.userData.x + m.geometry.boundingBox.max.x]; }), a = box[0][0], b = box[3][1], mid = (a + b) / 2, wide = b - a; w.forEach(m => { if (narrow) m.position.set(m.userData.x - mid, s ? -26 : 7, s ? -44 : -62); else m.position.set(m.userData.x - mid + (s ? 1 : -1) * (wide / 2 + 9.5), -26, -52); }); }); };
  lay(false); scene.add(name); let narrow = false;

  // Him
  const ape = A.m.kong.g.scene; ape.scale.multiplyScalar(8.6); ape.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.material.envMapIntensity = 1.25; o.material.roughness = Math.min(.8, o.material.roughness); } }); scene.add(ape);
  const mix = new T.AnimationMixer(ape), act = mix.clipAction(A.m.kong.g.animations[0]); act.play(); let rage = 0;
  const sun = new T.DirectionalLight(0xffa860, 8.5); sun.position.copy(SUN).multiplyScalar(90).add(new T.Vector3(0, 18, 0)); sun.castShadow = true; sun.shadow.mapSize.set(env.phone ? 1024 : 2048, env.phone ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 10, far: 180 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
  const fill = new T.DirectionalLight(0xffa684, 4.2); fill.position.set(22, 14, 40); const cool = new T.DirectionalLight(0x8fa6ff, 1.8); cool.position.set(-30, 30, 20); scene.add(sun, fill, cool, new T.HemisphereLight(0x8b93d8, 0xc0603c, .9));

  // Little red biplanes
  const red = new T.MeshStandardMaterial({ color: 0xc01a16, roughness: .35, metalness: .2 }), dark = new T.MeshStandardMaterial({ color: 0x20140f, roughness: .6 }), box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z), body = new T.CylinderGeometry(.42, .14, 4.4, 12).rotateX(-Math.PI / 2).translate(0, 0, -.6);
  const pg = T.mergeGeometries([body.toNonIndexed(), box(6.4, .1, 1.05, 0, .95, .5).toNonIndexed(), box(5.8, .1, 1, 0, -.35, .35).toNonIndexed(), box(2, .08, .6, 0, .1, -2.6).toNonIndexed(), box(.08, .9, .6, 0, .5, -2.6).toNonIndexed()]), sg = T.mergeGeometries([[-2.4, .9], [2.4, .9], [-1, .9], [1, .9]].map(([x]) => box(.07, 1.3, .07, x, .3, .8)).concat([box(.36, .36, .4, 0, 0, 1.75), box(.5, .3, .8, 0, .42, -.2)]));
  const propM = new T.MeshBasicMaterial({ color: 0xffe0c0, transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false }), planes = Array.from({ length: 4 }, (_, i) => { const g = new T.Group(); g.add(new T.Mesh(pg, red), new T.Mesh(sg, dark)); const d = new T.Mesh(new T.CircleGeometry(1.15, 24), propM); d.position.z = 1.98; g.add(d); scene.add(g); return Object.assign(g, { a: i * 1.7, R: [15, 18, 52, 64][i], y: [17, 21, 9, 16][i], w: .34 - i * .03 }); });

  // Roar: a ring through the air.
  const wave = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 n,e;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,e;uniform float k;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),6.);gl_FragColor=vec4(vec3(1.,.62,.32)*f*k*1.6,1.);}' })); wave.position.y = 13; scene.add(wave);

  // The billboard that becomes the next world.
  const B = new T.Vector3(46, 8, 30), BN = new T.Vector3(-.96, 0, -.28).normalize(), bill = new T.Group(); bill.position.copy(B); bill.lookAt(B.clone().add(BN)); scene.add(bill);
  const pm = portalMaterial({ closed: 'vec3(0.)', body: `vec2 px=vec2(150.,90.);vec2 u=(floor(vUv*px)+.5)/px;float ti=floor(uTime*.7);vec2 cl=vec2(mod(ti,4.),mod(floor(ti/4.),3.));vec2 at=(cl+clamp(u*vec2(1.,1.),.01,.99))/vec2(4.,3.);vec3 pic=texture2D(uWall,at).rgb;pic=pic*pic*1.8;float st=hash(u*91.+fract(uTime)*7.);float sw=smoothstep(.0,.16,fract(uTime*.7));pic=mix(vec3(st)*.9,pic,sw);
    vec2 f=fract(vUv*px)-.5;float led=smoothstep(.62,.25,length(f)*1.1);float far=smoothstep(.35,1.1,max(fwidth(vUv.x*px.x),fwidth(vUv.y*px.y)));pic*=mix(led*1.7,1.,far);float roll=smoothstep(.0,.05,abs(fract(vUv.y+uTime*.22)-.5)-.02);pic*=.75+.25*roll;float tear=(1.-k)*k*4.;c=mix(pic*1.5,next,k)+vec3(st)*tear*.35;` });
  const face = new T.Mesh(new T.PlaneGeometry(24, 14), pm); bill.add(face); const fr = new T.MeshStandardMaterial({ color: 0x17120f, metalness: .8, roughness: .4 });
  for (const [w, h, x, y] of [[25.2, .6, 0, 7.3], [25.2, .6, 0, -7.3], [.6, 15.2, -12.3, 0], [.6, 15.2, 12.3, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, h, 1), fr); m.position.set(x, y, -.1); bill.add(m); }
  { const bk = new T.Mesh(new T.BoxGeometry(24.6, 14.4, .5), fr); bk.position.z = -.8; bill.add(bk); for (const x of [-7, 7]) { const m = new T.Mesh(new T.BoxGeometry(1, 16, 1), fr); m.position.set(x, -14, -2); bill.add(m); } const b = new T.Mesh(new T.BoxGeometry(30, 50, 16), deco); b.position.set(0, -39, -4); bill.add(b); }
  const at = d => B.clone().addScaledVector(BN, d), e1 = at(17), e2 = at(.1), e3 = at(-20);

  const cam = path([[-.3, 30, 40, 120, 0, -6, -30, 40], [0, 6, 17, 76, 0, 3, -30, 42], [.24, -13, -1, 30, .5, 9.5, -4, 44], [.44, 6, 7.5, 27, 0, 10.5, -4, 44], [.62, 14, 13, 28, 30, 9, 26, 46], [.8, e1.x, e1.y + .6, e1.z, B.x, B.y, B.z, 46], [.9, ...at(8).toArray(), B.x, B.y, B.z, 44], [1, ...e2.toArray(), ...e3.toArray(), 42]]);
  return {
    scene, cam, portal: { mesh: face, from: .58, open: [.76, .9] }, look: { ...LOOK, exp: .92, bloom: .6, thr: 1.25, vig: .45, sat: 1.12, shadow: [1.03, .97, 1.06], high: [1.03, 1, .95], soft: .25, focus: .5 },
    tap(ray, ndc, fx) { rage = 1; act.time = .9; uShock.value = 0; fx.kick(.9); return 'roar'; },
    frame(c, p, a) { const n = a < .85; if (n !== narrow) { narrow = n; lay(n); } },
    update({ dt, t }) {
      rage = Math.max(0, rage - dt * .28); mix.update(dt * (1 + rage * 1.1 + G.uBeat.value * .3)); uShock.value += dt; const s = uShock.value; wave.visible = s < 1.6; wave.scale.setScalar(2 + s * 62); wave.material.uniforms.k.value = Math.max(0, 1 - s / 1.6);
      lamp.color.setRGB(3.5, .3, .1).multiplyScalar(.25 + .75 * (Math.sin(t * 3) > .2 ? 1 : 0));
      for (const g of planes) { g.a += dt * g.w * (1 + rage * .5); const hit = Math.max(0, 1 - Math.abs(s - g.R / 62) * 2.2) * (s < 2 ? 1 : 0), R = g.R + hit * 7, x = Math.sin(g.a) * R, z = Math.cos(g.a) * R; g.position.set(x, g.y + Math.sin(t * .8 + g.R) * 1.2 - hit * 3, z); g.rotation.set(0, g.a + Math.PI / 2, 0); g.rotateZ(-.42 + hit * 1.6 + Math.sin(t * 1.3 + g.R) * .08); }
    },
  };
}
