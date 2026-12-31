/* ============================================================
   كوكا وكيكو — shell (light version)
   ============================================================ */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------------- sound ---------------- */
  const Sound = (() => {
    let ctx = null;
    let on = store.get('kk2.sound', 'on') !== 'off';
    const boot = () => {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    };
    const tone = (freq, dur = 0.16, type = 'sine', gain = 0.11, delay = 0) => {
      if (!on) return;
      const c = boot();
      if (!c) return;
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    };
    return {
      get on() { return on; },
      toggle() { on = !on; store.set('kk2.sound', on ? 'on' : 'off'); if (on) tone(680, 0.12, 'sine', 0.1); return on; },
      tap() { tone(560, 0.09, 'triangle', 0.06); },
      pop() { tone(900, 0.1, 'square', 0.045); tone(1340, 0.08, 'sine', 0.035, 0.02); },
      chime() { tone(784, 0.14, 'sine', 0.08); tone(1046, 0.18, 'sine', 0.07, 0.09); },
      nope() { tone(220, 0.12, 'sine', 0.05); },
      win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, i * 0.09)); },
      whoosh() { tone(320, 0.2, 'sine', 0.045); }
    };
  })();
  window.SFX = Sound;

  /* ---------------- stars ---------------- */
  const starCount = $('#starCount');
  const starPill = $('#starPill');
  const Progress = {
    get() { return Number(store.get('kk2.stars', '0')) || 0; },
    add(n = 1) {
      const v = this.get() + n;
      store.set('kk2.stars', String(v));
      this.paint();
      starPill.classList.remove('is-pop');
      void starPill.offsetWidth;
      starPill.classList.add('is-pop');
      Sound.chime();
      return v;
    },
    paint() { if (starCount) starCount.textContent = this.get(); }
  };
  Progress.paint();
  window.Progress = Progress;

  /* ---------------- confetti ---------------- */
  const cCanvas = $('#confetti');
  const cctx = cCanvas.getContext('2d');
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const COLORS = ['#FFC53D', '#FF6B6B', '#45D6A4', '#4EC3F7', '#A78BFA', '#FF9EC4'];
  let parts = [];
  let raf = 0;

  function sizeConfetti() {
    cCanvas.width = Math.round(innerWidth * DPR);
    cCanvas.height = Math.round(innerHeight * DPR);
  }
  sizeConfetti();
  window.addEventListener('resize', sizeConfetti, { passive: true });

  function loopConfetti() {
    if (!parts.length) { cCanvas.classList.remove('is-on'); return; }
    cctx.clearRect(0, 0, cCanvas.width, cCanvas.height);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += 0.26 * DPR;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 0.007;
      if (p.life <= 0 || p.y > cCanvas.height + 40) { parts.splice(i, 1); continue; }
      cctx.save();
      cctx.translate(p.x, p.y);
      cctx.rotate(p.rot);
      cctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      cctx.fillStyle = p.color;
      if (p.round) { cctx.beginPath(); cctx.arc(0, 0, p.size, 0, Math.PI * 2); cctx.fill(); }
      else cctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
      cctx.restore();
    }
    raf = requestAnimationFrame(loopConfetti);
  }

  function burst(x, y, count = 70) {
    if (reduce) return;
    cCanvas.classList.add('is-on');
    sizeConfetti();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (Math.random() * 9 + 3) * DPR;
      parts.push({
        x: x * DPR, y: y * DPR,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 5 * DPR,
        size: (Math.random() * 4 + 2) * DPR,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        round: Math.random() > 0.5,
        life: 1
      });
    }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loopConfetti);
  }
  window.confettiBurst = burst;

  /* ---------------- magnetic ---------------- */
  if (fine && !reduce) {
    $$('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        el.style.transform = `translate(${dx * 10}px, ${dy * 10}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------------- rail drag ---------------- */
  $$('.rail').forEach((rail) => {
    let down = false, startX = 0, startLeft = 0, moved = 0;
    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true; moved = 0; startX = e.clientX; startLeft = rail.scrollLeft;
      rail.classList.add('is-drag');
    });
    rail.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      rail.scrollLeft = startLeft - dx;
    });
    const end = () => { down = false; rail.classList.remove('is-drag'); };
    rail.addEventListener('pointerup', end);
    rail.addEventListener('pointercancel', end);
    rail.addEventListener('pointerleave', end);
    rail.addEventListener('click', (e) => { if (moved > 8) { e.preventDefault(); e.stopPropagation(); } }, true);
  });

  /* ---------------- lightbox ---------------- */
  const lb = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbTitle = $('#lbTitle');
  const lbCap = $('#lbCap');
  const lbToggle = $('#lbToggle');
  let lbState = { real: '', cartoon: '', mode: 'real' };

  function paintLB() {
    lbImg.src = lbState.mode === 'cartoon' ? lbState.cartoon : lbState.real;
    const hasBoth = Boolean(lbState.cartoon);
    lbToggle.hidden = !hasBoth;
    if (hasBoth) lbToggle.textContent = lbState.mode === 'cartoon' ? 'شوفها حقيقي' : 'شوفها كرتون';
  }
  function openLB(opts) {
    lbState = { real: opts.real, cartoon: opts.cartoon || '', mode: 'real' };
    lbImg.alt = opts.title || '';
    lbTitle.textContent = opts.title || '';
    lbCap.textContent = opts.caption || '';
    paintLB();
    lb.hidden = false;
    document.body.classList.add('is-locked');
    Sound.pop();
  }
  function closeLB() {
    lb.hidden = true;
    document.body.classList.remove('is-locked');
  }
  lbToggle.addEventListener('click', () => {
    if (!lbState.cartoon) return;
    lbState.mode = lbState.mode === 'cartoon' ? 'real' : 'cartoon';
    paintLB();
    Sound.tap();
  });
  let lbTouch = null;
  lb.addEventListener('pointerdown', (e) => { lbTouch = { x: e.clientX, y: e.clientY }; });
  lb.addEventListener('pointerup', (e) => {
    if (!lbTouch || !lbState.cartoon) return;
    const dx = e.clientX - lbTouch.x;
    const dy = e.clientY - lbTouch.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      lbState.mode = lbState.mode === 'cartoon' ? 'real' : 'cartoon';
      paintLB();
      Sound.tap();
    }
    lbTouch = null;
  });
  $('#lbClose').addEventListener('click', closeLB);
  lb.addEventListener('click', (e) => { if (e.target === lb) closeLB(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lb.hidden) closeLB(); });

  $$('.scene').forEach((c) => c.addEventListener('click', () => {
    const img = c.querySelector('img');
    openLB({ real: img.currentSrc || img.src, title: c.dataset.title || '', caption: c.dataset.caption || '' });
  }));

  /* ---------------- album ---------------- */
  const ALBUM = [
    { real: 'assets/img/album/real-1.webp', title: 'يوم في الجنينة', caption: 'كوكا وكيكو مع الببغاء.' },
    { real: 'assets/img/album/real-2.webp', title: 'ضحكة', caption: 'لقطة ضحك من القلب.' },
    { real: 'assets/img/album/real-3.webp', title: 'مع بعض', caption: 'أحلى حاجة إنهم مع بعض.' },
    { real: 'assets/img/album/real-4.webp', title: 'لقطة', caption: 'من غير فلاتر ولا تعديل.' },
    { real: 'assets/img/album/real-5.webp', title: 'ذكرى', caption: 'يوم يستاهل يتفضل محفوظ.' },
    { real: 'assets/img/album/real-6.webp', title: 'يوم جميل', caption: 'لقطة صغيرة من يوم كبير.' },
    { real: 'assets/img/album/real-7.webp', title: 'عيلتنا', caption: 'كلنا في صورة واحدة.' },
    { real: 'assets/img/album/real-8.webp', title: 'صباح الخير', caption: 'وشوش صاحية ومبتسمة.' },
    { real: 'assets/img/album/real-9.webp', title: 'حكايتنا', caption: 'صورة بتحكي يوم كامل.' },
    { real: 'assets/img/album/cartoon-1.webp', cartoonOnly: true, title: 'فراعنة', caption: 'كوكا وكيكو في نسخة فرعونية.' }
  ];

  const albumRail = $('#albumRail');
  const photosSection = $('#photos');

  function buildAlbum() {
    if (!albumRail) return;
    for (const item of ALBUM) {
      const hasCartoon = Boolean(item.cartoon) && !item.cartoonOnly;
      const fig = document.createElement('figure');
      fig.className = 'shot';
      fig.innerHTML = `
        <button class="shot__media" aria-label="افتح الصورة كبيرة">
          <img class="shot__img" src="${item.real}" alt="${item.title}" loading="lazy" decoding="async">
          <img class="shot__img is-off" src="${hasCartoon ? item.cartoon : item.real}" alt="" loading="lazy" decoding="async" aria-hidden="true">
          <span class="shot__zoom" aria-hidden="true">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </span>
        </button>
        <div class="shot__bar">
          <span class="shot__label">${item.cartoonOnly ? 'كرتون' : 'حقيقي'}</span>
          ${hasCartoon ? '<button class="shot__toggle">شوفها كرتون</button>' : ''}
        </div>`;
      const imgs = fig.querySelectorAll('.shot__img');
      const label = fig.querySelector('.shot__label');
      const toggle = fig.querySelector('.shot__toggle');
      let mode = 'real';
      imgs[0].addEventListener('error', () => {
        fig.remove();
        if (photosSection && !albumRail.querySelector('.shot')) photosSection.hidden = true;
      });
      if (toggle) {
        toggle.addEventListener('click', () => {
          mode = mode === 'real' ? 'cartoon' : 'real';
          imgs[0].classList.toggle('is-off', mode === 'cartoon');
          imgs[1].classList.toggle('is-off', mode === 'real');
          label.textContent = mode === 'cartoon' ? 'كرتون' : 'حقيقي';
          toggle.textContent = mode === 'cartoon' ? 'شوفها حقيقي' : 'شوفها كرتون';
          Sound.tap();
        });
      }
      fig.querySelector('.shot__media').addEventListener('click', () => {
        openLB({ real: item.real, cartoon: hasCartoon ? item.cartoon : '', title: item.title, caption: item.caption });
      });
      albumRail.appendChild(fig);
    }
  }
  buildAlbum();

  /* ---------------- heart ---------------- */
  const heartBtn = $('#heartBtn');
  heartBtn.addEventListener('click', () => {
    heartBtn.classList.remove('is-beat');
    void heartBtn.offsetWidth;
    heartBtn.classList.add('is-beat');
    const r = heartBtn.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 90);
    Sound.win();
    Progress.add(1);
  });

  /* ---------------- tap feedback ---------------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.btn, .tab, .mini, .page-btn, .swatch, .tool');
    if (b) Sound.tap();
  });

  /* ---------------- service worker ---------------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }

  /* ---------------- motion ---------------- */
  const gsapReady = typeof window.gsap !== 'undefined';
  const STReady = gsapReady && typeof window.ScrollTrigger !== 'undefined';
  if (STReady) gsap.registerPlugin(ScrollTrigger);

  const bar = $('#topbar');
  const onScroll = () => bar.classList.toggle('is-stuck', scrollY > 20);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  if (gsapReady && !reduce) {
    const letters = $$('.hero__title .w');
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from('.hero__kicker', { y: -14, opacity: 0, duration: 0.5 }, 0.05)
      .from(letters, { yPercent: 60, opacity: 0, rotate: -5, duration: 0.85, stagger: 0.12, ease: 'back.out(1.9)' }, 0.15)
      .from('.hero__sub', { y: 14, opacity: 0, duration: 0.5 }, 0.5)
      .from('.hero__inner > .btn', { y: 16, opacity: 0, duration: 0.5 }, 0.6)
      .from('.pol', { y: 50, opacity: 0, scale: 0.9, duration: 0.8, stagger: 0.1, ease: 'back.out(1.6)' }, 0.65);

    if (STReady) {
      $$('.pol').forEach((el, i) => {
        gsap.to(el, {
          yPercent: (i + 1) * -5,
          ease: 'none',
          scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.7 }
        });
      });
      $$('.shead, .shot, .scene, .panel__head').forEach((el) => {
        gsap.from(el, {
          y: 26, opacity: 0, duration: 0.7, ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 90%' }
        });
      });
    }
  } else {
    $$('.pol').forEach((p) => { p.style.opacity = 1; });
  }
})();
