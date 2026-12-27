// Store: the three signed CDs in a pearl-white room, with every rainbow a CD can throw.
import { T, G, env, NOISE, LOOK, Mirror, portalMaterial, path, word, rng, smooth, clamp } from '../engine.js';

const ITEMS = [['cd-seven', 'disc-seven'], ['cd-legacy', null], ['cd-rainy', null]];
export default function store({ stage, A }) {
  const scene = new T.Scene(), r = rng(12), mirror = new Mirror(0, env.low ? .3 : .5); scene.fog = new T.Fog(0xf1eef4, 34, 120);
  scene.environment = stage.studio([[-16, 18, 14, 18, 14, 0xffffff, 3.5], [18, 10, 12, 10, 18, 0xffe6f2, 2.4], [0, 26, -6, 40, 10, 0xffffff, 3], [-22, 4, -12, 8, 14, 0xc9e6ff, 2], [22, 3, -14, 8, 12, 0xffd6c4, 2], [-21, 7, 24, 5, 26, 0x9fd0ff, 1.5], [-12, 7, 28, 6, 26, 0x1a2140, 1], [-5, 7, 30, 4, 26, 0xffc2dc, 1.6], [1, 7, 30, 4, 26, 0xffffff, 3.2], [7, 7, 30, 5, 26, 0x2a1c48, 1], [13, 7, 28, 4, 26, 0xffe2a8, 1.7], [21, 7, 24, 6, 26, 0xa8f0e0, 1.4], [0, -2, 30, 70, 7, 0x20243c, 1]], 0xd9d7e2, 0xf6f4f8);
  const PEARL = `vec3 pearl(float t){return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));}`;
  const sky = new T.Mesh(new T.SphereGeometry(300, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uTime: G.uTime, uNoise: G.uNoise }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float uTime;${NOISE}${PEARL}void main(){vec3 v=normalize(d);float a=atan(v.x,-v.z)/6.28318;float f=fbm(vec2(a*1.0,v.y*.35)+uTime*.0018);float g=fbm(vec2(a*2.+f*.6,v.y*.6-uTime*.0015));vec3 c=mix(vec3(.94,.90,.95),vec3(.42,.55,.86),smoothstep(-.02,.62,v.y));c=mix(c,pearl(g*2.2+f)*.6+.38,.46*smoothstep(-.05,.35,v.y));c+=vec3(.22)*smoothstep(.52,.66,g);gl_FragColor=vec4(c,1.);}` })); scene.add(sky);
  const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShaderMaterial({ uniforms: { uTime: G.uTime, uNoise: G.uNoise, uMir: mirror.tex, uMirM: mirror.mat }, vertexShader: 'uniform mat4 uMirM;varying vec4 vMir;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vMir=uMirM*w;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform sampler2D uMir;uniform float uTime;varying vec4 vMir;varying vec3 vW;${NOISE}${PEARL}void main(){vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;vec2 s=(texture2D(uNoise,p*.021+uTime*.004).gb+texture2D(uNoise,p*.013-uTime*.003).gb-1.);float d=length(cameraPosition-vW);vec3 m=texture2D(uMir,clamp(vMir.xy/vMir.w+s*.10*smoothstep(60.,4.,d),.002,.998)).rgb;float F=.32+.68*pow(1.-max(V.y,0.),3.);vec3 base=mix(vec3(.80,.79,.86),pearl(fbm(p*.012+s*.06)*2.4)*.4+.55,.35);vec3 c=mix(base,m,F);c+=pow(max(0.,dot(normalize(vec3(s.x*2.,1.,s.y*2.)),normalize(V+vec3(-.4,.9,-.5)))),90.)*.5;gl_FragColor=vec4(c,1.);}` })); floor.rotation.x = -Math.PI / 2; scene.add(floor); mirror.hide.push(floor);

  // A CD's own rainbow: light splitting on its rings.
  const discMat = (map, solidLabel) => new T.ShaderMaterial({
    side: T.DoubleSide, defines: map ? { MAP: 1 } : {}, uniforms: { uTime: G.uTime, uBeat: G.uBeat, uNoise: G.uNoise, map: { value: map || null } },
    vertexShader: `varying vec3 vL,vW,vN,vR;void main(){vL=position;vec4 p=vec4(position,1.);vec3 n=vec3(0.,0.,1.),rr=vec3(normalize(position.xy+1e-5),0.);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;rr=mat3(instanceMatrix)*rr;
      #endif
      vW=(modelMatrix*p).xyz;vN=normalize(mat3(modelMatrix)*n);vR=normalize(mat3(modelMatrix)*rr);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `varying vec3 vL,vW,vN,vR;uniform sampler2D map;uniform float uTime,uBeat;${NOISE}
      vec3 bump(vec3 x,vec3 o){vec3 y=1.-x*x;return clamp(y-o,0.,1.);}
      vec3 spec(float w){float x=clamp((w-400.)/300.,0.,1.);return bump(vec3(3.545,2.865,2.429)*(x-vec3(.695,.491,.276)),vec3(.023,.152,.525))+bump(vec3(3.903,3.212,3.968)*(x-vec3(.116,.866,.660)),vec3(.841,.888,.739))*.6;}
      vec3 rain(vec3 L,vec3 V,vec3 R){float u=abs(dot(L,R)+dot(V,R))*1600.;vec3 c=vec3(0.);for(int n=1;n<=5;n++)c+=spec(u/float(n));return c;}
      void main(){float R=length(vL.xy);if(R<.125||R>1.)discard;vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 r3=normalize(vR-N*dot(vR,N));vec3 T3=cross(N,r3);
        vec3 H=reflect(-V,N);float sheen=.62+.38*smoothstep(-.2,.9,H.y)+.18*n2(vec2(atan(vL.y,vL.x)*.32,.3));vec3 c=vec3(.50,.51,.55)*sheen;
        for(int i=0;i<3;i++){vec3 L=normalize(i==0?vec3(-.6,.9,.55):i==1?vec3(.8,.5,.45):vec3(.1,1.,-.5));float an=pow(1.-abs(dot(normalize(L+V),T3)),7.);c+=rain(L,V,r3)*an*(i==0?.95:.6);c+=vec3(.5)*pow(1.-abs(dot(normalize(L+V),T3)),60.);}
        c=mix(c,vec3(.80,.82,.86)+.12*H.y,step(R,.36)*.75);c*=1.-.35*smoothstep(.010,.0,abs(R-.36))-.35*smoothstep(.010,0.,abs(R-.29));c=mix(c,vec3(.95),smoothstep(.985,.995,R));
        #ifdef MAP
        if(gl_FrontFacing){vec3 m=texture2D(map,vL.xy*.5+.5).rgb;c=mix(m*(.75+.35*sheen),c,.10)+c*.10;}
        #endif
        float d=length(cameraPosition-vW);c=mix(c,vec3(.93,.92,.96),smoothstep(30.,110.,d)*.85);gl_FragColor=vec4(c*(1.+uBeat*.12),1.);}`,
  });
  const plate = new T.CircleGeometry(1, 96), silver = discMat(null);

  // The three on sale: a glass case with the real cover, its disc sliding out.
  const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .09, roughness: .03, envMapIntensity: 1.9, clearcoat: 1, depthWrite: false }), dark = new T.MeshStandardMaterial({ color: 0x14151a, roughness: .5 }), items = ITEMS.map(([c, d], i) => {
    const g = new T.Group(), art = new T.Mesh(new T.PlaneGeometry(4, 4), new T.MeshStandardMaterial({ map: A.img[c], roughness: .5, envMapIntensity: .32, emissive: 0xffffff, emissiveMap: A.img[c], emissiveIntensity: .12 })), back = new T.Mesh(new T.BoxGeometry(4.02, 4.02, .1), dark), cs = new T.Mesh(new T.BoxGeometry(4.5, 4.14, .3), glass), hinge = new T.Mesh(new T.BoxGeometry(.3, 4.06, .2), new T.MeshPhysicalMaterial({ color: 0x0f1014, roughness: .25, clearcoat: 1 }));
    art.position.z = .08; back.position.z = .02; cs.position.x = -.13; cs.position.z = .02; hinge.position.set(-2.2, 0, 0); cs.renderOrder = 3; const disc = new T.Mesh(plate, d ? discMat(A.img[d]) : silver); disc.scale.setScalar(1.9); disc.position.set(1.75, 0, -.22); g.add(art, back, cs, hinge, disc); g.userData = { disc, spin: 0, v: .5, k: i }; for (const o of [art, back, cs]) o.userData.item = g; disc.userData.item = g; scene.add(g); return g;
  });
  const signs = word(A.glyphs, 'STORE', new T.MeshPhysicalMaterial({ color: 0xc9cbd6, roughness: .06, metalness: 1, clearcoat: 1, iridescence: .5, iridescenceIOR: 1.3, iridescenceThicknessMinimum: 300, iridescenceThicknessMaximum: 520, envMapIntensity: 1.35 }), { height: 7, depth: 26, bevel: 4, seg: 3, space: 3 }); signs.position.set(0, 7.5, -17); scene.add(signs);

  // A river of blank discs winding through the room.
  const N = env.phone ? 130 : 300, river = new T.InstancedMesh(new T.CircleGeometry(1, 48), silver, N), q = new T.Object3D(), seed = Array.from({ length: N }, () => [r(), r(), r(), r()]); river.frustumCulled = false; scene.add(river);

  // The big disc at the end, with a door through its middle.
  const end = new T.Group(); end.position.set(0, 7.5, -46); scene.add(end); const giant = new T.Mesh(new T.RingGeometry(.125, 1, 160, 1), silver); giant.scale.setScalar(20); end.add(giant);
  const pm = portalMaterial({ closed: 'vec3(.93,.92,.97)', alpha: 'smoothstep(1.,.985,length(q))' }), gate = new T.Mesh(new T.CircleGeometry(2.62, 64), pm); gate.position.z = -.05; end.add(gate);
  const rim = new T.Mesh(new T.TorusGeometry(2.62, .13, 20, 90), new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .08, metalness: 1, iridescence: 1 })); end.add(rim);

  const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-8, 14, 12); scene.add(sun, new T.HemisphereLight(0xffffff, 0xe6e0ee, 1.1));
  const cam = path([[-.3, 0, 9, 36, 0, 5, 0, 40], [0, 0, 6.5, 21, 0, 5.4, 0, 42], [.3, 0, 4.6, 17, 0, 5.2, 0, 43], [.5, 2.6, 4.2, 9.5, -.4, 3.9, -4, 44], [.66, 0, 12.6, -8, 0, 8.5, -40, 46], [.84, 0, 7.7, -33, 0, 7.5, -46, 44], [1, 0, 7.5, -45.9, 0, 7.5, -60, 42]]);
  let narrow = false, tw = 0;
  return {
    scene, cam, items, portal: { mesh: gate, from: .6, open: [.74, .9] }, look: { ...LOOK, exp: 1.42, con: 1.3, bloom: .2, thr: 2.6, vig: .14, sat: 1.28, grain: .012, soft: .15 },
    frame(c, p, a) { narrow = a < .85; signs.scale.setScalar(narrow ? .62 : 1); signs.position.y = narrow ? 14.5 : 7.5; },
    tap(ray) { const h = ray.intersectObjects(items, true)[0]; if (h?.object.userData.item) { const d = h.object.userData.item.userData; d.v = 15; d.flip = (d.flip || 0) + 1; return 'whoosh'; } tw = 1; return 'shine'; },
    drag(dx) { items.forEach(g => { g.userData.v = clamp(g.userData.v + dx * 40, -18, 18); }); },
    update({ dt, t, p, ptr }) {
      tw = Math.max(0, tw - dt * .5);
      items.forEach((g, i) => { const d = g.userData; d.v += (.5 - d.v) * Math.min(1, dt * .8); d.spin -= d.v * dt; d.disc.rotation.z = d.spin; d.a = (d.a || 0) + ((d.flip || 0) * Math.PI * 2 - (d.a || 0)) * Math.min(1, dt * 3);
        const [x, y, z, s] = narrow ? [[-2.5, 7.7, -1, .86], [2.0, 7.4, -3, .86], [-.5, 3.6, 1, .95]][i] : [[-5, 4.5, .4, .92], [.7, 4.8, -1.0, .92], [6.2, 4.5, .4, .92]][i]; g.position.set(x, y + Math.sin(t * .8 + i * 2) * .16, z); g.scale.setScalar(s); g.rotation.set(Math.sin(t * .6 + i) * .05, (narrow ? 0 : (1 - i) * .24) + Math.sin(t * .5 + i * 1.7) * .1 + d.a, Math.sin(t * .7 + i) * .025); d.disc.position.x = 1.45 + .35 * Math.sin(t * .6 + i) + clamp(d.v / 15) * .6; });
      for (let i = 0; i < N; i++) { const s = seed[i], u = (i / N + t * .006) % 1, a = u * 6.2832 * 2.6, R = 11 + Math.sin(u * 6.2832) * 4 + (s[0] - .5) * 4.5, sc = .22 + s[3] * s[3] * .75; q.position.set(Math.cos(a) * R, 7.5 + Math.sin(a) * R * .62 + (s[1] - .5) * 2.4, 14 - u * 64 + (s[2] - .5) * 3); if (q.position.y < .8) q.position.y = .8 + s[1]; const w = t * (.3 + s[0]) + tw * 9 * (1 - tw * .5); q.rotation.set(s[0] * 6 + w * .6, s[1] * 6 + w, s[2] * 6); q.scale.setScalar(sc * smooth(0, .05, u) * smooth(1, .95, u) + .001); q.updateMatrix(); river.setMatrixAt(i, q.matrix); } river.instanceMatrix.needsUpdate = true;
      giant.rotation.z = -t * .12;
    },
    before(rr, c, p) { if (p < .85) mirror.draw(rr, scene, c); },
  };
}
