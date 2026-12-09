/* SecondBrain landing page — interactions & scroll animations */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof window.gsap !== 'undefined';

  /* ---------- split intro title into characters ---------- */
  $$('.split').forEach(el => {
    el.innerHTML = [...el.textContent].map(c => `<span class="ch">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  });

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    if (hasGsap && window.ScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  const spacer = $('#introSpacer');
  const introLen = () => spacer.offsetHeight;
  const scrollToTarget = target => {
    if (lenis) lenis.scrollTo(target, { offset: typeof target === 'number' || target.id === 'about' ? 0 : -20 });
    else (typeof target === 'number' ? window.scrollTo({ top: target, behavior: 'smooth' }) : target.scrollIntoView({ behavior: 'smooth' }));
  };

  /* ---------- in-page anchor links ---------- */
  /* links without a destination do nothing (also covers cloned/ghost copies) */
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (id === '#') { e.preventDefault(); return; }
      const t = $(id);
      if (!t) return;
      e.preventDefault();
      scrollToTarget(id === '#top' || id === '#about' ? introLen() : t);
      closeMenu();
    });
  });

  /* ---------- header: compact + hide on scroll down ---------- */
  const header = $('.site-header');
  let lastY = 0;
  const onScroll = () => {
    const y = window.scrollY - introLen();
    header.classList.toggle('is-compact', y > 60);
    header.classList.toggle('is-hidden', y > 400 && y > lastY && !header.classList.contains('menu-open'));
    lastY = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- mobile menu + dropdown ---------- */
  const burger = $('#burger');
  function closeMenu() { header.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); }
  burger.addEventListener('click', () => {
    const open = !header.classList.contains('menu-open');
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
  });
  $$('.dropdown > button').forEach(btn => btn.addEventListener('click', () => {
    const dd = btn.parentElement; const open = !dd.classList.contains('is-open');
    dd.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open));
  }));
  document.addEventListener('click', e => { $$('.dropdown.is-open').forEach(dd => { if (!dd.contains(e.target)) dd.classList.remove('is-open'); }); });

  /* ---------- FAQ accordion ---------- */
  $$('.acc__q').forEach(q => q.addEventListener('click', () => {
    const item = q.parentElement; const open = !item.classList.contains('is-open');
    $$('.acc').forEach(a => { a.classList.remove('is-open'); $('.acc__q', a).setAttribute('aria-expanded', 'false'); });
    if (open) { item.classList.add('is-open'); q.setAttribute('aria-expanded', 'true'); }
    if (window.ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 500);
  }));

  /* ---------- subscribe form (front-end only) ---------- */
  $('#subForm').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('#email'); const msg = $('#subMsg');
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
    msg.classList.toggle('is-error', !ok);
    msg.textContent = ok ? 'Thanks for subscribing! Check your inbox soon.' : 'Please enter a valid email address.';
    if (ok) input.value = '';
  });

  /* ---------- counters ---------- */
  const runCounter = el => {
    const to = parseFloat(el.dataset.count); const suf = el.dataset.suffix || '';
    const dec = (el.dataset.count.split('.')[1] || '').length;
    if (!hasGsap || reduce) { el.textContent = to.toFixed(dec) + suf; return; }
    const o = { v: 0 };
    gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', onUpdate: () => { el.textContent = o.v.toFixed(dec) + suf; } });
  };
  const counterIO = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { runCounter(en.target); counterIO.unobserve(en.target); }
  }), { threshold: .6 });
  $$('main [data-count]').filter(el => !el.closest('.hero')).forEach(el => counterIO.observe(el));

  /* ==========================================================
     INTRO -> HERO MORPH (scroll-driven, reversible)
     Mirrors the Smart Animate between the two Figma frames.
     ========================================================== */
  const intro = $('#intro');
  const canvas = $('.intro__canvas');
  const make = cls => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); return d; };
  const paper = make('intro__paper'); intro.prepend(paper);
  const ghostLayer = make('intro__ghosts'); intro.appendChild(ghostLayer);
  const underLayer = make('intro__ghosts'); intro.insertBefore(underLayer, canvas);   // glow sits behind the robot

  const clamp = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const range = (p, a, b) => clamp((p - a) / (b - a));
  // layout box, ignoring transforms
  const box = el => {
    let x = 0, y = 0, n = el;
    while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };

  let items = [], headerH = 0, k = 1;

  const buildItems = () => {
    ghostLayer.textContent = underLayer.textContent = '';
    $$('.intro__canvas *', intro).forEach(el => { el.style.translate = el.style.scale = el.style.opacity = ''; });
    k = window.innerWidth > 760 ? Math.min(window.innerWidth / 1440, window.innerHeight / 980) : 1;
    canvas.style.setProperty('--k', k);

    // measure the header in its resting state
    const state = header.className;
    header.style.transition = 'none';
    header.classList.remove('is-compact', 'is-hidden', 'menu-open');
    headerH = header.offsetHeight;
    const L = introLen();
    items = [];

    const add = (srcSel, dstSel, opts = {}) => {
      const src = $(srcSel), dst = $(dstSel);
      if (!src || !dst) return;
      const s = src.getBoundingClientRect();
      const d = box(dst);
      if (!d.w || !s.width) { items.push({ src, fadeOnly: true }); return; }
      if (!dst.closest('.site-header')) d.y -= L;      // where it sits once the morph ends
      let ghost = null;
      if (opts.ghost) {
        ghost = dst.cloneNode(true);
        ghost.removeAttribute('id');
        Object.assign(ghost.style, { left: d.x + 'px', top: d.y + 'px', width: d.w + 'px', height: d.h + 'px' });
        (opts.under ? underLayer : ghostLayer).appendChild(ghost);
      }
      items.push({ ...opts, src, ghost, s: { x: s.left, y: s.top, w: s.width, h: s.height }, d });
    };

    // order = paint order of the ghosts
    add('.intro__glow', '.hero__glow', { ghost: true, under: true });
    add('.intro__robot', '.hero__robot');
    add('.intro__title', '.site-header .logo', { span: [.08, .92] });
    add('.intro__nav .nav-pill', '#mainNav', { span: [0, .5] });           // clears the way for the logo
    add('.intro__nav .nav-actions', '.site-header .nav-actions', { span: [0, .5] });
    add('.intro__users', '.hero__users', { ghost: true });
    add('.intro__stat', '.hero__badge', { ghost: true, center: true });

    // content that only exists on the second screen
    [['.hero__title', .55], ['.hero .hero__ctas', .68], ['.site-header .burger', .8]].forEach(([sel, from]) => {
      const el = $(sel); if (!el || !el.offsetWidth) return;
      const d = box(el); if (!el.closest('.site-header')) d.y -= L;
      const g = el.cloneNode(true); g.removeAttribute('id');
      Object.assign(g.style, { left: d.x + 'px', top: d.y + 'px', width: d.w + 'px' });
      ghostLayer.appendChild(g);
      items.push({ appear: g, from });
    });

    header.className = state;
    header.offsetHeight;
    header.style.transition = '';
  };

  let entrance = null, shown = true;
  const render = () => {
    const p = clamp(window.scrollY / introLen());
    const done = p >= .999;
    document.body.classList.toggle('is-morphing', !done);
    intro.style.visibility = done ? 'hidden' : 'visible';
    intro.style.pointerEvents = p > .5 ? 'none' : '';
    if (done) { shown = false; return; }
    if (p > 0 && entrance && entrance.progress() < 1) entrance.progress(1);
    if (!shown) shown = true;
    intro.classList.toggle('is-moving', p > 0);

    const t = reduce ? 0 : ease(range(p, .04, .94));
    const swap = ease(range(p, .3, .75));              // cross-fade old look -> new look
    const light = ease(range(p, .25, .8));
    paper.style.opacity = reduce ? p : light;
    paper.style.top = headerH + 'px';
    paper.style.transform = `translateY(${(1 - light) * 12}vh)`;

    items.forEach(it => {
      if (it.appear) {
        const a = ease(range(p, it.from, .98));
        it.appear.style.opacity = a;
        it.appear.style.translate = `0 ${(1 - a) * 60}px`;
        return;
      }
      if (it.fadeOnly) { it.src.style.opacity = 1 - range(p, 0, .3); return; }
      const { s, d } = it;
      const m = it.span && !reduce ? ease(range(p, ...it.span)) : t;
      let tx = d.x, ty = d.y, ratio = d.w / s.w;
      if (it.center) {                                 // stat -> ring badge: line up centres
        ratio = .9;
        tx = d.x + d.w / 2 - s.w * ratio / 2; ty = d.y + d.h / 2 - s.h * ratio / 2;
      }
      const x = lerp(s.x, tx, m), y = lerp(s.y, ty, m), sc = lerp(1, ratio, m);
      it.src.style.translate = `${(x - s.x) / k}px ${(y - s.y) / k}px`;
      it.src.style.scale = sc;
      if (it.ghost) {
        const gx = it.center ? x + s.w * sc / 2 - d.w / 2 : x;
        const gy = it.center ? y + s.h * sc / 2 - d.h / 2 : y;
        const gs = it.center ? lerp(.7, 1, t) : s.w * sc / d.w;
        it.ghost.style.translate = `${gx - d.x}px ${gy - d.y}px`;
        it.ghost.style.scale = gs;
        it.ghost.style.opacity = swap;
        it.src.style.opacity = 1 - swap;
      }
    });

    // splash-only details leave the stage
    const out = ease(range(p, 0, .3));
    [['.intro__tag', 220, 0], ['.intro__partner', 220, 0], ['.scroll-orb', 0, -80], ['.intro__hand', 0, -80], ['.intro__arrow', 0, -80]].forEach(([sel, x, y]) => {
      const el = $(sel, intro);
      el.style.opacity = 1 - out;
      el.style.translate = `${x * out}px ${y * out}px`;
    });
  };

  const rebuild = () => {
    if (entrance && entrance.progress() < 1) { entrance.progress(1); return; }   // onComplete rebuilds
    buildItems(); render(); onScroll();
  };
  window.addEventListener('scroll', render, { passive: true });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(rebuild, 120); });

  const startsAtTop = !location.hash && window.scrollY < 5;
  buildItems();
  if (startsAtTop && hasGsap && !reduce) {
    const entered = '.intro__glow, .intro__title .ch, .intro__robot, .intro__nav, .intro__users, .intro__tag, .intro__stat, .intro__partner, .scroll-orb, .intro__hand, .intro__arrow';
    entrance = gsap.timeline({
      defaults: { ease: 'expo.out' },
      onComplete: () => { gsap.set(entered, { clearProps: 'transform,translate,rotate,scale,opacity,visibility' }); rebuild(); }
    })
      .from('.intro__glow', { autoAlpha: 0, duration: 1.8 })
      .from('.intro__title .ch', { yPercent: 110, autoAlpha: 0, duration: 1.1, stagger: .045 }, 0.1)
      .from('.intro__robot', { yPercent: 18, autoAlpha: 0, duration: 1.4 }, 0.35)
      .from('.intro__nav', { y: -30, autoAlpha: 0, duration: .9 }, 0.5)
      .from('.intro__users, .intro__tag, .intro__stat, .intro__partner', { y: 24, autoAlpha: 0, duration: .9, stagger: .08 }, 0.8)
      .from('.scroll-orb', { autoAlpha: 0, duration: .8 }, 1)
      .from('.intro__hand, .intro__arrow', { autoAlpha: 0, duration: .6 }, 1.4);
  } else render();

  if (document.fonts) document.fonts.ready.then(() => { if (!entrance || entrance.progress() === 1) rebuild(); });

  // the orb plays the whole transition for you
  $('#enterBtn').addEventListener('click', () => {
    if (lenis) lenis.scrollTo(introLen(), { duration: 1.8 });
    else window.scrollTo({ top: introLen(), behavior: 'smooth' });
  });
  if (location.hash && $(location.hash)) {
    window.addEventListener('load', () => setTimeout(() => scrollToTarget(location.hash === '#about' ? introLen() : $(location.hash)), 80));
  }

  if (!hasGsap || !window.ScrollTrigger || reduce) return;
  gsap.registerPlugin(ScrollTrigger);

  /* hero parallax */
  // robots are cropped at the waist, so they only ever drift DOWN, behind the next section (no gap under them)
  gsap.fromTo('.hero__robot', { yPercent: 0 }, { yPercent: 22, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 } });
  gsap.fromTo('.hero__glow', { yPercent: 0 }, { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 } });
  gsap.to('.hero__grid', { backgroundPositionY: '-80px', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  const mm = gsap.matchMedia();

  /* ==========================================================
     FEATURES — cards fly out of the folder (pinned, desktop)
     ========================================================== */
  mm.add('(min-width: 901px)', () => {
    const stage = $('#featureStage');
    const pin = $('.features__pin');
    const cards = $$('.fcard');
    const finalX = [129, 430, 728, 1029].map(x => x - 578.5);
    const finalDy = [0, 76, 0, 77];
    const startX = [-70, -24, 24, 70];
    const startR = [-12, -5, 5, 12];
    let s = 1, H = 1000;
    const head = $('.features__head');

    const measure = () => {
      s = Math.min(1, (window.innerWidth - 32) / 1240);
      H = pin.clientHeight / s;
      stage.style.setProperty('--s', s);
      stage.style.height = H + 'px';
      $('.features').style.paddingBottom = Math.max(0, Math.round((folderEnd() + 500 - H) * s + 80)) + 'px';
    };
    const cardsTop = () => (head.offsetTop + head.offsetHeight) / s + 40;
    const folderStart = () => Math.max(cardsTop() + 120, H * .58);
    const folderEnd = () => cardsTop() + 400;
    measure();
    pin.style.overflow = 'clip visible';

    gsap.set(cards, { top: 0, y: () => folderStart() - 120, x: i => startX[i], rotate: i => startR[i], scale: .82 });
    gsap.set('.folder', { top: 0, y: folderStart });
    gsap.set('.folder-back', { top: 0, y: () => folderStart() - 40 });

    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: pin, start: 'top top', end: '+=140%', pin: true, scrub: 1, anticipatePin: 1,
        invalidateOnRefresh: true, onRefreshInit: measure
      }
    });
    tl.to('.folder', { y: folderEnd, duration: 1 }, 0)
      .to('.folder-back', { y: () => folderEnd() - 40, duration: 1 }, 0)
      .to(cards, { y: i => cardsTop() + finalDy[i], x: i => finalX[i], rotate: 0, scale: 1, duration: 1, stagger: .06 }, 0)
      .fromTo('.features__glow', { scale: .7, rotate: 0 }, { scale: 1.1, rotate: 40, duration: 1.2 }, 0)
      .fromTo('.folder__stat', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: .4, stagger: .1 }, .7);

    gsap.from('.features__head > *', { y: 40, autoAlpha: 0, duration: 1, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.features', start: 'top 75%' } });
    window.addEventListener('resize', measure);
    return () => { window.removeEventListener('resize', measure); pin.style.overflow = ''; $('.features').style.paddingBottom = ''; gsap.set([cards, '.folder', '.folder-back'], { clearProps: 'all' }); };
  });
  mm.add('(max-width: 900px)', () => {
    gsap.from('.fcard', { y: 60, autoAlpha: 0, duration: .9, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.fcards', start: 'top 85%' } });
    gsap.from('.folder', { y: 60, autoAlpha: 0, duration: .9, ease: 'expo.out', scrollTrigger: { trigger: '.folder', start: 'top 90%' } });
  });

  /* ==========================================================
     generic reveals
     ========================================================== */
  $$('.reveal-lines').forEach(h => {
    h.innerHTML = h.innerHTML.split(/<br\s*\/?>/i).map(l => `<span style="display:block;overflow:hidden;padding-bottom:.06em"><span class="rl" style="display:block">${l}</span></span>`).join('');
    gsap.from($$('.rl', h), { yPercent: 110, duration: 1.1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 82%' } });
  });
  $$('main [data-anim="fade"]').forEach(el => {
    if (el.closest('.hero')) return;
    gsap.from(el, { y: 40, autoAlpha: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  /* ORGANIZE */
  gsap.from('.organize__bg', { scaleX: 0, transformOrigin: 'right center', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.organize', start: 'top 70%' } });
  gsap.from('.organize__robot', { y: 140, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.organize', start: 'top 65%' } });
  gsap.fromTo('.organize__robot', { yPercent: 0 }, { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.organize', start: 'top 20%', end: 'bottom top', scrub: .6 } });
  gsap.fromTo('.organize__copy', { y: 50 }, { y: -50, ease: 'none', scrollTrigger: { trigger: '.organize', start: 'top bottom', end: 'bottom top', scrub: .6 } });

  /* WHY — gradient band dissolves into white as you scroll in (variant 1 → 2) */
  const whyTl = gsap.timeline({ scrollTrigger: { trigger: '.why', start: 'top 85%', end: 'top 15%', scrub: 1 } });
  whyTl.fromTo('.why__band', { autoAlpha: 1 }, { autoAlpha: 0, ease: 'none' }, 0)
    .fromTo('.why__title', { color: '#fafafa' }, { color: '#282323', ease: 'none' }, 0)
    .fromTo('.why__sub', { color: 'rgba(250,250,250,.85)' }, { color: '#4d4949', ease: 'none' }, 0);
  gsap.from('.why__robot', { y: 220, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.why__grid', start: 'top 75%' } });
  gsap.from('.why__glow', { scale: .4, autoAlpha: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.why__grid', start: 'top 75%' } });
  $$('.why__item').forEach((el, i) => {
    gsap.from(el, { x: (i % 2 ? 1 : -1) * 80, autoAlpha: 0, duration: 1.1, delay: (i > 1 ? .15 : 0), ease: 'expo.out', scrollTrigger: { trigger: '.why__grid', start: 'top 70%' } });
  });

  /* WORK SMARTER */
  gsap.from('.smarter__art > *', { y: 120, rotate: -10, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.smarter', start: 'top 70%' } });
  gsap.to('.smarter__art', { y: -14, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  gsap.from('.bullets li', { x: 60, autoAlpha: 0, duration: 1, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.bullets', start: 'top 80%' } });
  gsap.from('.smarter__glow', { autoAlpha: 0, duration: 1.6, scrollTrigger: { trigger: '.smarter', start: 'top 70%' } });

  /* HOW IT WORKS — stacked deck spreads into 4 steps (pinned, desktop) */
  mm.add('(min-width: 901px)', () => {
    const steps = $$('.step');
    const W = () => $('#steps').clientWidth;
    const k = () => W() / 1240;
    const finalLeft = [3, 299, 607, 903];
    const finalTop = [0, 33, 0, 33];
    const arrows = $$('.arw');
    arrows.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
    gsap.set(arrows, { autoAlpha: 0 });
    gsap.set(steps, { rotate: i => (i - 1.5) * 4, y: i => (3 - i) * -6 });
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: { trigger: '.how__pin', start: 'top top', end: '+=120%', pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true }
    });
    tl.to(steps, { x: i => (finalLeft[i] * k()) - (W() / 2 - 167), y: i => finalTop[i] * k(), rotate: 0, duration: 1, stagger: .05 }, .1)
      .to(arrows, { autoAlpha: 1, strokeDashoffset: 0, duration: .4, stagger: .12, ease: 'none' }, .9);
    return () => gsap.set([steps, arrows], { clearProps: 'all' });
  });
  /* the "How It Works" heading is deliberately not animated, so it can never be hidden */
  mm.add('(max-width: 900px)', () => {
    gsap.from('.step', { y: 60, autoAlpha: 0, duration: .9, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.steps', start: 'top 85%' } });
  });

  /* FAQ */
  gsap.from('.faq__title', { y: 50, autoAlpha: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.faq', start: 'top 75%' } });
  gsap.from('.acc', { y: 30, autoAlpha: 0, duration: .9, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: '.accordion', start: 'top 80%' } });

  /* CTA — Ready to Transform Your Productivity? */
  const ctaTl = gsap.timeline({ defaults: { ease: 'expo.out' }, scrollTrigger: { trigger: '.cta', start: 'top 70%' } });
  ctaTl.from('.t-ready', { x: -160, autoAlpha: 0, duration: 1.2 })
    .from('.t-to', { y: 40, autoAlpha: 0, duration: .8 }, .25)
    .from('.cta__robot', { y: 200, autoAlpha: 0, duration: 1.4 }, .1)
    .from('.cta__l2 .t-transform', { clipPath: 'inset(0 100% 0 0)', duration: 1.4, ease: 'power4.inOut' }, .35)
    .from('.t-your', { x: -100, autoAlpha: 0, duration: 1 }, .6)
    .from('.t-prod', { x: 120, autoAlpha: 0, duration: 1 }, .7);
  gsap.from('.cta__card', { y: 120, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.cta__card', start: 'top 92%' } });
  gsap.fromTo('.cta__robot', { yPercent: 0 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true } });

  /* footer */
  gsap.from('.footer__links ul, .subscribe', { y: 40, autoAlpha: 0, duration: 1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.footer', start: 'top 85%' } });

  /* ==========================================================
     LIQUID GLASS CURSOR — only on the second hero's heading.
     A glass lens follows the pointer with a little lag and
     stretches with its speed; inside it the text is magnified.
     ========================================================== */
  (() => {
    const title = document.querySelector('main .hero__title');
    if (!title || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const D = 200, K = 1.35;
    const lens = document.createElement('div');
    lens.className = 'glass-lens'; lens.setAttribute('aria-hidden', 'true');
    let clone = null, active = false, raf = 0, shown = 0;
    let px = 0, py = 0;                 // pointer, client coords
    let lx = 0, ly = 0, vx = 0, vy = 0; // lens centre (title coords) and its smoothed velocity

    const build = () => {
      if (!lens.isConnected) title.appendChild(lens);
      if (clone) clone.remove();
      clone = title.cloneNode(true);
      clone.querySelectorAll('.glass-lens').forEach(n => n.remove());
      clone.removeAttribute('id'); clone.setAttribute('aria-hidden', 'true'); clone.classList.add('glass-lens__text'); clone.classList.remove('is-glass');
      clone.querySelectorAll('*').forEach(el => { el.style.transform = ''; el.style.translate = ''; el.style.scale = ''; el.style.rotate = ''; el.style.opacity = ''; el.style.visibility = ''; });
      clone.style.width = title.offsetWidth + 'px';
      lens.appendChild(clone);
    };
    const frame = () => {
      const r = title.getBoundingClientRect();
      const tx = px - r.left, ty = py - r.top;
      if (!shown) { lx = tx; ly = ty; }
      const dx = tx - lx, dy = ty - ly;
      lx += dx * .2; ly += dy * .2;
      vx += (dx - vx) * .25; vy += (dy - vy) * .25;
      const sp = Math.min(Math.hypot(vx, vy), 60), ang = Math.atan2(vy, vx) * 180 / Math.PI;
      const st = 1 + sp * .0035;
      lens.style.transform = `translate(${lx - D / 2}px, ${ly - D / 2}px) rotate(${ang}deg) scale(${st * shown}, ${shown / st}) rotate(${-ang}deg)`;
      clone.style.transform = `translate(${D / 2 - lx * K}px, ${D / 2 - ly * K}px) scale(${K})`;
      lens.style.opacity = Math.min(1, shown * 1.4);
      shown += ((active ? 1 : 0) - shown) * .18;
      if (!active && shown < .01) { shown = 0; lens.style.opacity = 0; raf = 0; return; }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

    document.addEventListener('pointermove', e => {
      px = e.clientX; py = e.clientY;
      const r = title.getBoundingClientRect();
      const t = e.target;
      const inside = (t === title || title.contains(t)) && px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
      if (inside && !active) { build(); active = true; title.classList.add('is-glass'); }
      else if (!inside && active) { active = false; title.classList.remove('is-glass'); }
      if (inside || active || shown) wake();
    }, { passive: true });
    document.addEventListener('pointerleave', () => { active = false; title.classList.remove('is-glass'); }, true);
    window.addEventListener('blur', () => { active = false; title.classList.remove('is-glass'); });
  })();

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
