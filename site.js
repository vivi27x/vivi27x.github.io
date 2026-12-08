// Small, dependency-free interactions. The page works fully without this file.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  // 1. Fade in sections that start below the fold, as they scroll into view.
  //    Sections already on screen are never hidden.
  if ('IntersectionObserver' in window && !reduce) {
    const below = [...document.querySelectorAll('.reveal')]
      .filter(el => el.getBoundingClientRect().top > window.innerHeight * 0.92);
    below.forEach(el => el.classList.add('pending'));
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.remove('pending'); io.unobserve(e.target); }
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    below.forEach(el => io.observe(el));
  }

  // 2. Dot field behind the header: drifts slowly and bends toward the cursor.
  const canvas = document.getElementById('field');
  const ctx = canvas && canvas.getContext('2d');
  if (ctx) {
    const GAP = 24;
    let w = 0, h = 0, dots = [], color = '#000', running = false, onScreen = true;
    const mouse = { x: -1e4, y: -1e4 };
    const eased = { x: -1e4, y: -1e4 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      for (let y = GAP / 2; y < h; y += GAP) for (let x = GAP / 2; x < w; x += GAP) dots.push(x, y);
      color = getComputedStyle(document.documentElement).getPropertyValue('--dot').trim() || '#000';
    };

    const draw = now => {
      const t = now / 1000;
      eased.x += (mouse.x - eased.x) * 0.12;
      eased.y += (mouse.y - eased.y) * 0.12;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      for (let i = 0; i < dots.length; i += 2) {
        const bx = dots[i], by = dots[i + 1];
        const wave = reduce ? 0 : Math.sin(bx * 0.018 + t * 0.9) * Math.cos(by * 0.022 - t * 0.7);
        const dx = bx - eased.x, dy = by - eased.y;
        const pull = Math.exp(-(dx * dx + dy * dy) / 7000);   // 1 at the cursor, ~0 beyond ~150px
        const x = bx + dx * pull * 0.45;
        const y = by + dy * pull * 0.45 + wave * 2;
        const fade = Math.max(0, 1 - by / h);                // dissolve toward the content
        ctx.globalAlpha = Math.min(1, (0.10 + 0.06 * wave + 0.75 * pull) * fade);
        const s = 1.4 + 2.2 * pull;
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      if (running) requestAnimationFrame(draw);
    };

    const start = () => {
      if (!running && onScreen && !document.hidden && !reduce) { running = true; requestAnimationFrame(draw); }
    };
    const stop = () => { running = false; };

    resize();
    if (reduce) draw(0); else start();

    addEventListener('resize', () => { resize(); if (reduce) draw(0); });
    addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      if (eased.x < -5000) { eased.x = mouse.x; eased.y = mouse.y; }
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { mouse.x = mouse.y = -1e4; });
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; onScreen ? start() : stop(); }).observe(canvas);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { resize(); if (reduce) draw(0); });
  }

  // 3. Cursor ring that grows over links (mouse and trackpad only).
  const ring = document.getElementById('cursor');
  if (ring && finePointer && !reduce) {
    let x = -100, y = -100, rx = x, ry = y, raf = 0;
    const loop = () => {
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener('pointermove', e => {
      x = e.clientX; y = e.clientY;
      ring.classList.add('on');
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => ring.classList.remove('on'));
    document.addEventListener('pointerover', e => ring.classList.toggle('big', !!e.target.closest('a, summary')));
  }
})();
