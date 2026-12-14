(function () {
  const root = document.documentElement;
  document.getElementById('ano').textContent = new Date().getFullYear();

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Hero 3D (se WebGL falhar, a página continua funcionando sem ele)
  const canvas = document.getElementById('hero-canvas');
  if (canvas) {
    let ok = false;
    try { ok = !!(window.KS && KS.initHero(canvas, reduce)); } catch (e) { ok = false; }
    if (!ok) canvas.remove();
  }

  // Sem GSAP (bloqueado ou offline): mostra tudo sem animação
  if (!window.gsap || !window.ScrollTrigger) { root.classList.remove('js'); return; }
  if (reduce) return;

  gsap.registerPlugin(ScrollTrigger);

  // Rolagem suave
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      a.addEventListener('click', e => {
        const el = document.querySelector(a.getAttribute('href'));
        if (!el) return;
        e.preventDefault();
        lenis.scrollTo(el, { offset: -10 });
      });
    });
  }

  // Barra de progresso
  gsap.to('.progress', { scaleX: 1, ease: 'none',
    scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  // Nome: letra por letra
  const h1 = document.getElementById('nome');
  const text = h1.textContent;
  h1.textContent = '';
  text.split(' ').forEach((word, wi, arr) => {
    const w = document.createElement('span');
    w.className = 'w';
    w.setAttribute('aria-hidden', 'true');
    [...word].forEach(ch => {
      const c = document.createElement('span');
      c.className = 'c';
      c.textContent = ch;
      w.appendChild(c);
    });
    h1.appendChild(w);
    if (wi < arr.length - 1) h1.appendChild(document.createTextNode(' '));
  });
  gsap.set('.hero h1 .c', { yPercent: 115 });
  gsap.timeline({ defaults: { ease: 'power3.out' } })
    .to('.hero h1 .c', { yPercent: 0, duration: 1, stagger: 0.035 }, 0.1)
    .to('[data-hero]', { opacity: 1, y: 0, duration: 0.9, stagger: 0.12 }, 0.5);

  // Hero some devagar ao rolar
  gsap.to('#hero-canvas', { opacity: 0.1, scale: 1.08, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-in', { y: -60, opacity: 0.2, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });

  // Aparecer ao rolar
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 90%', once: true,
    onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', overwrite: true })
  });

  // Contadores
  document.querySelectorAll('[data-count]').forEach(el => {
    const target = +el.dataset.count, pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const o = { v: 0 };
    el.textContent = pre + '0' + suf;
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () =>
      gsap.to(o, { v: target, duration: 1.6, ease: 'power2.out',
        onUpdate: () => { el.textContent = pre + Math.round(o.v) + suf; } }) });
  });

  // Trajetória: rolagem horizontal fixa no desktop
  const journey = document.getElementById('trajetoria');
  const track = journey.querySelector('.journey-track');
  const bar = journey.querySelector('.journey-bar i');
  ScrollTrigger.matchMedia({
    '(min-width: 900px)': function () {
      journey.classList.add('is-h');
      const dist = () => track.scrollWidth - innerWidth;
      gsap.to(track, { x: () => -dist(), ease: 'none',
        scrollTrigger: { trigger: journey, start: 'top top', end: () => '+=' + dist(), pin: '.journey-pin',
          scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: self => gsap.set(bar, { scaleX: self.progress }) } });
      return () => journey.classList.remove('is-h');
    }
  });

  // Cards: brilho que segue o mouse + leve inclinação (só com mouse)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', x * 100 + '%');
        card.style.setProperty('--my', y * 100 + '%');
        gsap.to(card, { rotationY: (x - 0.5) * 6, rotationX: (0.5 - y) * 6, transformPerspective: 900, duration: 0.4, overwrite: 'auto' });
      });
      card.addEventListener('pointerleave', () =>
        gsap.to(card, { rotationX: 0, rotationY: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' }));
    });

    // Botões magnéticos
    document.querySelectorAll('.magnetic').forEach(b => {
      const xTo = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3' });
      const yTo = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3' });
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.25);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
      });
      b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
