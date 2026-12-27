// Supernova: every release in orbit round the star that is left when the TV goes off.
import { T, G, env, NOISE, LOOK, portalMaterial, path, word, points, rng, smooth, clamp } from '../engine.js';

const U = 'https://lukegawne.com/blogs/latest-releases/', SONGS = [
  ['supernova', 'Supernova', U + 'supernova'], ['okok', 'OK OK', U + 'ok-ok'], ['kingkong', 'King Kong', U + 'king-kong'], ['iceman', 'Iceman', U + 'iceman'], ['tvoff', 'TV Off', U + 'tv-off-remix'], ['omg', 'Oh My God!', U + 'oh-my-god'], ['workthat', 'Work That', U + 'work-that'],
  ['overdose', 'Overdose', U + 'overdose'], ['notokay', "I'm Not Okay", U + 'im-not-okay'], ['darker', 'Darker Days', U + 'darker-days'], ['titanic', 'Titanic', U + 'titanic'], ['forgive', 'Forgive Me', U + 'forgive-me'], ['colors', 'Colors', U + 'colors'], ['geronimo', 'Geronimo', U + 'geronimo'],
];
export default function nova({ stage, A }) {
  const scene = new T.Scene(), r = rng(3), uBoom = { value: 1 }, uSpin = { value: 0 }; scene.background = new T.Color(0x010104);
  scene.environment = stage.studio([[0, 0, 0.1, 1, 1, 0, 0], [-20, 14, 16, 16, 10, 0xffe2c4, 4], [22, -4, 14, 10, 20, 0x5d8dff, 3], [0, -20, 8, 30, 8, 0xff5a3c, 1.4]], 0x05060c, 0x0a0c18);

  // Deep space: dust lanes and stars, drawn on the sky.
  const sky = new T.Mesh(new T.SphereGeometry(700, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uTime: G.uTime, uNoise: G.uNoise, uBeat: G.uBeat }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float uTime,uBeat;${NOISE}
    float f3(vec3 p){return (fbm(p.xy)+fbm(p.yz+.31)+fbm(p.zx+.67))/3.;}
    void main(){vec3 v=normalize(d);vec3 w=v+(vec3(f3(v*.5),f3(v*.5+.4),f3(v*.5+.8))-.5)*1.1;float a=f3(w*.42),b=f3(w*.9+.2+uTime*.0012),c=f3(w*2.3+.6);
      float veil=smoothstep(.49,.66,a),dark=smoothstep(.50,.60,b);vec3 col=vec3(.002,.003,.010);col+=veil*mix(vec3(.02,.05,.24),vec3(.34,.03,.07),smoothstep(.49,.60,b))*(.15+c*.8);col+=pow(veil,2.)*smoothstep(.52,.66,c)*vec3(.55,.34,.62)*.5;col*=1.-dark*.72*smoothstep(.45,.55,c);
      vec2 g=vec2(atan(v.z,v.x)*70.,asin(clamp(v.y,-1.,1.))*70.);vec2 id=floor(g),f=fract(g)-.5;float h=hash(id);vec2 o=(vec2(hash(id+3.),hash(id+7.))-.5)*.7;float s=smoothstep(.075*h,.0,length((f-o)*vec2(cos(v.y*1.4),1.)))*step(.9,h);col+=s*mix(vec3(.6,.75,1.),vec3(1.,.8,.6),hash(id+1.))*(1.+sin(uTime*2.+h*90.)*.4)*1.6;gl_FragColor=vec4(col,1.);}` })); scene.add(sky);

  // The star
  const star = new T.Mesh(new T.SphereGeometry(2.1, 64, 48), new T.ShaderMaterial({ uniforms: { uTime: G.uTime, uNoise: G.uNoise, uBeat: G.uBeat }, vertexShader: 'varying vec3 o,n,e;void main(){o=position;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec3 o,n,e;uniform float uTime,uBeat;${NOISE}float f3(vec3 p){return (fbm(p.xy)+fbm(p.yz+.31)+fbm(p.zx+.67))/3.;}void main(){vec3 p=normalize(o);float a=f3(p*.7+uTime*.012+f3(p*1.2-uTime*.02)*.8);float f=max(dot(normalize(n),normalize(e)),0.);vec3 c=mix(vec3(.75,.05,.01),vec3(2.6,.80,.16),smoothstep(.43,.55,a));c+=vec3(2.6,2.2,1.6)*smoothstep(.54,.62,a);c*=.8+uBeat*.8;c+=vec3(3.4,1.2,.35)*pow(1.-f,2.2);gl_FragColor=vec4(c,1.);}` })); scene.add(star);
  const halo = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: G.uTime, uNoise: G.uNoise, uBeat: G.uBeat, uBoom }, vertexShader: 'varying vec2 v;void main(){v=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy;gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec2 v;uniform float uTime,uBeat,uBoom;${NOISE}void main(){float R=length(v),a=atan(v.y,v.x)/6.28318;float ray=n2(vec2(a*2.,uTime*.012+R*.004))*n2(vec2(a*4.+.3,-uTime*.016));float c=exp(-max(R-1.9,0.)*1.1)*.9+exp(-R*.30)*.5+ray*ray*exp(-R*.10)*1.5;c*=smoothstep(30.,16.,R);vec3 k=mix(vec3(1.5,.62,.24),vec3(.45,.30,.95),smoothstep(3.,15.,R));gl_FragColor=vec4(k*c*(.8+uBeat*.7+uBoom*1.5),1.);}` })); halo.renderOrder = 1; scene.add(halo);

  // Shells of debris blown out by the blast
  const N = env.phone ? 11000 : 30000, debris = points(N, () => { const u = r() * 2 - 1, a = r() * 6.2832, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; }, { size: 3.4, extra: { uBoom, uSpin, uNoise: G.uNoise }, vert: `
      vec3 d=p;float f=texture2D(uNoise,d.xy*.55+d.z*.37).r+texture2D(uNoise,d.zx*1.3+.2).r*.5;float sh=rnd.x<.62?1.:.62;float R=(7.+pow(f,3.2)*30.*sh+rnd.y*2.2)*(1.-uBoom*.97);float an=uSpin*(.25+3./(R+3.))+uTime*.02;d.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*d.xz;p=d*R;p+=(rnd.xyz-.5)*(.5+uBeat*1.6);vA=(.30+rnd.w*.8)*smoothstep(1.,.8,uBoom)*(.55+uBeat*.8);s=.35+rnd.w*rnd.w*1.2;vR.x=clamp((R-7.)/20.,0.,1.);`, frag: 'float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);a*=a;col=mix(vec3(1.5,1.1,.75),mix(vec3(1.3,.34,.12),vec3(.22,.42,1.4),smoothstep(.35,.8,vR.x)),smoothstep(.0,.35,vR.x));' }); scene.add(debris);

  // The covers: thick glass-edged tiles
  const back = new T.MeshPhysicalMaterial({ color: 0x0a0a0d, roughness: .22, clearcoat: 1, metalness: .4 }), geo = new T.BoxGeometry(3.3, 3.3, .16), ring = new T.Group(), tiles = []; scene.add(ring);
  geo.clearGroups(); geo.addGroup(0, 24, 0); geo.addGroup(24, 12, 1);
  SONGS.forEach(([k, t, u], i) => {
    const front = new T.MeshPhysicalMaterial({ map: A.img[k], roughness: .3, clearcoat: 1, clearcoatRoughness: .06, emissive: 0xffffff, emissiveMap: A.img[k], emissiveIntensity: .42, envMapIntensity: .7 }), m = new T.Mesh(geo, [back, front]);
    ring.add(m); tiles.push(Object.assign(m, { song: { t, u, k }, k: i, front, up: 0 }));
  });
  const molten = new T.MeshStandardMaterial({ color: 0x5a4038, metalness: 1, roughness: .3, envMapIntensity: 1.1 }); molten.onBeforeCompile = s => { s.uniforms.uNoise = G.uNoise; s.uniforms.uTime = G.uTime; s.uniforms.uBeat = G.uBeat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=(modelMatrix*vec4(position,1.)).xyz;wP.y+=6.4-modelMatrix[3].y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP;uniform float uTime,uBeat;${NOISE}`).replace('#include <emissivemap_fragment>', 'float hy=(wP.y-6.4)/5.;float hf=fbm(wP.xy*.045+vec2(0.,-uTime*.006));float ht=clamp(1.15-hy*1.15+(hf-.5)*2.6,0.,1.);totalEmissiveRadiance+=mix(vec3(.10,.006,.002),mix(vec3(1.5,.22,.03),vec3(3.6,2.0,.75),smoothstep(.6,1.,ht)),smoothstep(.12,.7,ht))*(.85+uBeat);'); };
  const title = word(A.glyphs, 'SUPERNOVA', molten, { height: 5, depth: 14, bevel: 2, space: 2 }); title.position.set(0, 6.4, -12); scene.add(title); title.visible = true;
  const light = new T.PointLight(0xffc08a, 240, 40); scene.add(light, new T.HemisphereLight(0x9ab0ff, 0x30202a, 1.6));

  // The way on: a black disc of nothing, with light bent round its edge.
  const hole = new T.Group(); hole.position.set(0, 0, -46); scene.add(hole);
  const pm = portalMaterial({ closed: 'vec3(0.)', body: 'float R=length(q);c=next*smoothstep(R*.9-.05,R*.9+.25,uOpen*1.3);', alpha: 'smoothstep(1.,.985,length(q))' }), gate = new T.Mesh(new T.CircleGeometry(7, 96), pm); hole.add(gate);
  const disk = new T.Mesh(new T.PlaneGeometry(46, 46), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: G.uTime, uNoise: G.uNoise, uBeat: G.uBeat }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float uTime,uBeat;${NOISE}void main(){float R=length(v),a=atan(v.y,v.x)/6.28318;float w=a+uTime*.02+2.2/R;float s=n2(vec2(w*2.,R*.05))*.6+n2(vec2(w*5.,R*.16-uTime*.01))*.6;float b=smoothstep(6.95,7.15,R)*exp(-(R-7.)*.32);float edge=exp(-abs(R-7.12)*9.);float side=.55+.75*smoothstep(-1.,1.,sin(a*6.28318+.6));vec3 c=mix(vec3(1.6,.95,.55),vec3(1.4,.26,.08),smoothstep(7.,14.,R))*b*s*2.6*side+vec3(3.2,2.7,2.2)*edge*side;c*=smoothstep(23.,14.,R)*(1.+uBeat*.6);gl_FragColor=vec4(c,1.);}` })); disk.position.z = -.1; hole.add(disk); hole.scale.setScalar(.01);

  const cam = path([[-.3, 0, 0, .8, 0, 0, -30, 60], [-.04, 0, .5, 6, 0, 0, -10, 60], [.1, 0, 1.6, 23, 0, 2.0, 0, 46], [.3, 0, 1.6, 26, 0, 2.0, 0, 46], [.52, 10, 5.5, 19, 0, .8, -4, 48], [.68, 7, 4, -15, 0, .4, -40, 48], [.86, 0, 0, -28, 0, 0, -46, 46], [1, 0, 0, -45.9, 0, 0, -60, 42]]);
  let spin = 0, vel = 0, picked = null, ctx; const hits = [], tmp = new T.Vector3(), Q = new T.Quaternion(), face = new T.Object3D(), narrow = { v: false };
  return {
    scene, cam, tall: .75, portal: { mesh: gate, from: .6, open: [.78, .93] }, look: { ...LOOK, exp: 1.05, bloom: .8, thr: 1.1, vig: .5, sat: 1.12, shadow: [.95, .96, 1.1] },
    ready(c) { ctx = c; ctx.pick(null); },
    frame(c, p, a) { narrow.v = a < .85; title.position.y = narrow.v ? 15 : 6.4; },
    drag(dx) { vel = clamp(vel + dx * 5, -5, 5); spin += dx * 2.4; },
    tap(ray, ndc, fx) {
      const h = ray.intersectObjects(tiles, false)[0]; if (h) { const same = picked === h.object; picked = same ? null : h.object; ctx.pick(picked ? picked.song : null); return 'whoosh'; }
      if (picked) { picked = null; ctx.pick(null); return 'whoosh'; } uBoom.value = .55; fx.flash(.35); fx.kick(.6); return 'boom';
    },
    update({ dt, t, p, cam: c, preview }) {
      const born = smooth(-.28, .12, p); hole.scale.setScalar(.001 + smooth(.42, .7, p)); hole.visible = p > .42; if (p < .13 || preview) uBoom.value = 1 - born; else uBoom.value += (0 - uBoom.value) * Math.min(1, dt * 1.6);
      vel += ((picked ? 0 : .16) - vel) * Math.min(1, dt * 1.3); spin += vel * dt; uSpin.value = spin; star.scale.setScalar((.5 + born * .5) * (1 + G.uBeat.value * .09)); star.rotation.y = t * .05;
      if (picked && p > .62) { picked = null; ctx.pick(null); }
      const n = tiles.length;
      tiles.forEach((m, i) => {
        const a = i / n * 6.2832 + spin, lane = i % 2, tri = i % 3, R = (narrow.v ? 7.2 : 10.4) + lane * (narrow.v ? 1.2 : 2.0), y = narrow.v ? (5.6 - tri * 5.4) + Math.sin(t * .6 + i) * .3 : (lane ? 1.9 : -1.9) + Math.sin(t * .6 + i * 2) * .35, open = born * (.06 + .94 * (1 - uBoom.value * .5)) + 1e-3;
        tmp.set(Math.sin(a) * R * open, y * open, Math.cos(a) * R * open); face.position.copy(tmp); face.rotation.set(Math.sin(t * .5 + i) * .07, a, Math.sin(t * .4 + i * 3) * .06); let s = Math.min(1, open * 1.1) * (narrow.v ? 1.5 : 1);
        m.up += ((m === picked ? 1 : 0) - m.up) * Math.min(1, dt * 6);
        if (m.up > .002) { const f = new T.Vector3(0, 0, -1).applyQuaternion(c.quaternion); tmp.copy(c.position).addScaledVector(f, narrow.v ? 9.5 : 8.6); tmp.addScaledVector(new T.Vector3(0, 1, 0).applyQuaternion(c.quaternion), narrow.v ? 1.1 : .5); const e = m.up * m.up * (3 - 2 * m.up); face.position.lerp(tmp, e); Q.copy(c.quaternion); Q.multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.sin(t * .9) * .06, (1 - e) * 3 + Math.sin(t * .7) * .16, 0))); face.quaternion.slerp(Q, e); s *= 1 + e * .22; }
        m.position.copy(face.position); m.quaternion.copy(face.quaternion); m.scale.setScalar(s); m.front.emissiveIntensity = .42 + m.up * .3;
      });
    },
  };
}
