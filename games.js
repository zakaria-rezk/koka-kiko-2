/* ============================================================
   عالم كوكا وكيكو — الألعاب
   memory · puzzle · catch · coloring
   ============================================================ */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const SFX = window.SFX || { tap(){}, pop(){}, chime(){}, nope(){}, win(){} };

  const SCENES = [
    { key: 'pharaohs', img: 'assets/img/scene-pharaohs.webp', emoji: '🏺', name: 'فراعنة' },
    { key: 'heroes', img: 'assets/img/scene-heroes.webp', emoji: '🦸', name: 'أبطال' },
    { key: 'space', img: 'assets/img/scene-space.webp', emoji: '🚀', name: 'فضاء' },
    { key: 'fantasy', img: 'assets/img/scene-fantasy.webp', emoji: '🐉', name: 'فانتازيا' },
    { key: 'underwater', img: 'assets/img/scene-underwater.webp', emoji: '🐠', name: 'بحر' },
    { key: 'dream', img: 'assets/img/scene-dream.webp', emoji: '🎈', name: 'هلال' },
    { key: 'party', img: 'assets/img/scene-party.webp', emoji: '🎉', name: 'حفلة' }
  ];

  const FACES = [
    { key: 'f1', img: 'assets/img/faces/face-1.webp', emoji: '🤠', name: 'كيكو' },
    { key: 'f2', img: 'assets/img/faces/face-2.webp', emoji: '🎀', name: 'كوكا' },
    { key: 'f3', img: 'assets/img/faces/face-3.webp', emoji: '🤗', name: 'حضن' },
    { key: 'f4', img: 'assets/img/faces/face-4.webp', emoji: '😄', name: 'كيكو' },
    { key: 'f5', img: 'assets/img/faces/face-5.webp', emoji: '🤠', name: 'الاتنين' },
    { key: 'f6', img: 'assets/img/faces/face-6.webp', emoji: '🌸', name: 'كوكا' },
    { key: 'f7', img: 'assets/img/faces/face-7.webp', emoji: '😎', name: 'كيكو' },
    { key: 'f8', img: 'assets/img/faces/face-8.webp', emoji: '🎓', name: 'كوكا' },
    { key: 'f9', img: 'assets/img/koka-cut.webp', emoji: '🎀', name: 'كوكا', cut: true },
    { key: 'f10', img: 'assets/img/kiko-cut.webp', emoji: '🤠', name: 'كيكو', cut: true }
  ];

  /* ---------------- toast ---------------- */
  let toastEl = null;
  let toastTimer = 0;
  function toast(msg, ms = 2600) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), ms);
  }

  function winFx(el, msg, stars) {
    SFX.win();
    const r = el.getBoundingClientRect();
    if (window.confettiBurst) window.confettiBurst(r.left + r.width / 2, r.top + r.height / 3, 110);
    if (window.Progress) window.Progress.add(stars);
    toast(msg, 3200);
  }

  /* ---------------- tabs ---------------- */
  const tabs = $$('.tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      $$('.panel').forEach((p) => p.classList.toggle('is-active', p.id === 'panel-' + tab.dataset.tab));
      if (tab.dataset.tab === 'catch') Catch.reset();
    });
  });

  /* ============================================================
     1. MEMORY
     ============================================================ */
  const Memory = (() => {
    const grid = $('#memGrid');
    const movesEl = $('#memMoves');
    const pairsEl = $('#memPairs');
    const totalEl = $('#memTotal');
    let level = 4; // pairs
    let deck = [];
    let open = [];
    let lock = false;
    let moves = 0;
    let found = 0;

    function shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function build() {
      const picks = shuffle(FACES.slice()).slice(0, level);
      deck = shuffle(picks.concat(picks).map((s, i) => ({ ...s, uid: i })));
      open = []; lock = false; moves = 0; found = 0;
      movesEl.textContent = '0';
      pairsEl.textContent = '0';
      totalEl.textContent = String(level);
      grid.innerHTML = '';
      deck.forEach((card, i) => {
        const b = document.createElement('button');
        b.className = 'mcard';
        b.dataset.key = card.key;
        b.dataset.i = i;
        b.setAttribute('aria-label', 'كارت');
        b.innerHTML = `
          <span class="mcard__inner">
            <span class="mcard__face mcard__back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.7 6.1 20.8l1.2-6.6L2.4 9.6l6.7-.9z" fill="currentColor"/></svg></span>
            <span class="mcard__face mcard__front${card.cut ? ' mcard__front--cut' : ''}">
              <img src="${card.img}" alt="${card.name}" loading="lazy">
            </span>
          </span>`;
        b.addEventListener('click', () => flip(b));
        grid.appendChild(b);
      });
    }

    function flip(card) {
      if (lock || card.classList.contains('is-open') || card.classList.contains('is-done')) return;
      card.classList.add('is-open');
      SFX.pop();
      open.push(card);
      if (open.length === 2) {
        moves++;
        movesEl.textContent = String(moves);
        const [a, b] = open;
        if (a.dataset.key === b.dataset.key) {
          open = [];
          found++;
          pairsEl.textContent = String(found);
          a.classList.add('is-done'); b.classList.add('is-done');
          SFX.chime();
          if (found === level) {
            setTimeout(() => winFx(grid, 'كسبتوا! كل الأزواج ✨ +3 نجوم', 3), 340);
          }
        } else {
          lock = true;
          setTimeout(() => {
            a.classList.remove('is-open');
            b.classList.remove('is-open');
            open = [];
            lock = false;
          }, 720);
        }
      }
    }

    $('#memReset').addEventListener('click', build);
    $('#memLevel').addEventListener('click', (e) => {
      level = level === 4 ? 8 : 4;
      e.currentTarget.textContent = level === 4 ? 'مستوى أصعب' : 'مستوى أسهل';
      build();
      toast(level === 8 ? 'تمانية أزواج… يلا!' : 'أربعة أزواج');
    });
    build();
    return { build };
  })();

  /* ============================================================
     2. PUZZLE
     ============================================================ */
  const Puzzle = (() => {
    const board = $('#puzzle');
    const movesEl = $('#puzMoves');
    const peekBtn = $('#puzPeek');
    const shuffleBtn = $('#puzShuffle');
    const levelBtn = $('#puzLevel');
    let n = 3;
    let order = [];
    let sel = null;
    let moves = 0;
    let scene = SCENES[2];

    function solved() { return order.every((v, i) => v === i); }

    function paint() {
      board.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
      board.style.gridTemplateRows = `repeat(${n}, 1fr)`;
      board.innerHTML = '';
      order.forEach((piece, pos) => {
        const d = document.createElement('button');
        d.className = 'ptile';
        d.dataset.pos = pos;
        const row = Math.floor(piece / n);
        const col = piece % n;
        d.style.backgroundImage = `url("${scene.img}")`;
        d.style.backgroundSize = `${n * 100}% ${n * 100}%`;
        d.style.backgroundPosition = `${(col / (n - 1)) * 100}% ${(row / (n - 1)) * 100}%`;
        d.setAttribute('aria-label', 'قطعة ' + (pos + 1));
        d.addEventListener('click', () => pick(pos));
        board.appendChild(d);
      });
      board.classList.toggle('is-done', solved());
    }

    function pick(pos) {
      const tiles = $$('.ptile', board);
      if (solved()) return;
      if (sel === null) {
        sel = pos;
        tiles[pos].classList.add('is-sel');
        SFX.tap();
        return;
      }
      if (sel === pos) {
        tiles[pos].classList.remove('is-sel');
        sel = null;
        return;
      }
      const a = sel;
      sel = null;
      [order[a], order[pos]] = [order[pos], order[a]];
      moves++;
      movesEl.textContent = String(moves);
      SFX.pop();
      paint();
      if (solved()) {
        setTimeout(() => winFx(board, 'الصورة رجعت! +3 نجوم 🧩', 3), 200);
      }
    }

    function deal() {
      order = Array.from({ length: n * n }, (_, i) => i);
      do {
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
      } while (solved());
      sel = null;
      moves = 0;
      movesEl.textContent = '0';
      paint();
    }

    peekBtn.addEventListener('click', () => {
      board.classList.add('is-peek');
      peekBtn.disabled = true;
      setTimeout(() => { board.classList.remove('is-peek'); peekBtn.disabled = false; }, 1100);
    });
    shuffleBtn.addEventListener('click', () => { deal(); SFX.whoosh(); });
    levelBtn.addEventListener('click', () => {
      n = n === 3 ? 2 : 3;
      levelBtn.textContent = n === 2 ? '2×2' : '3×3';
      scene = SCENES[Math.floor(Math.random() * SCENES.length)];
      deal();
    });
    deal();
    return {};
  })();

  /* ============================================================
     3. CATCH THE STARS
     ============================================================ */
  const Catch = (() => {
    const cv = $('#catchCanvas');
    const ctx = cv.getContext('2d');
    const overlay = $('#catchOverlay');
    const startBtn = $('#catchStart');
    const scoreEl = $('#catchScore');
    const timeEl = $('#catchTime');
    const W = cv.width, H = cv.height;
    const DURATION = 45;

    let running = false;
    let raf = 0;
    let last = 0;
    let timeLeft = DURATION;
    let score = 0;
    let basketX = W / 2;
    let targetX = W / 2;
    let items = [];
    let spawnT = 0;
    let stars = [];
    let elapsed = 0;

    for (let i = 0; i < 60; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2 + 0.8, a: Math.random() * 0.6 + 0.3 });
    }

    function basketY() { return H - 120; }
    function basketW() { return 190; }

    function reset() {
      running = false;
      cancelAnimationFrame(raf);
      timeLeft = DURATION;
      score = 0;
      items = [];
      elapsed = 0;
      spawnT = 0;
      basketX = W / 2;
      targetX = W / 2;
      scoreEl.textContent = '0';
      timeEl.textContent = String(DURATION);
      overlay.classList.remove('is-hidden');
      startBtn.textContent = 'ابدأ اللعب';
      draw(0);
    }

    function start() {
      reset();
      running = true;
      overlay.classList.add('is-hidden');
      SFX.whoosh();
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }

    function spawn() {
      const kind = Math.random();
      const isBomb = kind < 0.12;
      const isMoon = kind > 0.86;
      items.push({
        x: 50 + Math.random() * (W - 100),
        y: -60,
        vy: (2.6 + Math.random() * 1.8 + elapsed * 0.05) * (isBomb ? 1.05 : 1),
        r: isMoon ? 30 : 26,
        type: isBomb ? 'bomb' : isMoon ? 'moon' : 'star',
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.08
      });
    }

    function starPath(x, y, r, rot = 0) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.46;
        const ang = rot - Math.PI / 2 + (i * Math.PI) / 5;
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    function draw(dt) {
      // sky
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#DFF6FF');
      g.addColorStop(1, '#B7E9FF');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      for (const s of stars) {
        ctx.globalAlpha = s.a * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // items
      for (const it of items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        if (it.type === 'bomb') {
          // gray rain cloud
          ctx.fillStyle = '#B9C4D6';
          ctx.beginPath();
          ctx.arc(-it.r * 0.5, 0, it.r * 0.6, 0, Math.PI * 2);
          ctx.arc(it.r * 0.45, -it.r * 0.1, it.r * 0.7, 0, Math.PI * 2);
          ctx.arc(0, -it.r * 0.4, it.r * 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#8FA0B8'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-it.r * 0.4, it.r * 0.5); ctx.lineTo(-it.r * 0.5, it.r * 0.9);
          ctx.moveTo(it.r * 0.1, it.r * 0.5); ctx.lineTo(0, it.r * 0.95); ctx.stroke();
        } else if (it.type === 'moon') {
          // balloon
          ctx.fillStyle = '#FF9EC4';
          ctx.beginPath(); ctx.ellipse(0, 0, it.r * 0.85, it.r, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#2B2140'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, it.r); ctx.lineTo(0, it.r * 1.5); ctx.stroke();
        } else {
          const sg = ctx.createLinearGradient(-it.r, -it.r, it.r, it.r);
          sg.addColorStop(0, '#FFE58A');
          sg.addColorStop(1, '#FFB01F');
          ctx.fillStyle = sg;
          starPath(0, 0, it.r, 0);
          ctx.fill();
        }
        ctx.restore();
      }

      // basket
      const bw = basketW();
      const by = basketY();
      ctx.save();
      ctx.translate(basketX, by);
      const bg = ctx.createLinearGradient(0, -40, 0, 70);
      bg.addColorStop(0, '#FFC53D');
      bg.addColorStop(1, '#FFAF00');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-bw / 2, 0);
      ctx.lineTo(bw / 2, 0);
      ctx.lineTo(bw / 2 - 26, 84);
      ctx.quadraticCurveTo(0, 100, -bw / 2 + 26, 84);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,36,.35)';
      ctx.lineWidth = 4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 46, 8);
        ctx.lineTo(i * 34, 80);
        ctx.stroke();
      }
      ctx.fillStyle = '#FFF6E5';
      ctx.beginPath();
      ctx.ellipse(0, 0, bw / 2, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      // face on the basket body
      ctx.fillStyle = '#3a2400';
      ctx.beginPath(); ctx.arc(-34, 34, 5.5, 0, Math.PI * 2); ctx.arc(34, 34, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2400'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 40, 17, 0.25, Math.PI - 0.25); ctx.stroke();
      // cheeks
      ctx.fillStyle = 'rgba(255,107,138,.55)';
      ctx.beginPath(); ctx.arc(-52, 46, 8, 0, Math.PI * 2); ctx.arc(52, 46, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function loop(now) {
      const dt = Math.min(48, now - last) / 16.67;
      last = now;
      elapsed += dt / 60;
      timeLeft -= dt / 60;
      if (timeLeft <= 0) { finish(); return; }
      timeEl.textContent = String(Math.ceil(timeLeft));

      basketX += (targetX - basketX) * Math.min(1, 0.22 * dt);
      spawnT += dt;
      if (spawnT > Math.max(16, 34 - elapsed * 2.2)) { spawnT = 0; spawn(); }

      const bw = basketW();
      const by = basketY();
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.vy * dt;
        it.rot += it.vr * dt;
        const caught = it.y + it.r > by - 26 && it.y - it.r < by + 60 && Math.abs(it.x - basketX) < bw / 2 + 8;
        if (caught) {
          if (it.type === 'bomb') {
            SFX.nope();
            if (navigator.vibrate) navigator.vibrate(40);
          } else {
            const pts = it.type === 'moon' ? 5 : 1;
            score += pts;
            scoreEl.textContent = String(score);
            SFX.pop();
          }
          items.splice(i, 1);
          continue;
        }
        if (it.y > H + 80) items.splice(i, 1);
      }
      draw(dt);
      raf = requestAnimationFrame(loop);
    }

    function finish() {
      running = false;
      cancelAnimationFrame(raf);
      const earned = Math.max(1, Math.min(5, Math.round(score / 8)));
      if (window.Progress) window.Progress.add(earned);
      SFX.win();
      if (window.confettiBurst) {
        const r = cv.getBoundingClientRect();
        window.confettiBurst(r.left + r.width / 2, r.top + r.height / 3, 110);
      }
      overlay.classList.remove('is-hidden');
      startBtn.textContent = 'تاني';
      overlay.querySelector('p').textContent = `جمعتوا ${score} نجمة! 🌟`;
      draw(0);
    }

    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      targetX = ((e.clientX - r.left) / r.width) * W;
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !running) return;
      const r = cv.getBoundingClientRect();
      targetX = ((e.clientX - r.left) / r.width) * W;
    });
    cv.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    startBtn.addEventListener('click', start);
    reset();
    return { reset };
  })();

  /* ============================================================
     4. COLORING
     ============================================================ */
  const Color = (() => {
    const cv = $('#colorCanvas');
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const pagesWrap = $('#colorPages');
    const swatches = $('#swatches');
    const pageName = $('#colorPageName');
    const PALETTE = ['#FF6B8A', '#FFC93C', '#4EE1B0', '#6C7BFF', '#A96BFF', '#FF8A3D', '#2FBF71', '#F5E8CE', '#8B5E3C', '#080a24', '#FFFFFF'];
    const PAGES = {
      koka: { file: 'assets/img/color/koka.png', name: 'كوكا' },
      kiko: { file: 'assets/img/color/kiko.png', name: 'كيكو' },
      both: { file: 'assets/img/color/both.png', name: 'الاتنين' },
      rocket: { file: 'assets/img/color-rocket.png', name: 'صاروخ' },
      fish: { file: 'assets/img/color-fish.png', name: 'سمكة' },
      star: { file: 'assets/img/color-star.png', name: 'نجمة' }
    };
    let color = PALETTE[0];
    let page = 'koka';
    let img = null;
    let mode = 'fill';
    let painting = false;
    let lastPt = null;

    function hexToRgb(h) {
      const n = parseInt(h.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function load(name) {
      page = name;
      pageName.textContent = PAGES[name].name;
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        img = im;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
      };
      im.onerror = () => {
        img = null;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = '#080a24';
        ctx.font = '700 40px "Baloo Bhaijaan 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('الرسمة مش جاهزة', cv.width / 2, cv.height / 2);
      };
      im.src = PAGES[name].file;
    }

    function isInk(d, i) {
      return d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114 < 150;
    }

    // لو الإصبع وقع على الخط نفسه، نلاقي أقرب بكسل مفتوح جنبه (مسافة صغيرة بس) ونصب من هناك
    function nearestOpen(d, w, h, sx, sy) {
      if (!isInk(d, (sy * w + sx) * 4)) return sy * w + sx;
      for (let r = 1; r <= 2; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const x = sx + dx, y = sy + dy;
            if (x < 0 || y < 0 || x >= w || y >= h) continue;
            const q = y * w + x;
            if (!isInk(d, q * 4)) return q;
          }
        }
      }
      return -1;
    }

    function floodFill(sx, sy, hex) {
      const w = cv.width, h = cv.height;
      sx = Math.max(0, Math.min(w - 1, Math.round(sx) || 0));
      sy = Math.max(0, Math.min(h - 1, Math.round(sy) || 0));
      const data = ctx.getImageData(0, 0, w, h);
      const d = data.data;
      const startPx = nearestOpen(d, w, h, sx, sy);
      if (startPx < 0) return;
      const start = startPx * 4;
      const t0 = d[start], t1 = d[start + 1], t2 = d[start + 2];
      const [r, g, b] = hexToRgb(hex);
      if (Math.abs(t0 - r) < 6 && Math.abs(t1 - g) < 6 && Math.abs(t2 - b) < 6) return;
      const tol = 62;
      const seen = new Uint8Array(w * h);
      const stack = [startPx];
      seen[startPx] = 1;
      while (stack.length) {
        const p = stack.pop();
        if (!(p >= 0 && p < w * h)) continue;
        const i = p * 4;
        if (Math.abs(d[i] - t0) > tol || Math.abs(d[i + 1] - t1) > tol || Math.abs(d[i + 2] - t2) > tol) continue;
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
        const x = p % w, y = (p - x) / w;
        let q;
        if (x > 0) { q = p - 1; if (!seen[q]) { seen[q] = 1; stack.push(q); } }
        if (x < w - 1) { q = p + 1; if (!seen[q]) { seen[q] = 1; stack.push(q); } }
        if (y > 0) { q = p - w; if (!seen[q]) { seen[q] = 1; stack.push(q); } }
        if (y < h - 1) { q = p + w; if (!seen[q]) { seen[q] = 1; stack.push(q); } }
      }
      ctx.putImageData(data, 0, 0);
    }

    function pos(e) {
      const r = cv.getBoundingClientRect();
      return {
        x: Math.round(((e.clientX - r.left) / r.width) * cv.width),
        y: Math.round(((e.clientY - r.top) / r.height) * cv.height)
      };
    }

    function paintStroke(p) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (lastPt) ctx.moveTo(lastPt.x, lastPt.y); else ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      lastPt = p;
    }

    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      const p = pos(e);
      if (mode === 'fill') {
        floodFill(p.x, p.y, color);
        SFX.pop();
      } else {
        painting = true;
        lastPt = null;
        paintStroke(p);
        SFX.tap();
      }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!painting) return;
      paintStroke(pos(e));
    });
    const stop = () => { painting = false; lastPt = null; };
    cv.addEventListener('pointerup', stop);
    cv.addEventListener('pointercancel', stop);
    cv.addEventListener('pointerleave', stop);

    PALETTE.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'swatch' + (i === 0 ? ' is-active' : '');
      b.style.background = c;
      b.setAttribute('aria-label', 'لون ' + (i + 1));
      b.addEventListener('click', () => {
        color = c;
        mode = 'fill';
        $$('.swatch', swatches).forEach((s) => s.classList.toggle('is-active', s === b));
        $('#toolFill') && $('#toolFill').classList.add('is-active');
        $('#toolBrush') && $('#toolBrush').classList.remove('is-active');
        SFX.tap();
      });
      swatches.appendChild(b);
    });

    pagesWrap.addEventListener('click', (e) => {
      const b = e.target.closest('.page-btn');
      if (!b) return;
      $$('.page-btn', pagesWrap).forEach((x) => x.classList.toggle('is-active', x === b));
      load(b.dataset.page);
      SFX.whoosh();
    });

    const fillBtn = $('#toolFill');
    const brushBtn = $('#toolBrush');
    if (fillBtn) fillBtn.addEventListener('click', () => { mode = 'fill'; fillBtn.classList.add('is-active'); brushBtn.classList.remove('is-active'); });
    if (brushBtn) brushBtn.addEventListener('click', () => { mode = 'brush'; brushBtn.classList.add('is-active'); fillBtn.classList.remove('is-active'); });

    $('#colorClear').addEventListener('click', () => { load(page); SFX.whoosh(); });
    $('#colorSave').addEventListener('click', () => {
      try {
        const a = document.createElement('a');
        a.download = 'koka-kiko-' + page + '.png';
        a.href = cv.toDataURL('image/png');
        a.click();
        toast('اتحفظت على جهازك 🎨');
        SFX.chime();
      } catch (err) {
        toast('مش عارف أحفظها هنا… خد سكرين شوت 😄');
      }
    });

    load('koka');
    return {};
  })();
})();
