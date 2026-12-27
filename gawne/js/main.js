// Loads everything, then runs one camera through every world.
import { T, G, env, Stage, LOOK, makeNoise, clamp, lerp, damp, smooth, wideFov, tex } from './engine.js';
import { Sound } from './audio.js';
import storm from './worlds/storm.js';
import okok from './worlds/okok.js';
import ice from './worlds/ice.js';
import kong from './worlds/kong.js';
import tv from './worlds/tv.js';
import nova from './worlds/nova.js';
import store from './worlds/store.js';
import live from './worlds/live.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const MAKE = [storm, okok, ice, kong, tv, nova, store, live];
const LEN = [3.4, 3.4, 3.8, 3.6, 3.8, 4.2, 3.4, 3];           // screens of scrolling per world
const START = LEN.reduce((a, l) => (a.push(a[a.length - 1] + l), a), [0]), TOTAL = START[START.length - 1];
const panels = $$('.panel'), dots = $$('.dots a'), track = $('#track'), canvas = $('#gl');

env.phone = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
env.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
env.low = env.phone && (navigator.hardwareConcurrency || 8) <= 4 && (navigator.deviceMemory || 8) <= 3;

function fallback(why) { console.warn(why); document.documentElement.classList.add('flat'); $('#load').remove(); }

// Models are plain text files; rebuild the binary form in memory so nothing but our own files is fetched.
async function pack(url) {
  const j = await (await fetch(url)).json(), bin = Uint8Array.from(atob(j.buffers[0].uri.split(',')[1]), c => c.charCodeAt(0)); delete j.buffers[0].uri;
  let t = JSON.stringify(j); const e = new TextEncoder(); while (e.encode(t).length % 4) t += ' '; const js = e.encode(t), bl = Math.ceil(bin.length / 4) * 4, out = new ArrayBuffer(28 + js.length + bl), v = new DataView(out), u = new Uint8Array(out);
  [0x46546C67, 2, out.byteLength, js.length, 0x4E4F534A].forEach((n, i) => v.setUint32(i * 4, n, true)); u.set(js, 20); v.setUint32(20 + js.length, bl, true); v.setUint32(24 + js.length, 0x004E4942, true); u.set(bin, 28 + js.length); return out;
}

