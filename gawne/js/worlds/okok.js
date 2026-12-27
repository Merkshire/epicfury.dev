// OK OK: the red room from the cover. Every camera in it is pointed at him, until they turn to you.
import { T, G, env, LOOK, portalMaterial, path, rng, unpack, smooth, lerp, damp, clamp } from '../engine.js';

const RED = 0xc4001f;
export default function okok({ stage, A }) {
  const scene = new T.Scene(), r = rng(5); scene.background = new T.Color(0x8e0016); scene.fog = new T.Fog(0x8e0016, 26, 74);
  scene.environment = stage.studio([[0, 30, 6, 40, 30, 0xfff1ee, 4.2], [-34, 12, 10, 10, 30, 0xffffff, 3.4], [34, 14, -6, 12, 34, 0xff8f8f, 2.4], [0, 8, 40, 40, 6, 0xffd6d0, 1.6]], 0x5a000d, 0x9c0018);

  // Paper sweep: one sheet of red running from floor to wall.
  const pr = []; for (let i = 0; i <= 40; i++) { const a = i / 40; pr.push(a < .6 ? new T.Vector2(a / .6 * 44, 0) : new T.Vector2(44 + Math.sin((a - .6) / .4 * Math.PI / 2) * 22, (1 - Math.cos((a - .6) / .4 * Math.PI / 2)) * 40)); }
  const sweep = new T.Mesh(new T.LatheGeometry(pr, 72), new T.MeshStandardMaterial({ color: RED, roughness: .62, metalness: 0, side: T.DoubleSide, envMapIntensity: .55 })); sweep.receiveShadow = true; scene.add(sweep);
  const key = new T.DirectionalLight(0xfff2ea, 2.6); key.position.set(-10, 30, 14); key.target.position.set(0, 0, -4); key.castShadow = true; key.shadow.mapSize.set(env.phone ? 1024 : 2048, env.phone ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -26, right: 26, top: 30, bottom: -30, near: 5, far: 70 }); key.shadow.bias = -.0006; key.shadow.normalBias = .05; key.shadow.radius = 5; scene.add(key, key.target);
  const pop = new T.PointLight(0xffffff, 0, 60, 1); pop.position.set(0, 7, 8); scene.add(pop);

  // OK OK, written across the floor like the cover.
  const ink = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .55, roughness: .35 }), script = new T.Group(), strokes = [];
  const V = (x, y) => new T.Vector3(x, 0, -y);
  const O = x => Array.from({ length: 22 }, (_, i) => { const a = 1.9 + i / 21 * 6.6; return V(x + Math.cos(a) * 1.55 + Math.sin(a) * .5, 3 + Math.sin(a) * 3); });
  for (const [x, l] of [[0, 'O'], [3.6, 'K'], [9.6, 'O'], [13.2, 'K']]) {
    const list = l === 'O' ? [O(x)] : [[V(x - .5, -.5), V(x + .1, 2.4), V(x + 1.1, 6.8)], [V(x + 3.6, 6.4), V(x + 1.9, 4.2), V(x + .45, 2.9), V(x + 1.5, 2.0), V(x + 2.9, -.4)]];
    for (const pts of list) { const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .17, 10), m = new T.Mesh(g, ink); m.castShadow = true; m.userData.n = g.index.count; strokes.push(m); script.add(m); }
  }
  script.scale.setScalar(1.12); script.position.set(-9.6, .22, 13.5); script.rotation.y = .06; scene.add(script);

  // The cover, as a print hanging in the room.
  const print = new T.Group(), sheet = new T.Mesh(new T.BoxGeometry(8.4, 8.4, .12), [0, 0, 0, 0, 1, 0].map(f => f ? new T.MeshStandardMaterial({ map: A.img.okok, roughness: .28, envMapIntensity: .5, emissive: 0xffffff, emissiveMap: A.img.okok, emissiveIntensity: .12 }) : new T.MeshStandardMaterial({ color: 0xf5f3f0, roughness: .6 })));
  sheet.castShadow = true; print.add(sheet); print.position.set(0, 6.1, -2); scene.add(print);
  for (const x of [-3.4, 3.4]) { const w = new T.Mesh(new T.CylinderGeometry(.02, .02, 40), new T.MeshBasicMaterial({ color: 0x2a0006 })); w.position.set(x, 24, 0); print.add(w); }

  // The paparazzi.
  const N = env.phone ? 74 : 150, pos = [], cur = [], look = new T.Vector3(), at = new T.Vector3(), d = new T.Object3D(), fl = new Float32Array(N), seat = [];
  const kp = [[0, 15, 30], [0, 8, 16], [9, 5, 7], [9.5, 5, -4], [2, 6, -14], [0, 6, -25]];
  const clear = v => kp.every((k, i) => { if (!i) return true; const a = new T.Vector3(...kp[i - 1]), b = new T.Vector3(...k), q = new T.Line3(a, b).closestPointToPoint(v, true, at); return q.distanceTo(v) > 2.5; });
  let tries = 0; while (pos.length < N && tries++ < 9000) {
    const far = pos.length > N * .55, v = far ? new T.Vector3((r() - .5) * 26, 1 + r() * 13, -5 - r() * 19) : new T.Vector3((r() - .5) * 40, 1 + Math.pow(r(), 1.3) * 11, 0 + r() * 19);
    if (Math.abs(v.x) < 4.8 && v.z > -4 && v.z < 6 && v.y > 1.5) continue; if (!far && Math.abs(v.x) < 5.4 && v.y > 3.2) continue; if (!far && Math.abs(v.x) < 11 && v.z > 4.5 && v.y < 6) continue; if (far && Math.hypot(v.x, v.y - 6) < 3.6) continue;
    if (!clear(v) || pos.some(o => o.distanceTo(v) < 1.75)) continue; pos.push(v); cur.push(new T.Vector3(0, 6, 0)); seat.push(r());
  }
  const n = pos.length, inst = [], shared = new T.InstancedBufferAttribute(new Float32Array(n * 16), 16); shared.setUsage(T.DynamicDrawUsage);
  for (const m of A.m.cam.list) { const mat = m.material.clone(); mat.roughness = /lens$/.test(mat.name) ? .08 : .42; mat.metalness = /lens$/.test(mat.name) ? .9 : .15; mat.envMapIntensity = 1.3; mat.transparent = false; mat.color.setScalar(.8); const g = unpack(m); const i = new T.InstancedMesh(g, mat, n); i.instanceMatrix = shared; i.frustumCulled = false; i.castShadow = true; scene.add(i); inst.push(i); }

  // Flashes: one star per camera.
  const fg = new T.InstancedBufferGeometry(); fg.index = new T.PlaneGeometry(1, 1).index; fg.setAttribute('position', new T.PlaneGeometry(1, 1).attributes.position); const fo = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3), fi = new T.InstancedBufferAttribute(fl, 1); fo.setUsage(T.DynamicDrawUsage); fi.setUsage(T.DynamicDrawUsage); fg.setAttribute('o', fo); fg.setAttribute('k', fi); fg.instanceCount = n;
  const stars = new T.Mesh(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 o;attribute float k;varying vec2 v;varying float a;void main(){v=position.xy*2.;a=k;vec4 m=viewMatrix*vec4(o,1.);m.xy+=position.xy*(1.2+k*6.5)*step(.01,k);m.z+=.5;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 v;varying float a;void main(){float r=length(v);float s=exp(-r*r*26.)*7.+exp(-r*5.)*.7*(1.-r)+exp(-abs(v.y)*46.)*exp(-abs(v.x)*4.5)*1.8+exp(-abs(v.x)*60.)*exp(-abs(v.y)*7.)*.8;gl_FragColor=vec4(vec3(1.,.97,.95)*s*a*step(r,1.),1.);}' })); stars.frustumCulled = false; scene.add(stars);

  // The way out: a lens big enough to walk into.
  const lens = new T.Group(); lens.position.set(0, 6, -25); scene.add(lens);
  const black = new T.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: .34, metalness: .6, clearcoat: .6, clearcoatRoughness: .3, side: T.DoubleSide }), ring = (pts, m) => { const g = new T.LatheGeometry(pts.map(a => new T.Vector2(...a)), 96); g.rotateX(Math.PI / 2); const o = new T.Mesh(g, m); lens.add(o); return o; };
  ring([[4.6, -1], [4.7, .4], [5.2, 1.2], [5.5, 1.3], [6.4, 1.3], [6.6, 1.1], [6.7, .6], [6.7, -4], [7.4, -4.3], [7.4, -9], [6.9, -9.4], [6.9, -14]], black);
  ring([[6.72, .15], [6.8, .1], [6.8, -.2], [6.72, -.25]], new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .5 }));
  { const g = new T.BoxGeometry(.2, .16, 3.8), m = new T.InstancedMesh(g, black, 90), q = new T.Object3D(); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.2832; q.position.set(Math.cos(a) * 7.45, Math.sin(a) * 7.45, -6.6); q.rotation.z = a; q.updateMatrix(); m.setMatrixAt(i, q.matrix); } lens.add(m); }
  const pm = portalMaterial({ closed: 'vec3(0.)', body: `float R=length(q),an=atan(q.y,q.x)+uOpen*1.2;float seg=6.28318/9.;float loc=mod(an,seg);float ap=R*cos(loc-seg*.5);float ro=.16+uOpen*1.15;
    vec3 blade=vec3(.012)+vec3(.05,.045,.05)*(loc/seg)*smoothstep(1.1,.2,R)+vec3(.3)*smoothstep(.012,0.,abs(ap-ro))*.4;c=mix(next*smoothstep(-.1,.4,uOpen),blade,smoothstep(ro-.006,ro+.006,ap));
    float coat=smoothstep(.55,1.,R);c+=(vec3(.045,.004,.03)*coat+vec3(.02,.18,.22)*smoothstep(.5,.0,abs(length(q-vec2(-.32,.38))-.28)-.02)*.25)*(1.-smoothstep(.7,1.,uOpen));c+=vec3(1.)*smoothstep(.13,.0,length((q-vec2(-.45,.5))*vec2(1.,1.6)))*.8*(1.-uOpen);` });
  const eye = new T.Mesh(new T.CircleGeometry(4.66, 80), pm); eye.position.z = -.2; lens.add(eye);

  const cam = path([[-.3, 0, 21, 37, 0, 0, 8, 42], [0, 0, 15.5, 30, 0, 1.6, 6, 42], [.28, 0, 7.6, 16.5, 0, 5.8, 0, 42], [.5, 8.6, 5.4, 7, 1.5, 6, -3, 46], [.66, 9, 5.2, -4, 0, 6, -23, 48], [.86, 1.6, 6, -14.5, 0, 6, -25, 44], [1, 0, 6, -24.9, 0, 6, -40, 42]]);
  let beatWas = 0, total = 0, calm = env.calm ? .25 : 1;
  const burst = (k = 1) => { for (let i = 0; i < n; i++) if (Math.random() < k) wait[i] = Math.random() * .35; }, wait = new Float32Array(n).fill(-1);
  return {
    scene, cam, portal: { mesh: eye, from: .5, open: [.6, .9] }, look: { ...LOOK, exp: .98, bloom: .7, thr: 1.15, vig: .42, sat: 1.12, shadow: [1.05, .95, 1], soft: .45, focus: .5 },
    tap(ray, ndc, fx) { burst(1); fx.flash(.35); return 'flash'; },
    update({ dt, t, p, cam: c, ptr }) {
      const turn = smooth(.2, .42, p), px = (ptr.sx || 0), py = (ptr.sy || 0);
      print.rotation.y = Math.sin(t * .5) * .05; print.position.y = 6.1 + Math.sin(t * .8) * .08;
      // Aim at the print first, then at whoever is looking.
      look.set(px * 6, py * 3.4, -9).applyMatrix4(c.matrixWorld).lerp(at.copy(c.position), .35);
      const b = G.uBeat.value; if (b > .75 && beatWas <= .75) for (let i = 0; i < 9; i++) wait[Math.random() * n | 0] = Math.random() * .12; beatWas = b;
      if (Math.random() < dt * 7 * calm) wait[Math.random() * n | 0] = 0;
      total = 0;
      for (let i = 0; i < n; i++) {
        const v = pos[i], k = seat[i], y = v.y + Math.sin(t * (.6 + k) + k * 9) * .12; at.set(px * 1.5, 6 + py * 1.5, -2).lerp(look, smooth(k * .5, k * .5 + .5, turn));
        cur[i].lerp(at, 1 - Math.exp(-(3 + k * 5) * (dt || 1))); d.position.set(v.x, y, v.z); d.lookAt(cur[i]); d.rotateZ((k - .5) * .5); d.scale.setScalar(12 + k * 5); d.updateMatrix(); d.matrix.toArray(shared.array, i * 16);
        if (wait[i] >= 0) { wait[i] -= dt; if (wait[i] < 0) fl[i] = 1; } fl[i] = fl[i] > .012 ? fl[i] * Math.exp(-dt * 9) : 0; total += fl[i];
        at.set(0, .066, .05).applyMatrix4(d.matrix).toArray(fo.array, i * 3);
      }
      shared.needsUpdate = fo.needsUpdate = fi.needsUpdate = true; pop.intensity = Math.min(total, 30) * 22 * calm; pop.position.copy(c.position).lerp(at.set(0, 7, 2), .5);
      const draw = clamp((p + .16) / .3) * strokes.length; strokes.forEach((m, i) => { m.geometry.setDrawRange(0, Math.floor(m.userData.n * clamp(draw - i) / 6) * 6); });
      ink.emissiveIntensity = .5 + b * .5;
    },
  };
}
