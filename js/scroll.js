// Scroll effects for the home pages. The page is complete without this file.
// It does nothing when the visitor asks for reduced motion.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const main = document.querySelector('main');
  const $ = s => main.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return parent.appendChild(e);
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - (1 - t) ** 3;

  document.documentElement.classList.add('motion');

  // The hero stays in place while the tournament plays to its end in the phone.
  // The page reserves this space with an inline script after the hero, before the first paint.
  const hero = $('.hero'), pin = $('.hero-pin');
  // A late font can still change the page height, and Safari does not correct the scroll for that.
  // Go to the link target again after each early layout, until the visitor acts.
  let target = location.hash && document.getElementById(location.hash.slice(1));
  const toTarget = () => { if (target) target.scrollIntoView({ behavior: 'instant' }); };
  for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { target = null; }, { once: true, passive: true });
  addEventListener('load', () => setTimeout(() => { target = null; }, 600));
  toTarget();
  const fades = [...hero.querySelectorAll('[data-in]')].map(e => ({ e, a: +e.dataset.in, b: +(e.dataset.out ?? 9) }));
  const draws = [...hero.querySelectorAll('[data-draw]')].map(e => { e.style.strokeDasharray = 1; const [a, b] = e.dataset.draw.split(' ').map(Number); return { e, a, b }; });
  const worlds = hero.querySelectorAll('.world');
  let view = innerHeight, wide0 = innerWidth, pinFrom = 0, pinLength = 1, played = -1;
  const part = (t, a, b) => clamp((t - a) / (b - a));
  const smooth = t => t * t * (3 - 2 * t);

  // Write a style only when it changes. An unchanged write can still cost a repaint.
  const set = (e, k, v) => { const c = e.was ??= {}; if (c[k] !== v) e.style[k] = c[k] = v; };
  const press = $('.press'), tapMark = $('.tap'), done = $('.done'), quarters = $('.quarters'), bigCup = $('.hero-cup'), glow = $('.glow');

  const showPlay = t => {
    for (const { e, a, b } of fades) set(e, 'opacity', a < 0 ? 1 - part(t, b, b + .03) : Math.min(part(t, a, a + .03), 1 - part(t, b, b + .03)));
    for (const { e, a, b } of draws) set(e, 'strokeDashoffset', 1 - part(t, a, b));
    // The bracket slides 345 units: the final moves from the edge into the phone.
    const pan = smooth(part(t, .42, .64));
    for (const w of worlds) set(w, 'transform', `translate3d(${-w.dataset.slide * pan}%,0,0)`);
    set(quarters, 'opacity', 1 - pan);
    const tap = Math.max(Math.sin(Math.PI * part(t, .08, .2)), Math.sin(Math.PI * part(t, .6, .7)));
    set(press, 'transform', `scale(${1 - tap * .08})`);
    set(tapMark, 'opacity', tap * .55);
    set(done, 'width', 471 + 94 * part(t, .2, .26) + 95 * part(t, .7, .76) + 'px');
    const win = part(t, .84, 1);
    set(bigCup, 'transform', `scale(${1 + .22 * Math.sin(Math.PI * win)}) rotate(${Math.sin(win * Math.PI * 4) * 9}deg)`);
    set(glow, 'transform', `scale(${1 + 1.2 * win})`);
    set(glow, 'opacity', win && win < 1 ? .8 * (1 - win) : 0);
  };

  // The trophy route: from the hero trophy, down the gutter, to the podium.
  // It is five short runs. Each one slides out from behind its own edge, so no run is redrawn.
  const route = main.appendChild(document.createElement('div'));
  route.className = 'route';
  route.setAttribute('aria-hidden', 'true');
  const makeCup = (name, parent) => {
    const cup = make('svg', { class: name, viewBox: '-26 -26 52 52', width: 52, height: 52 }, parent);
    make('circle', { r: 24, fill: '#FFB909', stroke: '#fff', 'stroke-width': 3 }, cup);
    make('path', { d: 'M-8-11H8v8a8 8 0 0 1-16 0zM0 5v6M-6 12H6M-8-8h-5q0 8 7 9M8-8h5q0 8-7 9', fill: 'none', stroke: '#1B2A49', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, cup);
    return cup;
  };
  const cup = makeCup('cup', route);

  // On phones there is no gutter for the route. The trophy runs along the header line instead,
  // passes one dot for each section, and then jumps to the podium.
  const small = matchMedia('(max-width:599px)');
  const trail = document.querySelector('.site-header').appendChild(document.createElement('div'));
  trail.className = 'trail idle';
  trail.setAttribute('aria-hidden', 'true');
  const trailLine = trail.appendChild(document.createElement('b')), rider = document.createElement('span');
  makeCup('', rider);
  rider.className = 'off';
  const winner = makeCup('landed', $('.get'));
  winner.setAttribute('aria-hidden', 'true');
  let phone = false, trailFrom = 0, trailTo = 1, dots = [], jump = null;

  const headings = [...main.querySelectorAll('.band h2')];
  const colours = [['.hero', '#1CCFCF'], ['.steps', '#12A8AD'], ['.formats', '#12A8AD'], ['.facts', '#12A8AD'], ['.cards', '#12A8AD'], ['.poster', '#1B2A49'], ['.split', '#12A8AD'], ['.get', '#1CCFCF']];
  let length = 0, table = [], nodes = [], runs = [], points = [], size = 1, at = -1, goal = 0, landed = false, frame = 0, clock = 0;

  const layout = () => {
    // Phone browsers change the height when the address bar hides. Ignore that.
    if (innerWidth !== wide0 || Math.abs(innerHeight - view) > 130) { wide0 = innerWidth; view = innerHeight; }
    const rise = Math.min(main.offsetTop, view - hero.offsetHeight);
    hero.style.top = rise + 'px';
    pinLength = view * .6; // How long the hero stays in place.
    pin.style.height = hero.offsetHeight + pinLength + 'px';
    toTarget();
    pinFrom = main.offsetTop - rise;
    const box = main.getBoundingClientRect(), W = box.width, H = box.height;
    const rect = e => { const r = e.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }; };

    // Measure the hero trophy where it rests after the pinned scroll.
    const cupPlace = () => {
      set(bigCup, 'transform', '');
      const c = rect(bigCup), h = rect(hero), p = rect(pin);
      return { ...c, y: c.y + p.y + p.h - h.y - h.h };
    };
    const measureMovers = () => { for (const m of movers) { const b = rect(m.box); m.y = main.offsetTop + b.y; m.h = b.h; } };
    phone = small.matches;
    document.documentElement.classList.toggle('compact', phone);
    if (phone) {
      const c = cupPlace(), p = rect($('.podium')), g = rect($('.get')), top = main.offsetTop;
      length = W;
      // Start when the hero trophy goes under the header. Stop when the podium is in clear view.
      trailFrom = c.y + c.h / 2;
      trailTo = Math.min(document.documentElement.scrollHeight - innerHeight - 24, top + p.y - innerHeight * .66);
      winner.style.left = p.x + p.w / 2 - 30 + 'px';
      winner.style.top = p.y - g.y - 61 + 'px';
      for (const d of dots) d.e.remove();
      dots = headings.map(h => {
        const l = W * clamp((top + rect(h).y - innerHeight * .6 - trailFrom) / (trailTo - trailFrom), .04, .96), e = trail.appendChild(document.createElement('i'));
        e.style.left = l + 'px';
        return { e, l };
      });
      trail.append(rider);
      measureMovers();
      at = played = -1;
      wake();
      return;
    }
    const left = rect($('.steps')).x, wide = left >= 60;
    const gutter = wide ? left - 40 : left / 2;
    size = wide ? 1 : .4;
    const thick = wide ? 5 : 3;
    const r = 24 * size, trophy = cupPlace(), steps = rect($('.steps').closest('.band'));
    const pad = rect($('.steps').closest('.band').querySelector('h2')).y - steps.y;
    const podium = rect($('.podium')), get = rect($('.get')), text = rect($('.get-text'));
    const beside = podium.x > text.x + 100;
    const start = [Math.min(trophy.x + trophy.w / 2, W - 14), trophy.y + trophy.h / 2];
    const turn = steps.y + pad / 2, last = beside ? get.y + Math.min(32, podium.y - get.y - r) : podium.y - 28;
    const endX = podium.x + podium.w / 2, endY = podium.y - r - 1;

    const c = wide ? 22 : 9;
    const [sx, sy] = start, gx = gutter, ex = endX, drop = Math.max(1, Math.min(c, endY - last)), foot = Math.max(endY, last + 1);

    // Sample the path once. Later frames only look up a point.
    points = [[sx, sy, 0]];
    const to = (x, y) => { const [a, b, l] = points.at(-1); points.push([x, y, l + Math.hypot(x - a, y - b)]); return points.at(-1)[2]; };
    const bend = (qx, qy, x, y) => {
      const [a, b] = points.at(-1);
      for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; to(u * u * a + 2 * u * t * qx + t * t * x, u * u * b + 2 * u * t * qy + t * t * y); }
      return points.at(-1)[2];
    };
    const l1 = to(sx, turn - c), l2 = bend(sx, turn, sx - c, turn), l3 = to(gx + c, turn), l4 = bend(gx, turn, gx, turn + c);
    const l5 = to(gx, last - c), l6 = bend(gx, last, gx + c, last), l7 = to(ex - c, last), l8 = bend(ex, last, ex, last + drop);
    length = to(ex, foot);

    const bands = colours.map(([s, colour]) => { const b = rect(s === '.hero' ? pin : $(s).closest('section')); return [b.y, b.y + b.h, colour]; });
    for (const e of route.querySelectorAll('.run,.stop')) e.remove();
    const run = (from, to, axis, sign, x, y, w, h, d) => {
      const box = document.createElement('div');
      box.className = 'run';
      box.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
      route.insertBefore(box, cup);
      const s = make('svg', { viewBox: `${x} ${y} ${w} ${h}`, width: w, height: h }, box), id = 'run' + runs.length;
      const paint = make('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: 0, y2: H }, make('defs', {}, s));
      for (const [a, b, colour] of bands) for (const k of [a, b]) make('stop', { offset: k / H, 'stop-color': colour }, paint);
      make('path', { d, fill: 'none', stroke: `url(#${id})`, 'stroke-width': thick }, s);
      runs.push({ box, s, from, to, axis, sign, start: axis ? y : sign < 0 ? x + w : x, size: axis ? h : w });
    };
    runs = [];
    const m = thick / 2;
    run(0, l2, 1, 1, sx - c, sy, c + m, turn + m - sy, `M${sx} ${sy}V${turn - c}Q${sx} ${turn} ${sx - c} ${turn}`);
    run(l2, l3, 0, -1, gx + c, turn - m, sx - gx - 2 * c, thick, `M${sx - c} ${turn}H${gx + c}v.001`);
    run(l3, l6, 1, 1, gx - m, turn - m, c + m, last - turn + thick, `M${gx + c} ${turn}Q${gx} ${turn} ${gx} ${turn + c}V${last - c}Q${gx} ${last} ${gx + c} ${last}`);
    run(l6, l7, 0, 1, gx + c, last - m, ex - gx - 2 * c, thick, `M${gx + c} ${last}H${ex - c}v.001`);
    run(l7, length, 1, 1, ex - c, last - m, c + m, foot - last + m, `M${ex - c} ${last}Q${ex} ${last} ${ex} ${last + drop}V${foot}`);

    // Scroll positions for each part. Sideways runs get their own scroll distance.
    const eye = innerHeight * .6, half = Math.min(140, innerHeight * .18), top = main.offsetTop;
    const first = Math.max(top + start[1], pinFrom + pinLength + eye), end = top + last + half;
    table = [[first, 0], [Math.max(first + 40, top + turn - half), l1], [Math.max(first + 200, top + turn + half), l4], [top + last - half, l5], [end + 40, length]];
    const reach = document.documentElement.scrollHeight - innerHeight + eye - 24;
    if (table[4][0] > reach) {
      const k = (reach - first) / (table[4][0] - first);
      table = table.map(([s, l]) => [first + (s - first) * k, l]);
    }

    nodes = headings.filter(h => rect(h).x < left + 60).map(h => {
      const b = rect(h), y = b.y + Math.min(b.h / 2, 24);
      const g = make('svg', { class: 'stop', width: 1, height: 1 }, route);
      g.style.cssText = `left:${gutter}px;top:${y}px`;
      const colour = h.closest('.poster') ? '#1B2A49' : '#12A8AD';
      if (wide) make('path', { d: `M0 0H${left - 12 - gutter}`, stroke: colour, 'stroke-width': 5, 'stroke-linecap': 'round', pathLength: 1 }, g);
      make('circle', { r: wide ? 9 : 5, fill: '#fff', stroke: colour, 'stroke-width': wide ? 5 : 3 }, g);
      return { g, l: l4 + y - turn - c };
    });
    route.append(cup);
    measureMovers();
    at = played = -1;
    wake();
  };

  const place = () => {
    if (phone) return length * clamp((scrollY - trailFrom) / (trailTo - trailFrom));
    const s = scrollY + innerHeight * .6;
    if (s <= table[0][0]) return 0;
    for (let i = 1; i < table.length; i++) {
      const [s0, l0] = table[i - 1], [s1, l1] = table[i];
      if (s <= s1) return l0 + (l1 - l0) * (s - s0) / (s1 - s0 || 1);
    }
    return length;
  };

  // Phones move with the scroll.
  const movers = [
    ...[...main.querySelectorAll('.step .phone')].map((e, i) => ({ e, box: e.parentNode, css: t => `translateY(${(1 - ease(clamp((t - i * .07) * 2.2))) * 70}%)` })),
    ...['.facts', '.poster'].flatMap(s => {
      const pair = $(s).closest('section').querySelector('.pair'), poster = s === '.poster';
      return [...pair.children].map((e, i) => ({ e, box: pair, css: t => {
        const side = i ? 1 : -1, o = ease(clamp(t * 1.8));
        return poster ? `translate(${(1 - o) * -side * 52}%,${(1 - o) * 12}%) rotate(${side * o * 5}deg)` : `translateY(${side * (.5 - t) * 70}px)`;
      } }));
    }),
  ];

  const pointAt = l => {
    let a = 1, b = points.length - 1;
    while (a < b) { const m = (a + b) >> 1; if (points[m][2] < l) a = m + 1; else b = m; }
    const [x0, y0, l0] = points[a - 1], [x1, y1, l1] = points[a], t = clamp((l - l0) / (l1 - l0 || 1));
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  };

  // Each frame reads only scrollY. All sizes come from layout().
  const tick = now => {
    frame = 0;
    // Close the gap by time, not by frame, so 60 Hz and 120 Hz screens feel the same.
    const pull = 1 - Math.exp(-Math.min(50, clock ? now - clock : 16) / 55), y0 = scrollY;
    goal = place();
    if (at < 0) at = goal;
    at += (goal - at) * pull;
    if (Math.abs(goal - at) < .5) at = goal;

    // On phones the play starts before the hero stops, so the first scroll already moves something.
    const from = pinFrom / 2, t = clamp((y0 - from) / (pinFrom + pinLength - from));
    const playing = t < .03 ? t / .03 * .08 : .08 + (t - .03) / .97 * .92, before = played;
    if (played < 0) played = playing;
    played += (playing - played) * pull;
    if (Math.abs(playing - played) < .001) played = playing;
    if (played !== before) showPlay(played);

    if (phone) rideTrail(y0); else rideRoute();
    for (const m of movers) {
      const top = m.y - y0;
      if (top + m.h > -200 && top < innerHeight + 300) set(m.e, 'transform', m.css(clamp((innerHeight - top) / (innerHeight + m.h))));
    }
    clock = now;
    if (at !== goal || played !== playing) wake(); else clock = 0;
  };
  // A scroll event can come before the first layout. There is nothing to move yet.
  const wake = () => { if (length) frame ||= requestAnimationFrame(tick); };

  const rideRoute = () => {
    const [x, y] = pointAt(at);
    set(cup, 'opacity', at > 1 ? 1 : 0);
    set(cup, 'transform', `translate3d(${x - 26}px,${y - 26}px,0) scale(${size}) rotate(${at < length ? Math.sin(at / 60) * 14 : 0}deg)`);
    for (const r of runs) {
      const shown = at <= r.from ? 0 : at >= r.to ? r.size : clamp(((r.axis ? y : x) - r.start) * r.sign, 0, r.size);
      const off = (shown - r.size) * r.sign, v = o => r.axis ? `translate3d(0,${o}px,0)` : `translate3d(${o}px,0,0)`;
      set(r.box, 'visibility', shown ? 'visible' : 'hidden');
      set(r.box, 'transform', v(off));
      set(r.s, 'transform', v(-off));
    }
    for (const n of nodes) { const on = at >= n.l; if (n.on !== on) n.g.classList.toggle('on', n.on = on); }
    if (at === length && !landed) { landed = true; celebrate(); }
    if (at < length - 400) landed = false;
  };

  const rideTrail = y0 => {
    set(trailLine, 'transform', `scaleX(${at / length})`);
    set(rider, 'transform', `translate3d(${clamp(at, 18, length - 18)}px,0,0) rotate(${Math.sin(at / 14) * 14}deg)`);
    for (const d of dots) { const on = at >= d.l; if (d.on !== on) d.e.classList.toggle('on', d.on = on); }
    if (at === length && !landed) {
      landed = true;
      const a = rider.getBoundingClientRect(), b = winner.getBoundingClientRect();
      const dx = a.left + a.width / 2 - b.left - 30, dy = a.top + a.height / 2 - b.top - 30;
      winner.style.visibility = 'visible';
      jump = winner.animate([
        { transform: `translate(${dx}px,${dy}px) scale(.43)`, easing: 'cubic-bezier(.3,0,.6,1)' },
        { transform: `translate(${dx * .55}px,${dy - 14}px) scale(.8) rotate(-120deg)`, offset: .35, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: 'rotate(-360deg)' },
      ], 850);
      jump.finished.then(celebrate, () => {});
    }
    // Go back to the header a little before the landing point, so a small scroll does not repeat the jump.
    if (landed && y0 < trailTo - 160) { landed = false; jump?.cancel(); winner.style.visibility = 'hidden'; }
    rider.classList.toggle('off', landed || at <= 0);
    trail.classList.toggle('idle', at <= 0);
  };

  const celebrate = () => {
    const get = $('.get'), g = get.getBoundingClientRect(), p = $('.podium').getBoundingClientRect();
    $('.podium .p1').animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.93)' }, { transform: 'scaleY(1.03)' }, { transform: 'scaleY(1)' }], 450);
    for (let i = 0; i < 70; i++) {
      const bit = document.createElement('i');
      bit.className = 'confetti';
      bit.style.cssText = `left:${p.left - g.left + p.width / 2}px;top:${p.top - g.top}px;background:${['#FFB909', '#FF9500', '#1CCFCF', '#fff'][i % 4]}`;
      get.append(bit);
      const x = (Math.random() - .5) * Math.min(620, g.width), up = 50 + Math.random() * 130, turn = Math.random() * 900 - 450;
      bit.animate([
        { transform: 'none', opacity: 1, easing: 'cubic-bezier(.1,.7,.4,1)' },
        { transform: `translate(${x * .7}px,${-up}px) rotate(${turn / 2}deg)`, opacity: 1, offset: .3, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: `translate(${x}px,${p.height + 40}px) rotate(${turn}deg)`, opacity: 1 },
      ], { duration: 1500 + Math.random() * 1100, fill: 'both' }).finished.then(() => bit.remove(), () => bit.remove());
    }
  };

  // The slider plays once, from 4 to 12, when the comparison comes into view.
  const field = $('#field'), out = $('#field-out');
  let touched = false;
  for (const e of ['pointerdown', 'keydown', 'input']) field.addEventListener(e, ev => { if (ev.isTrusted) touched = true; });
  const once = (e, margin, run) => {
    const seen = new IntersectionObserver(([x]) => { if (x.isIntersecting) { seen.disconnect(); run(); } }, { rootMargin: margin });
    seen.observe(e);
  };
  once($('#rows'), '0px 0px -35% 0px', () => {
    if (touched) return;
    out.setAttribute('aria-live', 'off');
    let n = 4;
    const step = () => {
      if (touched || n > 12) { out.removeAttribute('aria-live'); return; }
      field.value = n++;
      field.dispatchEvent(new Event('input'));
      setTimeout(step, 130);
    };
    step();
  });
  once($('.podium'), '0px 0px -12% 0px', () => $('.podium').classList.add('up'));

  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(() => requestAnimationFrame(layout)).observe(main);
  addEventListener('resize', layout);
  document.fonts.ready.then(layout);
  layout();
}