async function boot() {
  let stage; try { stage = new Stage(canvas); } catch (e) { return fallback(e); }
  const A = { img: {}, m: {}, paths: {} }, bar = $('#load .ink'), say = $('#load p'); let done = 0, all = 0;
  const step = n => { done += n; const f = clamp(done / all); bar.style.clipPath = `inset(0 ${100 - f * 100}% 0 0)`; say.textContent = `Loading ${Math.round(f * 100)}%`; };
  const jobs = [], add = (w, f) => { all += w; jobs.push(f().then(() => step(w))); };
  const bitmap = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u; });
  const IMG = ['okok', 'iceman', 'kingkong', 'tvoff', 'supernova', 'workthat', 'overdose', 'titanic', 'omg', 'notokay', 'darker', 'forgive', 'colors', 'geronimo', 'cd-seven', 'cd-legacy', 'cd-rainy', 'disc-seven'];
  for (const n of IMG) add(1, async () => { A.img[n] = tex(await bitmap(`img/${n}.jpg`)); });
  add(1, async () => { A.img.wall = tex(await bitmap('v/wall.jpg')); });
  add(1, async () => { A.glyphs = await (await fetch('m/glyphs.json')).json(); });
  for (const n of ['g', 'sig']) add(1, async () => { A.paths[n] = (await (await fetch(`m/${n}.svg`)).text()).match(/ d="([^"]+)"/)[1]; });
  const gl = new T.GLTFLoader();
  for (const [n, w] of [['kong', 6], ['bear', 4], ['rocks', 3], ['cam', 1], ['tv1', 1], ['tv2', 1]]) add(w, async () => { const g = await gl.parseAsync(await pack(`m/${n}.json`), 'm/'); const list = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => o.isMesh && list.push(o)); A.m[n] = { g, list, mesh: list[0] }; });
  add(1, () => Promise.all([document.fonts.load('40px Anton'), document.fonts.load('600 16px Barlow')]).catch(() => {}));
  try { await Promise.all(jobs); } catch (e) { return fallback(e); }

  G.uNoise.value = makeNoise(); G.uWall.value = A.img.wall;
  const sound = new Sound(), ctx = { stage, A, sound };
  const cam = new T.PerspectiveCamera(40, 1, .08, 1400), cam2 = cam.clone(), dummy = new T.PerspectiveCamera(); cam.layers.enableAll(); cam2.layers.enableAll();
  let W = 0, H = 0;
  function resize(force) {
    const w = innerWidth, h = innerHeight; if (!force && w === W && Math.abs(h - H) < 130) return; W = w; H = h;
    canvas.style.height = h + 'px'; stage.resize(w, h, devicePixelRatio || 1); track.style.height = (TOTAL + 1) * 100 + 'vh';
  }
  resize(true); addEventListener('resize', () => resize());

  // Build a world at a time, letting the page breathe between them.
  const worlds = [];
  for (let i = 0; i < MAKE.length; i++) {
    if (window.ONLY != null && window.ONLY !== i && window.ONLY + 1 !== i) { worlds.push(null); continue; }
    say.textContent = 'Building the worlds'; await new Promise(r => setTimeout(r, 0)); const w = await MAKE[i](ctx); worlds.push(w); if (!w) continue;
    pose(w, cam2, 0); w.update({ dt: 0, t: 0, p: 0, cam: cam2, ptr: { x: 0, y: 0 } }); stage.r.setRenderTarget(stage.next); w.before?.(stage.r, cam2, 0); stage.r.setRenderTarget(stage.next); stage.r.render(w.scene, cam2);
  }

  // Muted footage for the screens; phones that refuse keep the still.
  const v = $('#wall'); let live = false; const goVideo = () => { if (live) return; v.play().then(() => { live = true; const t = new T.VideoTexture(v); t.colorSpace = T.SRGBColorSpace; G.uWall.value = t; }).catch(() => {}); };

  let s = 0, target = 0, kick = 0, flash = 0, crt = 0, fade = 0, cur = -1, t = 0, last = performance.now(); const ptr = { x: 0, y: 0, sx: 0, sy: 0, down: false, drag: 0 };
  const where = y => { const u = clamp(y / H, 0, TOTAL); let i = 0; while (i < LEN.length - 1 && u >= START[i + 1]) i++; return i + clamp((u - START[i]) / LEN[i]); };
  const yOf = (i, p = .0) => (START[i] + LEN[i] * p) * H;
  const REST = [0, .2, .2, .2, .2, .3, .3, .35];

  function pose(w, c, p) {
    const k = w.cam(p), a = W / H; c.position.set(k[0], k[1], k[2]); c.up.set(0, 1, 0); c.lookAt(k[3], k[4], k[5]); c.aspect = a; c.fov = Math.min(100, wideFov(k[6], a, w.tall ?? .55));
    w.frame?.(c, p, a); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  function sway(c, amt) { if (env.calm) return; c.rotateY(-ptr.sx * .035 * amt); c.rotateX(ptr.sy * .02 * amt); if (kick > .001) { c.rotateZ((Math.random() - .5) * kick * .05); c.position.y += (Math.random() - .5) * kick * .25; } c.updateMatrixWorld(); }

  function setPanels(i, p) {
    panels.forEach((e, k) => { const on = k === i && p < (k === 7 ? 2 : .8) || k === i + 1 && p > .985; e.classList.toggle('on', on); e.inert = !on; });
    const near = p > .9 ? Math.min(7, i + 1) : i;
    if (near !== cur) { cur = near; dots.forEach((d, k) => d.toggleAttribute('aria-current', k === near)); document.body.dataset.w = near; sound.scene(near); }
  }

  const ema = { v: 16, bad: 0, good: 0 };
  function adapt(ms) {
    if (document.hidden || ms > 250) return; ema.v = lerp(ema.v, ms, .08);
    if (ema.v > 24) { ema.good = 0; if (++ema.bad > 40 && stage.scale > .5) { stage.scale = Math.max(.5, stage.scale * .84); stage.apply(); ema.bad = 0; ema.v = 17; } }
    else { ema.bad = Math.max(0, ema.bad - 1); if (ema.v < 12.5 && ++ema.good > 500 && stage.scale < 1) { stage.scale = Math.min(1, stage.scale * 1.12); stage.apply(); ema.good = -1500; } }
  }

  function frame(now, force) {
    const ms = now - last; last = now; const dt = Math.min(.05, ms / 1000); t += dt; G.uTime.value = t; if (!force) adapt(ms);
    target = where(scrollY); s = env.calm || force ? target : damp(s, target, 6.5, dt); if (Math.abs(s - target) < 1e-5) s = target;
    ptr.sx = damp(ptr.sx, ptr.x, 4, dt); ptr.sy = damp(ptr.sy, ptr.y, 4, dt); kick = damp(kick, 0, 5, dt); flash = damp(flash, 0, 7, dt); fade = damp(fade, 1, 1.6, dt); G.uBeat.value = sound.beat(dt);
    draw(dt);
  }
  function draw(dt) {
    const i = Math.min(7, Math.floor(s)), p = i === 7 ? clamp(s - 7) : s - i, w = worlds[i], n = worlds[i + 1], r = stage.r; if (!w) return; r.info.reset();
    pose(w, cam, p); sway(cam, w.portal ? 1 - smooth(.8, .97, p) : 1);
    const look = { ...w.look }, extra = { mix: 0, flash: 0, fade, crt: 0, kick };
    const state = { dt, t, p, cam, ptr, sound: (n, v) => sound.fx(n, v), i };
    w.update(state); extra.flash = flash;
    if (n && w.portal && p > w.portal.from) {
      const q = p - 1; pose(n, cam2, q); n.update({ ...state, p: q, cam: cam2, ptr: { x: 0, y: 0, sx: 0, sy: 0 }, preview: true });
      n.before?.(r, cam2, q); r.setRenderTarget(stage.next); r.render(n.scene, cam2);
      if (w.portal.mesh) w.portal.mesh.material.uniforms.uOpen.value = smooth(w.portal.open[0], w.portal.open[1], p);
      const m = smooth(.82, .96, p); for (const k of ['exp', 'bloom', 'thr', 'vig', 'sat', 'soft', 'focus', 'grain', 'con']) look[k] = lerp(look[k], n.look[k], m); for (const k of ['shadow', 'high']) look[k] = look[k].map((v, j) => lerp(v, n.look[k][j], m));
      extra.mix = smooth(.975, .998, p);
    } else if (w.portal?.mesh) w.portal.mesh.material.uniforms.uOpen.value = 0;
    w.post?.(extra, p); w.before?.(r, cam, p); r.setRenderTarget(stage.main); r.render(w.scene, cam); stage.finish(look, extra); setPanels(i, p);
  }

  // Pointer: a tap acts on the world, a sideways drag spins it, up and down still scrolls.
  const ray = new T.Raycaster(); ray.layers.enableAll(); let sx = 0, sy = 0, lx = 0, moved = 0;
  addEventListener('pointermove', e => { ptr.x = e.clientX / W * 2 - 1; ptr.y = 1 - e.clientY / H * 2; if (ptr.down) { moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); const w = worlds[Math.min(7, Math.floor(s))]; if (Math.abs(e.clientX - sx) > 8) w?.drag?.((e.clientX - lx) / W); lx = e.clientX; } });
  canvas.addEventListener('pointerdown', e => { ptr.down = true; moved = 0; sx = lx = e.clientX; sy = e.clientY; ptr.x = sx / W * 2 - 1; ptr.y = 1 - sy / H * 2; });
  addEventListener('pointercancel', () => { ptr.down = false; moved = 99; });
  addEventListener('pointerup', e => {
    if (!ptr.down) return; ptr.down = false; if (moved > 10) return; goVideo(); act(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2);
  });
  function act(x, y) {
    const i = Math.min(7, Math.floor(s)), w = worlds[i], ndc = new T.Vector2(x, y); if (!w?.tap) return; pose(w, cam, s - i); ray.setFromCamera(ndc, cam);
    const out = w.tap(ray, ndc, { flash: v => { flash = env.calm ? v * .3 : v; }, kick: v => { kick = env.calm ? 0 : v; }, p: s - i }); if (out) sound.fx(out, 1);
  }
  addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === canvas) { e.preventDefault(); act(0, .1); } });

  const go = i => { scrollTo({ top: yOf(i, REST[i]) + 2, behavior: 'instant' }); s = Math.abs(where(scrollY) - s) > 1.2 ? where(scrollY) : s; fade = env.calm ? 1 : .0; };
  $$('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(+a.dataset.go); }));
  const sb = $('#sound'); sb.addEventListener('click', async () => { const on = await sound.toggle(cur); sb.setAttribute('aria-pressed', on); sb.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; goVideo(); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); sound.pause(document.hidden); });
  window.addEventListener('webglcontextlost', e => e.preventDefault());

  ctx.pick = song => { const e = $('#pick'); e.hidden = !song; if (song) { $('#pick b').textContent = song.t; $('#pick a').href = song.u; } sound.pick(song ? song.k : null); };
  worlds.forEach(w => w?.ready?.(ctx));
  window.gawne = { stage, worlds, G, cam, sound, act, at(v, frames = 1, dt = 1 / 30) { s = target = v; fade = 1; for (let k = 0; k < frames; k++) { t += dt; G.uTime.value = t; draw(dt); } } };
  if (window.TEST) { $('#load').remove(); document.body.classList.add('ready'); window.READY = true; return; }
  goVideo(); $('#load').classList.add('gone'); document.body.classList.add('ready'); setTimeout(() => $('#load')?.remove(), 1200); last = performance.now(); stage.r.setAnimationLoop(frame);
}
boot().catch(fallback);
