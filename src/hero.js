import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, SphereGeometry, MeshBasicMaterial, Mesh,
  Vector3, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, Points,
  PointsMaterial, CanvasTexture, Sprite, SpriteMaterial, AdditiveBlending, Color
} from 'three';

// Cada ponto = um dos 18 módulos da plataforma. Os dourados são os 3 já entregues.
const N = 18;
const DELIVERED = new Set([2, 8, 14]);
const BLUE = new Color('#4da3ff');
const GOLD = new Color('#f2b94b');

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(.25, 'rgba(255,255,255,.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export function initHero(canvas, reduce) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    return false;
  }
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, .1, 100);
  camera.position.z = 7.5;
  const group = new Group();
  scene.add(group);
  const tex = glowTexture();

  // posições: esfera de Fibonacci com um pouco de ruído
  const pos = [];
  const R = 2.3;
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = i * 2.399963;
    const k = R * (.88 + ((i * 7919) % 13) / 13 * .3);
    pos.push(new Vector3(Math.cos(th) * rr * k, y * k, Math.sin(th) * rr * k));
  }

  // nós
  const nodes = [];
  const sphereGeo = new SphereGeometry(1, 20, 20);
  pos.forEach((p, i) => {
    const gold = DELIVERED.has(i);
    const col = gold ? GOLD : BLUE;
    const m = new Mesh(sphereGeo, new MeshBasicMaterial({ color: col, transparent: true, opacity: gold ? 1 : .55 }));
    const s = gold ? .13 : .075;
    m.scale.setScalar(s);
    m.position.copy(p);
    const glow = new Sprite(new SpriteMaterial({ map: tex, color: col, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: gold ? .9 : .35 }));
    glow.scale.setScalar(gold ? 1.3 : .55);
    glow.position.copy(p);
    group.add(m, glow);
    nodes.push({ m, glow, gold, s, base: gold ? 1.3 : .55, phase: i * 1.3 });
  });

  // arestas: cada nó liga aos 3 mais próximos
  const edges = [];
  const seen = new Set();
  pos.forEach((p, i) => {
    pos.map((q, j) => ({ j, d: p.distanceTo(q) })).filter(o => o.j !== i)
      .sort((a, b) => a.d - b.d).slice(0, 3).forEach(o => {
        const key = Math.min(i, o.j) + '-' + Math.max(i, o.j);
        if (!seen.has(key)) { seen.add(key); edges.push([i, o.j]); }
      });
  });
  const lp = [];
  edges.forEach(([a, b]) => lp.push(pos[a].x, pos[a].y, pos[a].z, pos[b].x, pos[b].y, pos[b].z));
  const lg = new BufferGeometry();
  lg.setAttribute('position', new Float32BufferAttribute(lp, 3));
  group.add(new LineSegments(lg, new LineBasicMaterial({ color: 0x4da3ff, transparent: true, opacity: .18 })));

  // pacotes de dados viajando pelas arestas
  const PK = 16;
  const pk = Array.from({ length: PK }, (_, i) => ({ e: (i * 5) % edges.length, t: (i * .137) % 1, v: .12 + (i % 5) * .035, dir: i % 2 ? 1 : -1 }));
  const pg = new BufferGeometry();
  pg.setAttribute('position', new Float32BufferAttribute(new Float32Array(PK * 3), 3));
  const packets = new Points(pg, new PointsMaterial({ size: .22, map: tex, color: 0xbfe0ff, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  group.add(packets);

  // poeira de fundo
  const D = 360;
  const dp = new Float32Array(D * 3);
  for (let i = 0; i < D; i++) {
    const r = 3.5 + Math.random() * 6, a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1);
    dp.set([r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)], i * 3);
  }
  const dg = new BufferGeometry();
  dg.setAttribute('position', new Float32BufferAttribute(dp, 3));
  const dust = new Points(dg, new PointsMaterial({ size: .035, color: 0x8fb8ee, transparent: true, opacity: .45, depthWrite: false }));
  scene.add(dust);

  // layout responsivo
  const host = canvas.parentElement;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const wide = w > 900;
    group.position.set(wide ? 2.6 : 0, wide ? 0 : -1.6, 0);
    group.scale.setScalar(wide ? 1 : .8);
    if (reduce) draw(0);
  }

  // mouse
  let mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', e => {
    mx = (e.clientX / innerWidth - .5) * 2;
    my = (e.clientY / innerHeight - .5) * 2;
  }, { passive: true });

  let rot = 0.6;
  function draw(dt, time = 0) {
    rot += dt * .12;
    tx += (mx - tx) * .04;
    ty += (my - ty) * .04;
    group.rotation.y = rot + tx * .35;
    group.rotation.x = ty * .2;
    dust.rotation.y = -rot * .3;
    nodes.forEach(n => {
      const k = n.gold ? 1 + Math.sin(time * 2 + n.phase) * .18 : 1 + Math.sin(time + n.phase) * .06;
      n.glow.scale.setScalar(n.base * k);
    });
    const arr = pg.attributes.position.array;
    pk.forEach((p, i) => {
      p.t += dt * p.v;
      if (p.t > 1) { p.t = 0; p.e = (p.e + 7 + i) % edges.length; p.dir = -p.dir; }
      const [a, b] = edges[p.e];
      const f = p.dir > 0 ? p.t : 1 - p.t;
      arr[i * 3] = pos[a].x + (pos[b].x - pos[a].x) * f;
      arr[i * 3 + 1] = pos[a].y + (pos[b].y - pos[a].y) * f;
      arr[i * 3 + 2] = pos[a].z + (pos[b].z - pos[a].z) * f;
    });
    pg.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }

  new ResizeObserver(resize).observe(host);
  resize();
  if (reduce) return true;

  let visible = true, last = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }).observe(host);
  (function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    if (!visible || document.hidden) return;
    draw(dt, now / 1000);
  })(last);
  return true;
}
