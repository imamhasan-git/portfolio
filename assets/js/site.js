/* Site behaviour, v2: intro, nav, reveals, the Expand mode (flip cards), count-ups,
   draggable stickers, custom cursor, command palette, video facades, copy-email,
   lightbox and the chart bootstraps for each page. Plain JavaScript, no libraries. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  /* ---------- Intro: count the rank down to #1 ---------- */
  const introNum = $('.intro-num');
  if (root.classList.contains('intro') && introNum) {
    const t0 = performance.now(), dur = 1150;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      introNum.textContent = Math.max(1, Math.round(100 - 99 * e));
      if (p < 1) requestAnimationFrame(tick);
      else $('.intro-rank').classList.add('won');
    };
    requestAnimationFrame(tick);
  }
  const introDelay = root.classList.contains('intro') ? 1900 : 0;

  /* ---------- Nav state, progress bar, active section ---------- */
  const nav = $('.nav');
  const bar = $('.progress');
  // The page height is measured only after layout (ResizeObserver), never on the first paint.
  let maxScroll = 0;
  const onScroll = () => {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 30);
    if (bar && maxScroll > 0) bar.style.setProperty('--p', Math.min(1, window.scrollY / maxScroll).toFixed(4));
  };
  if (bar && 'ResizeObserver' in window) {
    new ResizeObserver(() => { maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight); onScroll(); }).observe(document.body);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  requestAnimationFrame(onScroll);
  const navLinks = $$('.nav-links a[href^="#"]');
  if (navLinks.length && 'IntersectionObserver' in window) {
    // A section counts as "reached" once its top passes 40% of the screen. Tracked with an observer
    // (no layout reads on scroll), so off-screen sections can stay unrendered until needed.
    // Each menu item watches the blocks that belong to it; the last item (in page order) with a block
    // in the top 40% of the screen is the current one. Sub-sections cover their whole block, not just the heading.
    const extra = { '#work': ['.stack'], '#shipped': ['.phones', '.shipped-row'] };
    const owner = new Map();
    const links = navLinks.filter((a) => $(a.getAttribute('href')));
    links.forEach((a) => {
      const sel = a.getAttribute('href');
      [sel, ...(extra[sel] || [])].forEach((s) => { const n = $(s); if (n) owner.set(n, a); });
    });
    const inBand = new Set();
    const mark = () => {
      let cur = null;
      links.forEach((a) => { for (const [n, o] of owner) if (o === a && inBand.has(n)) { cur = a; break; } });
      navLinks.forEach((a) => a.classList.toggle('on', a === cur));
    };
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? inBand.add(e.target) : inBand.delete(e.target)));
      mark();
    }, { rootMargin: '0px 0px -60% 0px' });
    owner.forEach((_, n) => io.observe(n));
  }

  /* ---------- Mobile menu ---------- */
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  if (menuBtn && menu) {
    const setMenu = (open) => {
      menu.classList.toggle('open', open);
      menu.setAttribute('aria-hidden', !open);
      menuBtn.setAttribute('aria-expanded', open);
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  }

  /* ---------- Reveal on scroll ---------- */
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach((n) => io.observe(n));
  } else {
    $$('.reveal').forEach((n) => n.classList.add('in'));
  }

  /* ---------- Big section titles fill in as they scroll into view ---------- */
  const titles = $$('.big-title');
  if (titles.length && !reduced && 'IntersectionObserver' in window) {
    // Only titles on screen are measured, so the rest of the page is never forced to lay out.
    const live = new Set();
    let ticking = false;
    const fill = () => {
      ticking = false;
      const vh = window.innerHeight;
      live.forEach((t) => {
        const r = t.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.5)));
        t.style.setProperty('--p', (p * 100).toFixed(1) + '%');
      });
    };
    titles.forEach((t) => t.style.setProperty('--p', '0%'));
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (e.isIntersecting) live.add(e.target);
        else { live.delete(e.target); if (e.boundingClientRect.bottom <= 0) e.target.style.setProperty('--p', '100%'); }
      });
      if (!ticking) { ticking = true; requestAnimationFrame(fill); }
    });
    titles.forEach((t) => io.observe(t));
    window.addEventListener('scroll', () => { if (live.size && !ticking) { ticking = true; requestAnimationFrame(fill); } }, { passive: true });
  }

  /* ---------- Rotating word in the hero ---------- */
  const rot = $('.rotator');
  if (rot && !reduced) {
    const words = $$('span', rot);
    let i = 0;
    setTimeout(() => {
      rot.classList.add('live');
      words[0].classList.add('on');
      setInterval(() => {
        const cur = words[i];
        i = (i + 1) % words.length;
        cur.classList.remove('on'); cur.classList.add('out');
        setTimeout(() => cur.classList.remove('out'), 600);
        words[i].classList.add('on');
      }, 2200);
    }, introDelay + 1200);
  }

  /* ---------- Expand mode: flip every card, open every skill (button or S key) ---------- */
  const xToggle = $('.x-toggle');
  const setExpanded = (on) => {
    document.body.classList.toggle('expanded', on);
    if (xToggle) xToggle.setAttribute('aria-pressed', on);
    $$('.kpi.flipped').forEach((k) => k.classList.remove('flipped'));
    $$('.cap').forEach((c) => c.setAttribute('aria-expanded', on ? 'true' : 'false'));
  };
  const toggleExpanded = () => setExpanded(!document.body.classList.contains('expanded'));
  if (xToggle) xToggle.addEventListener('click', toggleExpanded);
  const typing = (e) => /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable;
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(e) && xToggle) toggleExpanded();
  });

  /* Single card flip: tap, click or Enter */
  $$('.kpi').forEach((k) => {
    if (!k.querySelector('.k-flip')) return;
    const flip = () => k.classList.toggle('flipped');
    k.addEventListener('click', (e) => { if (!finePointer) flip(); else if (e.detail === 0) flip(); });
    k.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  });

  /* ---------- Count-up numbers ---------- */
  const countUp = (n) => {
    const end = parseFloat(n.dataset.count);
    const dec = (n.dataset.count.split('.')[1] || '').length;
    const pre = n.dataset.prefix || '', suf = n.dataset.suffix || '';
    if (reduced) { n.textContent = pre + end.toFixed(dec) + suf; return; }
    const t0 = performance.now(), dur = 1600;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      n.textContent = pre + (end * e).toFixed(dec) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { countUp(e.target); io.unobserve(e.target); }
    }), { threshold: 0.5 });
    $$('[data-count]').forEach((n) => io.observe(n));
  } else $$('[data-count]').forEach(countUp);

  /* ---------- Skill cards ---------- */
  $$('.cap').forEach((c) => c.addEventListener('click', () => {
    c.setAttribute('aria-expanded', c.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
  }));

  /* ---------- Draggable stickers in the hero ---------- */
  const hint = $('.drag-hint');
  $$('.sticker').forEach((s) => {
    let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
    s.addEventListener('pointerdown', (e) => {
      drag = true; s.setPointerCapture(e.pointerId); s.classList.add('dragging');
      sx = e.clientX; sy = e.clientY;
      ox = parseFloat(s.style.getPropertyValue('--tx')) || 0;
      oy = parseFloat(s.style.getPropertyValue('--ty')) || 0;
      if (hint) hint.classList.add('gone');
    });
    s.addEventListener('pointermove', (e) => {
      if (!drag) return;
      s.style.setProperty('--tx', ox + e.clientX - sx + 'px');
      s.style.setProperty('--ty', oy + e.clientY - sy + 'px');
    });
    const end = () => {
      if (!drag) return;
      drag = false; s.classList.remove('dragging');
      s.style.setProperty('--rot', (Math.random() * 14 - 7).toFixed(1) + 'deg');
    };
    s.addEventListener('pointerup', end);
    s.addEventListener('pointercancel', end);
  });

  /* ---------- Custom cursor (mouse only) ---------- */
  if (finePointer && !reduced) {
    const cur = document.createElement('div');
    cur.className = 'cursor hide';
    cur.innerHTML = '<span></span>';
    document.body.appendChild(cur);
    const label = cur.firstChild;
    let x = -100, y = -100, cx = -100, cy = -100;
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY; cur.classList.remove('hide');
      const t = e.target.closest && e.target.closest('[data-cursor]');
      if (t && !t.querySelector('iframe')) { label.textContent = t.dataset.cursor; cur.classList.add('label'); }
      else cur.classList.remove('label');
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.add('hide'));
    window.addEventListener('pointerdown', () => cur.classList.add('press'));
    window.addEventListener('pointerup', () => cur.classList.remove('press'));
    const loop = () => {
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      cur.style.transform = `translate(${cx}px, ${cy}px)`;
      requestAnimationFrame(loop);
    };
    loop();

    /* Magnetic buttons */
    $$('.magnetic').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        b.style.translate = `${dx * 0.18}px ${dy * 0.28}px`;
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });

    /* Footer name lights up under the pointer */
    const giant = $('.giant');
    if (giant) giant.addEventListener('pointermove', (e) => {
      const r = giant.getBoundingClientRect();
      giant.style.setProperty('--gx', e.clientX - r.left + 'px');
      giant.style.setProperty('--gy', e.clientY - r.top + 'px');
    });
  }

  /* ---------- YouTube facades: the player loads only on click ---------- */
  $$('.video[data-yt]').forEach((v) => {
    const go = () => {
      if (v.querySelector('iframe')) return;
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${v.dataset.yt}?autoplay=1&rel=0&playsinline=1`;
      f.title = v.getAttribute('aria-label') || 'Video';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      v.appendChild(f);
      v.classList.add('playing');
    };
    v.addEventListener('click', go);
    v.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  /* ---------- Toast + copy email ---------- */
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  const say = (msg) => { toast.textContent = msg; toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('on'), 2200); };
  const EMAIL = 'imamhasan11047@gmail.com';
  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(EMAIL); say('Email copied: ' + EMAIL); }
    catch (err) { window.location.href = 'mailto:' + EMAIL; }
  };
  $$('[data-copy]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); copyEmail(); }));

  /* ---------- Command palette: Ctrl/Cmd + K ---------- */
  $$('.k-hint kbd').forEach((k) => { if (isMac && k.textContent === 'Ctrl') k.textContent = '⌘'; });
  const onHome = !!$('#results');
  const go = (hash) => { if (onHome) { const t = $(hash); if (t) t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); } else location.href = '/' + hash; };
  const actions = [
    ['Results', 'Section', () => go('#results')],
    ['Skills', 'Section', () => go('#skills')],
    ['Case studies', 'Section', () => go('#work')],
    ['My contents', 'Videos and writing', () => go('#shipped')],
    ['About', 'Section', () => go('#about')],
    ['Contact', 'Section', () => go('#contact')],
    ['Shopify app growth', 'Case study', () => { location.href = '/work/flexsync-shopify-app-growth'; }],
    ['Black Friday roundup', 'Case study', () => { location.href = '/work/black-friday-roundup'; }],
    ['Technical SEO & AI search', 'Case study', () => { location.href = '/work/technical-seo-ai-search'; }],
    ['AI-assisted video pipeline', 'Case study', () => { location.href = '/work/ai-video-pipeline'; }],
    ['Book a call', 'Calendly', () => window.open('https://calendly.com/imamhasan11047/intro-call', '_blank', 'noopener')],
    ['Copy my email', 'Email', copyEmail],
    ['LinkedIn', 'Profile', () => window.open('https://www.linkedin.com/in/imamhasan11/', '_blank', 'noopener')],
    ['GitHub', 'Profile', () => window.open('https://github.com/imamhasan-git', '_blank', 'noopener')],
    ['WhatsApp', 'Chat', () => window.open('https://wa.me/@imamhasan11', '_blank', 'noopener')],
    ['All my blog posts', 'Writing', () => window.open('https://wppool.dev/author/imam/', '_blank', 'noopener')],
  ];
  if (onHome) actions.splice(6, 0, ['Expand every card', 'Toggle · S', toggleExpanded]);
  const pal = document.createElement('div');
  pal.className = 'cmdk';
  pal.innerHTML = '<div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Jump to"><input type="text" placeholder="Jump to a section, case study or link…" aria-label="Search"><ul role="listbox"></ul><div class="cmdk-foot"><span>↑↓ move</span><span>↵ open</span><span>esc close</span></div></div>';
  document.body.appendChild(pal);
  const pin = $('input', pal), plist = $('ul', pal);
  let shown = [], sel = 0;
  const render = () => {
    const q = pin.value.trim().toLowerCase();
    shown = actions.filter(([t, k]) => !q || (t + ' ' + k).toLowerCase().includes(q));
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    plist.innerHTML = shown.map(([t, k], i) => `<li role="option" data-i="${i}" class="${i === sel ? 'on' : ''}" aria-selected="${i === sel}"><span>${t.replace(/&/g, '&amp;')}</span><small>${k}</small></li>`).join('') || '<li><span>Nothing found. Try "case" or "email".</span></li>';
  };
  const openPal = () => { pal.classList.add('on'); pin.value = ''; sel = 0; render(); setTimeout(() => pin.focus(), 10); };
  const closePal = () => pal.classList.remove('on');
  const runSel = () => { const a = shown[sel]; closePal(); if (a) a[2](); };
  pin.addEventListener('input', () => { sel = 0; render(); });
  pin.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, shown.length); render(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % Math.max(1, shown.length); render(); }
    if (e.key === 'Enter') { e.preventDefault(); runSel(); }
  });
  plist.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) { sel = +li.dataset.i; runSel(); } });
  pal.addEventListener('click', (e) => { if (e.target === pal) closePal(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.classList.contains('on') ? closePal() : openPal(); }
    if (e.key === 'Escape') closePal();
  });
  $$('.k-hint').forEach((h) => { h.style.cursor = 'pointer'; h.addEventListener('click', openPal); });

  /* ---------- Lightbox for screenshots ---------- */
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = '<div><img alt=""><p></p></div>';
  document.body.appendChild(lb);
  $$('.shot').forEach((s) => s.addEventListener('click', () => {
    const img = s.querySelector('img');
    lb.querySelector('img').src = img.src;
    lb.querySelector('img').alt = img.alt;
    lb.querySelector('p').textContent = s.querySelector('figcaption')?.textContent || '';
    lb.classList.add('on');
  }));
  lb.addEventListener('click', () => lb.classList.remove('on'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') lb.classList.remove('on'); });

  /* ---------- Case-study side nav ---------- */
  const links = $$('.story-nav a');
  if (links.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-40% 0px -55% 0px' });
    links.forEach((a) => { const t = $(a.getAttribute('href')); if (t) io.observe(t); });
  }

  /* ---------- Dhaka clock in the footer ---------- */
  const clock = $('[data-clock]');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' });
    const set = () => { clock.textContent = fmt.format(new Date()).toLowerCase(); };
    set(); setInterval(set, 30000);
  }

  /* ---------- A note for anyone who opens DevTools ---------- */
  try {
    console.log('%cHi there 👋', 'font: 700 22px system-ui; color: #2fd4bd');
    console.log('%cThis site is hand-written HTML, CSS and plain JavaScript, charts included.\nIf you are reading this, we would probably get along: imamhasan11047@gmail.com', 'font: 13px system-ui; color: #93a5bf');
  } catch (e) { /* ignore */ }

  /* ---------- Pause sliding bands while they are off-screen ---------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('paused', !e.isIntersecting)), { rootMargin: '100px' });
    $$('.ribbons, .marquee').forEach((n) => io.observe(n));
  }

  /* ---------- About: the timeline draws itself as you scroll ---------- */
  const tl = $('[data-timeline]');
  if (tl && !reduced && 'IntersectionObserver' in window) {
    const items = $$('li', tl);
    let t2 = false, onScreen = false;
    tl.style.setProperty('--tp', 0);
    const draw = () => {
      t2 = false;
      const r = tl.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (window.innerHeight * 0.7 - r.top) / r.height));
      tl.style.setProperty('--tp', p.toFixed(3));
      items.forEach((li) => li.classList.toggle('lit', li.getBoundingClientRect().top + 14 <= window.innerHeight * 0.7));
    };
    new IntersectionObserver((es) => {
      onScreen = es[0].isIntersecting;
      if (onScreen && !t2) { t2 = true; requestAnimationFrame(draw); }
    }).observe(tl);
    window.addEventListener('scroll', () => { if (onScreen && !t2) { t2 = true; requestAnimationFrame(draw); } }, { passive: true });
  } else if (tl) $$('li', tl).forEach((li) => li.classList.add('lit'));

  /* Languages: tap to say hello on touch screens */
  $$('.langs span').forEach((sp) => sp.addEventListener('click', () => {
    sp.classList.add('say');
    setTimeout(() => sp.classList.remove('say'), 1600);
  }));

  /* Trophy card tilts and shines under the mouse */
  if (finePointer && !reduced) {
    $$('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 10}deg) rotateX(${(0.5 - y) * 8}deg)`;
        card.style.setProperty('--sx', (x * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------- Contact: brew a chat. Drop (or tap) three topics into the cup ---------- */
  const brew = $('[data-brew]');
  if (brew) {
    const cup = $('[data-cup]', brew), hint = $('.brew-hint', brew), contact = brew.closest('.contact');
    const beans = $$('.bean', brew);
    const picked = [];
    const NEED = 3;
    const setHint = (html) => { hint.innerHTML = html; };
    const confetti = () => {
      if (reduced) return;
      const r = cup.getBoundingClientRect();
      const colors = ['#2fd4bd', '#7cf0de', '#ff6f61', '#ff9a8f', '#e9eff8', '#c8794a'];
      for (let i = 0; i < 42; i++) {
        const c = document.createElement('i');
        c.className = 'confetti';
        c.style.background = colors[i % colors.length];
        c.style.left = r.left + r.width / 2 + 'px';
        c.style.top = r.top + r.height * 0.3 + 'px';
        document.body.appendChild(c);
        const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 220;
        c.animate([
          { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
          { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v - 140}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${Math.cos(a) * v * 1.2}px, ${Math.sin(a) * v + 160}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },
        ], { duration: 1400 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => c.remove();
      }
    };
    const list = (arr) => arr.length === 1 ? arr[0] : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
    const reset = () => {
      picked.length = 0;
      cup.style.setProperty('--lvl', 0);
      cup.classList.remove('full');
      contact.classList.remove('ready');
      beans.forEach((b) => { b.classList.remove('in'); b.style.removeProperty('--tx'); b.style.removeProperty('--ty'); b.disabled = false; });
      setHint('<span>Drop three topics in the cup, or tap them.</span>');
    };
    const add = (b) => {
      if (picked.length >= NEED || b.classList.contains('in')) return;
      const br = b.getBoundingClientRect(), cr = cup.getBoundingClientRect();
      const ox = parseFloat(b.style.getPropertyValue('--tx')) || 0, oy = parseFloat(b.style.getPropertyValue('--ty')) || 0;
      b.style.setProperty('--tx', ox + (cr.left + cr.width / 2) - (br.left + br.width / 2) + 'px');
      b.style.setProperty('--ty', oy + (cr.top + cr.height * 0.45) - (br.top + br.height / 2) + 'px');
      b.classList.add('in');
      b.disabled = true;
      picked.push(b.textContent.trim());
      cup.style.setProperty('--lvl', picked.length / NEED);
      cup.classList.remove('hot'); void cup.offsetWidth; cup.classList.add('hot');
      if (picked.length < NEED) {
        setHint(`<span><b>${list(picked)}</b> in the cup. ${NEED - picked.length} more…</span>`);
      } else {
        cup.classList.add('full');
        contact.classList.add('ready');
        setTimeout(confetti, 350);
        setHint(`<span>Brewed: <b>${list(picked)}</b>. Pick a channel below and let's talk about it.</span><button type="button">Brew another</button>`);
        $('button', hint).addEventListener('click', reset);
      }
    };
    beans.forEach((b) => {
      let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false;
      b.addEventListener('pointerdown', (e) => {
        if (b.classList.contains('in')) return;
        down = true; moved = false; b.setPointerCapture(e.pointerId);
        sx = e.clientX; sy = e.clientY;
        ox = parseFloat(b.style.getPropertyValue('--tx')) || 0; oy = parseFloat(b.style.getPropertyValue('--ty')) || 0;
      });
      b.addEventListener('pointermove', (e) => {
        if (!down) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true; b.classList.add('dragging');
        b.style.setProperty('--tx', ox + dx + 'px'); b.style.setProperty('--ty', oy + dy + 'px');
        const cr = cup.getBoundingClientRect();
        cup.classList.toggle('near', Math.hypot(e.clientX - (cr.left + cr.width / 2), e.clientY - (cr.top + cr.height / 2)) < 110);
      });
      const end = () => {
        if (!down) return;
        down = false; b.classList.remove('dragging');
        const near = cup.classList.contains('near');
        cup.classList.remove('near');
        if (!moved || near) add(b);
      };
      b.addEventListener('pointerup', end);
      b.addEventListener('pointercancel', () => { down = false; b.classList.remove('dragging'); cup.classList.remove('near'); });
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); add(b); } });
    });
    cup.addEventListener('click', () => { const next = beans.find((b) => !b.classList.contains('in')); if (next && picked.length < NEED) add(next); });
  }

  /* ---------- Charts ---------- */
  const D = window.SITE_DATA;
  const C = window.Charts;
  if (!D || !C) return;
  const md = (s) => { const [mm, dd] = s.split('-'); return `${+dd} ${['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+mm]}`; };
  const ym = (s) => { const [y, m] = s.split('-'); return `${['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m]} ${y.slice(2)}`; };
  const fx = D.flexsync, rd = D.roundup;

  $$('[data-spark]').forEach((h) => {
    const k = h.dataset.spark;
    if (k === 'flexsync') C.spark(h, fx.map((r) => r.i));
    if (k === 'roundup') C.spark(h, rd.y2026.map((r) => r[1]), { invert: true, compare: rd.y2025.map((r) => r[1]), min: 5, max: 32 });
  });

  const card = (id, fn) => { const h = document.getElementById(id); if (h) fn(h); };
  card('viz-flexsync', (h) => C.line(h, {
    labels: fx.map((r) => r.m), series: [{ name: 'Impressions', cls: 'after', values: fx.map((r) => r.i), area: true }],
    yMin: 0, yMax: 21000, height: 200, margin: { t: 10, r: 6, b: 24, l: 6 }, xEvery: 5, xFormat: ym, tipLabel: ym,
    format: (v) => v.toLocaleString('en-US') + ' impr.',
  }));
  card('viz-roundup', (h) => C.line(h, {
    labels: rd.y2026.map((r) => r[0]),
    series: [
      { name: 'Last season', cls: 'before', values: rd.y2025.map((r) => r[1]) },
      { name: 'This season', cls: 'after', values: rd.y2026.map((r) => r[1]) },
    ],
    invert: true, yMin: 5, yMax: 32, height: 200, margin: { t: 10, r: 6, b: 24, l: 6 }, xEvery: 12, xFormat: md, tipLabel: md,
    format: (v) => 'pos ' + v.toFixed(1),
  }));
  card('viz-seo', (h) => C.bars(h, {
    height: 190, groups: [
      { label: 'Indexed pages', before: 246, after: 387 },
      { label: 'Crawled, not indexed', before: 616, after: 213 },
    ],
  }));
  card('viz-video', (h) => C.bars(h, {
    height: 190, groups: [
      { label: 'Short: typical lifetime views', before: 400, after: 700, fmt: (v) => (v === 400 ? '100-400' : '~700') },
    ],
  }));

  card('chart-flexsync', (h) => {
    const draw = (metric) => {
      h.innerHTML = '';
      const vals = fx.map((r) => r[metric]);
      C.line(h, {
        labels: fx.map((r) => r.m), series: [{ name: metric === 'i' ? 'Impressions' : 'Clicks', cls: 'after', values: vals, area: true, dots: [0, vals.length - 1] }],
        yMin: 0, yMax: metric === 'i' ? 22000 : 100, yTicks: metric === 'i' ? [0, 5000, 10000, 15000, 20000] : [0, 25, 50, 75, 100],
        yFormat: (t) => (t >= 1000 ? t / 1000 + 'k' : t), xEvery: 3, xFormat: ym, tipLabel: ym,
        format: (v) => v.toLocaleString('en-US'), height: 360,
        annotations: [{ i: 3, v: vals[3], text: 'I take over', anchor: 'start' }],
      });
    };
    draw('i');
    $$('[data-metric]').forEach((b) => b.addEventListener('click', () => {
      $$('[data-metric]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      draw(b.dataset.metric);
    }));
  });
  card('chart-roundup', (h) => C.line(h, {
    labels: rd.y2026.map((r) => r[0]),
    series: [
      { name: 'Last season (old page)', cls: 'before', values: rd.y2025.map((r) => r[1]) },
      { name: 'This season (rebuilt)', cls: 'after', values: rd.y2026.map((r) => r[1]), area: false },
    ],
    invert: true, yMin: 1, yMax: 32, yTicks: [1, 10, 20, 30], yFormat: (t) => '#' + t, xEvery: 7, xFormat: md, tipLabel: md,
    format: (v) => 'avg. position ' + v.toFixed(1), height: 360,
  }));
  card('chart-headterm', (h) => {
    const pts = rd.head;
    C.line(h, {
      labels: pts.map((r) => r.d),
      series: [{ name: '"best wordpress black friday deals 2026"', cls: 'after', values: pts.map((r) => (r.p == null ? null : Math.min(r.p, 30))), steps: true, dots: pts.map((r, i) => (r.p != null && r.p < 1.5 ? i : -1)).filter((i) => i >= 0) }],
      invert: true, yMin: 1, yMax: 30, yTicks: [1, 10, 20, 30], yFormat: (t) => '#' + t, xEvery: 6, xFormat: md, tipLabel: md,
      format: (v) => (v >= 30 ? '30+' : '#' + (Math.round(v * 10) / 10)), height: 300,
    });
  });
  card('chart-seo', (h) => C.bars(h, {
    height: 330, groups: [
      { label: 'Indexed pages', before: 246, after: 387, delta: '+57%' },
      { label: 'Crawled, not indexed', before: 616, after: 213, delta: '-65%' },
      { label: 'AI citations, app content (30 days)', before: 90, after: 190, delta: '2.1x' },
    ],
  }));
  card('chart-video', (h) => C.bars(h, {
    height: 300, groups: [
      { label: 'Typical Short (lifetime) vs best Short (first 3 days)', before: 400, after: 700, fmt: (v) => (v === 400 ? '100-400' : '~700'), delta: 'views' },
    ],
  }));
})();
