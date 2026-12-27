// Iceman: a football stadium frozen solid, with the bear out on the ice.
import { T, G, env, NOISE, LOOK, Mirror, portalMaterial, path, word, points, rng, smooth, clamp, solid, shapesOf } from '../engine.js';

const GOAL = -46, BAR = 5, HALF = 5.2, TOP = 21;
export default function ice({ stage, A }) {
  const scene = new T.Scene(), r = rng(9), mirror = new Mirror(0, env.low ? .25 : .4); scene.fog = new T.Fog(0x0b2140, 40, 170);
  scene.environment = stage.studio([[-30, 26, 10, 22, 8, 0xe6f4ff, 9], [30, 26, 10, 22, 8, 0xe6f4ff, 9], [-30, 24, -30, 20, 8, 0xcfe6ff, 8], [30, 24, -30, 20, 8, 0xcfe6ff, 8], [0, 2, 40, 70, 6, 0x2f7fd0, 1.6], [0, 40, 0, 30, 30, 0x4aa0ff, .8]], 0x0a2a4c, 0x081428);

  const sky = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uTime: G.uTime, uNoise: G.uNoise }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float uTime;${NOISE}void main(){vec3 v=normalize(d);float y=max(v.y,0.);float c=fbm(v.xz/(y+.3)*.16+uTime*.004);vec3 col=mix(vec3(.05,.15,.30),vec3(.004,.010,.028),pow(y,.42));col+=vec3(.10,.22,.38)*c*c*exp(-y*2.6);gl_FragColor=vec4(col,1.);}` })); scene.add(sky);

  // Field markings, drawn once and frozen under the ice.
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 2048; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 2048); g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = 12; g.strokeRect(40, 40, 944, 1968);
  for (let i = 0; i <= 20; i++) { const y = 200 + i * 82.4; g.fillRect(40, y - 3, 944, i % 2 ? 4 : 7); for (let k = 0; k < 4; k++) if (i < 20) { g.fillRect(360, y + 16.5 * (k + 1), 18, 4); g.fillRect(646, y + 16.5 * (k + 1), 18, 4); } }
  g.font = '74px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 9; i++) { const n = (i <= 5 ? i : 10 - i) * 10, y = 200 + i * 164.8; for (const [x, a] of [[150, Math.PI / 2], [874, -Math.PI / 2]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillText(String(n).split('').join('  '), 0, 4); g.restore(); } }
  g.save(); g.translate(512, 1024); g.scale(.62, .62); g.translate(-750, -262); g.fillStyle = '#000'; g.fillRect(560, 10, 380, 480); g.fillStyle = '#fff'; g.fill(new Path2D(A.paths.g)); g.restore();
  g.font = '150px Anton'; for (const y of [122, 1930]) { g.save(); g.translate(512, y); if (y < 500) g.rotate(Math.PI); g.fillText('GAWNE', 0, 8); g.restore(); }
  const field = new T.CanvasTexture(cv); field.anisotropy = 8;

  const ground = new T.Mesh(new T.PlaneGeometry(130, 190), new T.ShaderMaterial({
    uniforms: { uTime: G.uTime, uNoise: G.uNoise, uField: { value: field }, uMir: mirror.tex, uMirM: mirror.mat, uBeat: G.uBeat },
    vertexShader: 'uniform mat4 uMirM;varying vec4 vMir;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vMir=uMirM*w;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uField,uMir;uniform float uTime,uBeat;varying vec4 vMir;varying vec3 vW;${NOISE}
    float mark(vec2 p){vec2 u=vec2(p.x/56.+.5,.5-p.y/108.);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return 0.;return texture2D(uField,u).r;}
    float crack(vec2 p){float a=abs(fbm(p*.018)-.5),b=abs(fbm(p*.05+.4)-.52);return smoothstep(.012,.0,a)+smoothstep(.008,.0,b)*.6;}
    void main(){vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;vec3 R=refract(-V,vec3(0.,1.,0.),.76);vec2 q=p+R.xz/max(-R.y,.2)*.5,q2=p+R.xz/max(-R.y,.2)*1.4;
      vec3 nn=texture2D(uNoise,p*.21).rgb-.5,n3=texture2D(uNoise,p*1.3).rgb-.5;vec2 s=nn.gb*.10+n3.gb*.06;
      float frost=smoothstep(.42,.72,fbm(p*.04));float F=.04+.96*pow(1.-max(V.y,0.),5.);
      vec3 deep=mix(vec3(.004,.05,.13),vec3(.02,.17,.32),fbm(q2*.03));deep+=vec3(.10,.35,.55)*crack(q2)*.55+vec3(.35,.65,.85)*crack(q)*.5;
      float m=mark(q);deep=mix(deep,vec3(.62,.86,1.),m*.72*(.75+.25*n2(q*.3)));
      vec3 refl=texture2D(uMir,clamp(vMir.xy/vMir.w+s*.35,.002,.998)).rgb;
      vec3 snow=vec3(.42,.56,.72)*(.75+.5*n2(p*.9));float d=smoothstep(.55,.9,frost*fbm(p*.13+.2)*1.7);
      vec3 col=deep*(1.-F)+refl*(F*.9+.10)*(1.-d*.8);col=mix(col,snow,d*.45);
      float sp=pow(texture2D(uNoise,p*2.3).a,60.)*pow(max(0.,sin(uTime*2.+p.x*9.)),4.);col+=sp*2.*exp(-length(cameraPosition-vW)*.08);
      float dist=length(cameraPosition-vW);col=mix(col,vec3(.05,.15,.29),smoothstep(50.,150.,dist));gl_FragColor=vec4(col,1.);}`,
  })); ground.rotation.x = -Math.PI / 2; scene.add(ground); mirror.hide.push(ground);

  // The bowl. Seats, people and their phones are all drawn by one shader.
  const prof = [[1, 0], [1.02, 2.4], [1.12, 2.6], [1.55, 14], [1.56, 17], [1.62, 17.2], [2.15, 38], [2.17, 41], [2.3, 41]].map(a => new T.Vector2(...a)), bowl = new T.LatheGeometry(prof, 120);
  const uCheer = { value: 0 }, stands = new T.Mesh(bowl, new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { uTime: G.uTime, uNoise: G.uNoise, uCheer, uBeat: G.uBeat },
    vertexShader: 'varying vec3 vW,vP;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float uTime,uCheer,uBeat;varying vec3 vW,vP;${NOISE}
    void main(){float an=atan(vP.z,vP.x)/6.28318*760.,h=vP.y;float seat=step(2.6,h)*(1.-step(14.,h)*step(h,17.3))*(1.-step(38.,h));
      float row=h*1.25;vec2 c=floor(vec2(an,row)),f=fract(vec2(an,row));float k=hash(c),k2=hash(c+7.3);
      float bob=sin(uTime*6.+k*9.)*.09*(uCheer+uBeat*.5);float body=smoothstep(.5,.3,length((f-vec2(.5,.30+bob))*vec2(1.,1.1))),head=smoothstep(.22,.12,length((f-vec2(.5,.72+bob))*vec2(1.,1.2)));
      vec3 cl=k<.45?vec3(.012,.03,.09):k<.62?vec3(.34,.09,.015):k<.8?vec3(.30,.36,.42):vec3(.05,.07,.10);vec3 col=vec3(.012,.026,.05);
      float lit=.55+.75*smoothstep(0.,30.,h);col=mix(col,cl*lit,body*step(.12,k2));col=mix(col,vec3(.24,.17,.13)*lit,head*step(.12,k2));
      float aisle=step(.965,fract(an/38.));col=mix(col,vec3(.05,.08,.13),aisle);col*=seat;
      float tw=step(.988,hash(c+floor(uTime*(1.5+k*2.))))*seat*(1.-aisle)*head;col+=tw*vec3(4.,5.,6.)*(.5+uCheer*2.);
      if(h<=2.6)col=mix(vec3(.02,.05,.11),vec3(.55,.75,.95),step(.94,fract(h/2.5)))+vec3(.02,.05,.1);
      if(h>14.&&h<17.3){float b=smoothstep(14.2,14.4,h)*smoothstep(17.,16.8,h);float w=fract(an/40.+uTime*.05);col=vec3(.01,.03,.07)+b*mix(vec3(.05,.35,.95),vec3(1.1,.32,.03),step(.5,w))*(.9+uBeat);}
      if(h>=38.)col=vec3(.10,.2,.34);
      float dist=length(cameraPosition-vW);col=mix(col,vec3(.05,.15,.29),smoothstep(35.,150.,dist)*.75);col+=vec3(.12,.2,.3)*.06;gl_FragColor=vec4(col,1.);}`,
  })); stands.scale.set(34, 1, 66); scene.add(stands);

  // Floodlights
  const lampM = new T.MeshBasicMaterial({ color: new T.Color(7, 8.6, 10) }), steel = new T.MeshStandardMaterial({ color: 0x23344a, roughness: .5, metalness: .7 }), cones = [];
  for (const [x, z] of [[-58, 40], [58, 40], [-58, -52], [58, -52]]) {
    const t = new T.Group(); t.position.set(x, 50, z); t.lookAt(0, 0, z * .1); const back = new T.Mesh(new T.BoxGeometry(17, 9, 1), steel); back.position.z = -.6; t.add(back);
    const l = new T.InstancedMesh(new T.CircleGeometry(.95, 20), lampM, 28), m = new T.Matrix4(); for (let i = 0; i < 28; i++) l.setMatrixAt(i, m.makeTranslation(-7.2 + i % 7 * 2.4, -3.4 + (i / 7 | 0) * 2.25, .05)); t.add(l);
    const cone = new T.Mesh(new T.CylinderGeometry(5, 26, 74, 32, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime: G.uTime, uNoise: G.uNoise, k: { value: 1 } }, vertexShader: 'varying vec2 v;varying vec3 n,e;void main(){v=uv;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec2 v;varying vec3 n,e;uniform float uTime,k;${NOISE}void main(){float f=pow(abs(dot(normalize(n),normalize(e))),2.2);float a=f*pow(v.y,1.7)*(.55+.6*n2(v*vec2(2.,.6)+uTime*.02));gl_FragColor=vec4(vec3(.42,.66,1.)*a*.16*k,1.);}` }));
    cone.rotation.x = Math.PI / 2; cone.position.z = 37; cone.rotation.x = -Math.PI / 2; cone.layers.set(2); t.add(cone); cones.push(cone); scene.add(t);
    const pole = new T.Mesh(new T.CylinderGeometry(.8, 1.4, 60), steel); pole.position.set(x * 1.03, 20, z * 1.03); scene.add(pole);
  }
  const key = new T.DirectionalLight(0xe8f4ff, 3.4); key.position.set(-26, 34, 26); const rim = new T.DirectionalLight(0x8cc4ff, 4.2); rim.position.set(30, 26, -34); scene.add(key, rim, new T.HemisphereLight(0x6aa8e8, 0x0e3a63, 1.2));

  // ICEMAN, cut from ice with snow on top.
  const nm = new T.DataTexture(new Uint8Array(G.uNoise.value.image.data).map((v, i, a) => i % 4 === 0 ? a[i + 1] : i % 4 === 1 ? a[i + 1] : 255), 256, 256); nm.wrapS = nm.wrapT = T.RepeatWrapping; nm.repeat.set(.02, .02); nm.generateMipmaps = true; nm.minFilter = T.LinearMipmapLinearFilter; nm.magFilter = T.LinearFilter; nm.needsUpdate = true;
  const im = new T.MeshPhysicalMaterial({ color: 0x5fb4e8, roughness: .10, metalness: .12, envMapIntensity: 1.5, normalMap: nm, normalScale: new T.Vector2(.55, .55), clearcoat: 1, clearcoatRoughness: .04, iridescence: .35, transparent: true, opacity: .93 });
  im.onBeforeCompile = s => { s.uniforms.uNoise = G.uNoise; s.uniforms.uBeat = G.uBeat;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wN,wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwN=normalize(mat3(modelMatrix)*normal);wP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wN,wP;uniform float uBeat;${NOISE}`).replace('#include <emissivemap_fragment>', `
      vec3 vv=normalize(cameraPosition-wP);float fr=pow(1.-abs(dot(normalize(wN),vv)),2.);vec2 ip=(wP.xy+wP.zz*.7)*.09+vv.xy*.12;float vein=smoothstep(.05,.0,abs(fbm(ip*.55)-.5))*.8+smoothstep(.55,.95,fbm(ip*1.7+.3))*.5;
      totalEmissiveRadiance+=vec3(.03,.17,.34)*(1.-fr)*(.5+.6*smoothstep(0.,10.,wP.y))+vec3(.35,.72,1.)*vein*.42+vec3(.4,.8,1.)*fr*.35*(1.+uBeat*1.5);
      float sn=smoothstep(.55,.75,wN.y+(n2(wP.xz*.3)-.5)*.3)+smoothstep(.9+n2(wP.xz*.25)*1.6,.1,wP.y)*.9;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.97,1.),clamp(sn,0.,1.));roughnessFactor=mix(roughnessFactor,.9,clamp(sn,0.,1.));`); };
  const name = word(A.glyphs, 'ICEMAN', im, { height: 13, depth: 24, bevel: 3, space: 3 }); name.position.set(0, 0, -13); scene.add(name);

  // The bear
  const bear = A.m.bear.g.scene; bear.scale.multiplyScalar(4.4); bear.position.set(0, 0, 0); bear.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material.roughness = .62; o.material.envMapIntensity = .8; } }); scene.add(bear);
  const mix = new T.AnimationMixer(bear), act = mix.clipAction(A.m.bear.g.animations[0]); act.play(); let pace = 1;

  // Goalposts, balls and a scoreboard in the corner of the page.
  const gold = new T.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: .9, roughness: .35 }), tube = (a, b, w = .28) => { const A1 = new T.Vector3(...a), B = new T.Vector3(...b), m = new T.Mesh(new T.CylinderGeometry(w, w, A1.distanceTo(B), 16), gold); m.position.copy(A1).lerp(B, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A1).normalize()); scene.add(m); };
  tube([-HALF, BAR, GOAL], [HALF, BAR, GOAL]); tube([-HALF, BAR, GOAL], [-HALF, TOP, GOAL]); tube([HALF, BAR, GOAL], [HALF, TOP, GOAL]); tube([0, 0, GOAL - 2.4], [0, BAR - .8, GOAL - 2.4], .42); tube([0, BAR - .8, GOAL - 2.4], [0, BAR, GOAL], .36);
  const pm = portalMaterial({ closed: 'vec3(.03,.16,.32)*(.4+fbm(vUv*vec2(1.2,.5)-vec2(0.,uTime*.05)))+vec3(.4,.8,1.)*pow(fbm(vUv*vec2(3.,.35)-vec2(0.,uTime*.03)),5.)*6.', alpha: 'mix(.55,1.,uOpen)*smoothstep(1.,mix(.35,.93,uOpen),vUv.y+(n2(vec2(vUv.x*2.,uTime*.05))-.5)*.25*(1.-uOpen))', side: T.DoubleSide });
  const gate = new T.Mesh(new T.PlaneGeometry(HALF * 2, TOP - BAR), pm); gate.position.set(0, (BAR + TOP) / 2, GOAL); scene.add(gate);
  const bg = new T.SphereGeometry(1, 24, 16); { const q = bg.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), k = Math.pow(Math.max(0, 1 - x * x), .16) || 0; q.setX(i, x * 1.72); q.setY(i, q.getY(i) * k); q.setZ(i, q.getZ(i) * k); } bg.computeVertexNormals(); }
  const ballM = new T.MeshPhysicalMaterial({ color: 0x7a2f12, roughness: .4, clearcoat: .7 }), white = new T.MeshBasicMaterial({ color: 0xe8eef4 }), balls = Array.from({ length: 6 }, () => { const o = new T.Group(); o.add(new T.Mesh(bg, ballM)); for (const x of [-1.15, 1.15]) { const s = new T.Mesh(new T.TorusGeometry(.62, .055, 8, 24), white); s.rotation.y = Math.PI / 2; s.position.x = x; o.add(s); } const l = new T.Mesh(new T.BoxGeometry(.9, .06, .1), white); l.position.y = .98; o.add(l); o.visible = false; o.scale.setScalar(.55); scene.add(o); return Object.assign(o, { v: new T.Vector3(), t: 9 }); });
  let bi = 0, good = 0, tries = 0, cheer = 0; const out = document.querySelector('#score');
  // Burst of ice when it goes through
  const chips = points(260, () => [(Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2], { size: 9, color: 0xbfe6ff, extra: { uAt: { value: new T.Vector3() }, uAge: { value: 9 } }, vert: 'vec3 dr=normalize(p+.001);p=uAt+dr*(1.-exp(-uAge*2.4))*(6.+rnd.x*12.)+vec3(0.,-uAge*uAge*3.,0.);vA=max(0.,1.-uAge*.7);s=.4+rnd.y;' }); scene.add(chips);

  const snow = points(env.phone ? 1100 : 2600, () => [Math.random(), Math.random(), Math.random()], { size: 5, color: 0xdff0ff, vert: 'vec3 S=vec3(60.,34.,60.);p=p*S;p.y-=uTime*(2.2+rnd.x*2.5);p.x+=sin(uTime*.6+rnd.y*20.)*1.4-uTime*1.1;p=mod(p-cameraPosition+S*.5,S)-S*.5;vA=smoothstep(30.,18.,length(p))*smoothstep(.6,3.,length(p))*.85;p+=cameraPosition;s=.35+rnd.z*.9;' }); snow.layers.set(2); scene.add(snow);

  const cam = path([[-.3, 20, 64, 84, 0, 10, -10, 40], [0, 9, 34, 56, 0, 7, -10, 42], [.24, -9, 2.6, 17, .4, 7.2, -8, 46], [.42, 9.5, 3.4, 13, -.6, 7, -9, 46], [.6, 7, 21, -3, 0, 12, GOAL, 46], [.78, 0, 11.5, -24, 0, 12, GOAL, 46], [.9, 0, 12, GOAL + 9, 0, 12.4, GOAL, 44], [1, 0, 12, GOAL + .1, 0, 12.4, GOAL - 14, 42]]);
  return {
    scene, cam, portal: { mesh: gate, from: .55, open: [.66, .84] }, look: { ...LOOK, exp: 1.08, bloom: .75, thr: 1.1, vig: .45, sat: 1.05, shadow: [.9, 1, 1.12], soft: .4, focus: .5 },
    tap(ray, ndc, fx) {
      const o = balls[bi++ % balls.length], d = ray.ray.direction, s = ray.ray.origin.clone().addScaledVector(d, 3); s.y -= 1.2; const near = s.z > GOAL + 4; if (!near) return;
      const T0 = clamp((s.z - GOAL) / 34, .45, 1.6), k = d.z < -.05 ? (GOAL - s.z) / d.z : 60, e = ray.ray.origin.clone().addScaledVector(d, k + 3); o.position.copy(s); o.v.set((e.x - s.x) / T0, (e.y - s.y) / T0 + 9 * T0, (GOAL - s.z) / T0); o.t = 0; o.g = 18; o.visible = true; o.done = false; tries++; pace = 2; return 'kick';
    },
    update({ dt, t, p, cam: c, sound }) {
      pace = pace > 1 ? Math.max(1, pace - dt * .6) : 1; mix.update(dt * pace * (1 + G.uBeat.value * .25)); cheer = Math.max(0, cheer - dt * .5); uCheer.value = cheer + .25;
      for (const o of balls) if (o.visible) { o.t += dt; const z = o.position.z; o.v.y -= o.g * dt; o.position.addScaledVector(o.v, dt); o.rotation.set(o.t * 13, .4, 1.2); if (o.position.y < .5) { o.position.y = .5; o.v.y = Math.abs(o.v.y) * .5; o.v.multiplyScalar(.7); }
        if (!o.done && z > GOAL && o.position.z <= GOAL) { o.done = true; if (Math.abs(o.position.x) < HALF && o.position.y > BAR && o.position.y < TOP + 6) { good++; cheer = 1.6; chips.material.uniforms.uAt.value.copy(o.position); chips.material.uniforms.uAge.value = 0; sound('good', 1); } out.textContent = `${good} of ${tries} good.`; }
        if (o.t > 3) o.visible = false; }
      chips.material.uniforms.uAge.value += dt; chips.visible = chips.material.uniforms.uAge.value < 1.5; cones.forEach(m => { m.material.uniforms.k.value = 1 + cheer + G.uBeat.value * .6; }); gold.emissiveIntensity = .8 + cheer * 1.5;
    },
    before(rr, c, p) { if (p < .9) mirror.draw(rr, scene, c); },
  };
}
