  // (시안) Bullet 경주: 항목마다 목표가 달라도 목표를 같은 결승선(100%)에 세우고, 달성률을 가로 막대로 그리는 불릿 차트입니다.
  // 움직임: 모든 막대가 출발선에서 같은 빠르기로 함께 달립니다. 제 달성률에 닿은 막대는 멈추고, 멈춘 줄은 아직 달리는 줄 아래로 내려가 순위 자리에 섭니다.
  // 그래서 꼴찌부터 차례로 순위가 매겨지고, 끝까지 달린 막대가 1위입니다. 결승선을 지난 막대는 첫째 색이 됩니다. 멈춘 장면은 달성률 순으로 줄 세운 순위표입니다.
  // 막대의 길이는 값이라 넘치지 않고(같은 빠르기로 가다 제 값에서 멈춤), 줄의 자리는 값이 아니라 Settle로 자리를 잡습니다.
  // 데이터가 바뀌어 다시 그릴 때는 처음부터 달리지 않고, 화면의 막대와 줄이 새 값과 새 순위 자리로 옮겨 갑니다.
  mount('bullet-fill', (card, d, f) => {
    // 걸러서 남은 항목이 없을 때(items가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if (Array.isArray(d.items) && !d.items.length) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-bf-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, items: [] }));
      return;
    }
    if (!Array.isArray(d.items) || d.items.length > 6) throw new Error(tx(d, 'items에 항목을 1~6개 적으세요.'));
    const seenName = {};
    const items = d.items.map((o, k) => {
      if (!o || !fin(o.actual) || +o.actual < 0 || !fin(o.goal) || +o.goal <= 0) throw new Error(tx(d, 'items의 actual에는 0 이상, goal에는 0보다 큰 숫자를 적으세요.'));
      const name = String(o.name == null ? '' : o.name), actual = +o.actual, goal = +o.goal;
      const down = (o.better || d.better) === 'down';
      // 항목마다 서식: 항목에 적은 format · unit · decimals가 먼저이고, 없으면 카드 전체의 값입니다. 소수 자릿수를 안 적은 개수 · 일수는 실적과 목표가 쓰는 자릿수로 맞춥니다.
      const kind = o.format != null ? o.format : d.format, dpOf = (v) => Math.min(2, (String(v).split('.')[1] || '').length);
      const spec = { format: kind, unit: o.unit != null ? o.unit : d.unit, decimals: o.decimals != null ? o.decimals : d.decimals };
      if (spec.decimals == null && (!kind || kind === 'count' || kind === 'days')) spec.decimals = Math.max(dpOf(actual), dpOf(goal));
      const fi = format(spec, d), dp = spec.decimals != null ? spec.decimals : Math.max(dpOf(actual), dpOf(goal));
      const mx = fin(o.max) ? Math.max(+o.max, goal, actual) : Math.max(goal * 1.25, actual * 1.05);
      const met = down ? actual <= goal : actual >= goal;
      // 달성률: 줄어들수록 좋은 값은 목표 ÷ 실적입니다(실적이 0이면 한도를 999%로 둡니다).
      const att = Math.min(999, down ? (actual > 0 ? (goal / actual) * 100 : 999) : (actual / goal) * 100);
      return { k, name, key: `${name}\n${(seenName[name] = (seenName[name] || 0) + 1)}`, actual, goal, down, fi, dp, mx, a: actual / mx, g: goal / mx, met, att };
    });
    if (!items.length) throw new Error(tx(d, 'items에 항목을 1~6개 적으세요.'));
    const N = items.length, label = d.goalLabel || tx(d, '목표');
    const rnd = (v, dp) => +v.toFixed(dp), clamp = (v) => Math.max(0, Math.min(1, v)), lerp = (a, b, q) => a + (b - a) * q;
    const amt = (it, v) => (it.fi.rel ? show(it.fi, v) : `${pp(it.fi, v)}%p`);
    const pct = (v) => `${num(v, 0)}%`;
    // 순위: 달성률이 높은 순서(같으면 적은 순서). 눈금의 끝은 가장 높은 달성률(110%보다 낮으면 110%)입니다.
    const order = items.slice().sort((x, y) => y.att - x.att || x.k - y.k);
    items.forEach((it) => { it.i = it.k; });
    order.forEach((it, r) => { it.k = r; });
    const TOPATT = order[0].att || 1, MX = Math.max(110, TOPATT);
    items.forEach((it) => { it.a = it.att / MX; });
    const G = 100 / MX;
    const shown = items.filter((it) => it.met).length;
    const sumOf = (n) => tx(d, '%1개 중 %2개 목표 달성', N, n);

    head(card, d, f, null);
    const foot = el('div', 'vzb-foot vzb-fill vzb-bf');
    const plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.style.minHeight = `${20 + N * 30}px`;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 항목 %2개 가운데 %3개가 목표를 달성했습니다. 위아래 화살표로 항목을 옮깁니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', N, shown));
    const svg = svgEl('svg', { class: 'vzb-bf-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    const ctl = el('div', 'vzb-bf-ctl'), btn = el('button', 'vzb-bf-btn'), sumEl = el('p', 'vzb-bf-sum');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-bf-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    let sumNow = null;
    const setSum = (n) => {
      const text = sumOf(n);
      if (text === sumNow) return;
      sumNow = text;
      sumEl.replaceChildren(...(n ? [el('i', 'vzb-bf-key')] : []), text);
    };
    setSum(shown);
    ctl.append(sumEl);
    foot.append(plot, ctl);
    card.querySelector('.vzb-hd').append(btn);
    card.append(foot);
    // 화면 낭독기용 표: 순위 순서로 이름 · 실적 · 목표 · 달성률 · 차이
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), tx(d, '실적'), label, tx(d, '달성률'), tx(d, '차이')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    const gapOf = (it) => {
      const diff = Math.abs(it.actual - it.goal);
      if (it.down) return it.met ? tx(d, '목표보다 %s 낮음', amt(it, diff)) : tx(d, '목표보다 %s 높음', amt(it, diff));
      return it.met ? tx(d, '%s 앞섬', amt(it, diff)) : tx(d, '%s 남음', amt(it, diff));
    };
    order.forEach((it) => { const tr = el('tr'); tr.append(el('th', null, `${tx(d, '%s위', it.k + 1)} ${it.name}`), el('td', null, show(it.fi, it.actual)), el('td', null, show(it.fi, it.goal)), el('td', null, pct(it.att)), el('td', null, gapOf(it))); table.append(tr); });
    sr.append(table);
    card.append(sr);

    // 그림: 줄마다 순위 · 이름(왼쪽), 막대(가운데), 달성률(오른쪽 끝의 열: 결승선과 겹치지 않게). 결승선(목표 100%)은 모든 줄을 지나는 세로선 하나입니다.
    const goneG = svgEl('g', {}), rowsG = svgEl('g', {}), lineG = svgEl('g', {});
    const halo = svgEl('line', { class: 'vzb-bf-halo' }), goalLn = svgEl('line', { class: 'vzb-bf-tick' }), goalTx = svgText(0, 0, label, 'vzb-bf-goal', 'middle');
    lineG.append(halo, goalLn, goalTx);
    svg.append(goneG, rowsG, lineG);
    const mkRow = (name) => {
      const o = { grp: svgEl('g', { class: 'vzb-bf-row' }) };
      o.rk = svgText(0, 0, '', 'vzb-bf-rank', 'start');
      o.nm = svgText(0, 0, name, 'vzb-bf-name', 'start');
      o.track = svgEl('path', { class: 'vzb-bf-track' });
      o.fill = svgEl('path', { class: 'vzb-bf-fill' });
      o.attE = svgText(0, 0, '', 'vzb-bf-att', 'end');
      o.grp.append(o.rk, o.nm, o.track, o.fill, o.attE);
      return o;
    };
    items.forEach((it) => { it.r = mkRow(it.name); rowsG.append(it.r.grp); });
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1);
    const rrect = (x, y, w, h, r0) => {
      if (w < 0.5 || h < 0.5) return '';
      const r = Math.min(r0, w / 2, h / 2);
      return `M${fx(x + r)},${fx(y)}H${fx(x + w - r)}A${r},${r} 0 0 1 ${fx(x + w)},${fx(y + r)}V${fx(y + h - r)}A${r},${r} 0 0 1 ${fx(x + w - r)},${fx(y + h)}H${fx(x + r)}A${r},${r} 0 0 1 ${fx(x)},${fx(y + h - r)}V${fx(y + r)}A${r},${r} 0 0 1 ${fx(x + r)},${fx(y)}Z`;
    };
    const trunc = (s, max) => {
      if (textW(s, 400, fam, 14) <= max) return s;
      let k = s.length;
      while (k > 1 && textW(`${s.slice(0, k)}…`, 400, fam, 14) > max) k--;
      return `${s.slice(0, k)}…`;
    };
    const TOP = 20;
    let RBAR = 4, W = 0, H = 0, slot = 1, bh = 14, by = 0, x0 = 0, BW = 1, RKW = 18, RR = 4;
    // 시간표(밀리초): 처음의 뜸(Lead) 뒤, 가장 멀리 가는 막대가 RUN 동안 달립니다. 모든 막대가 같은 빠르기라 달성률이 낮은 막대부터 멈춥니다.
    const M = motion(card), POP = M.curve('pop');
    const T0 = M.ms('lead'), RUN = 2600, POPMS = POP.dur, FADE = M.ms('fade') || 1;
    const [MK, MC] = M.pair('move'), [SK, SC] = M.pair('settle'), fresh = new Set();
    const FULL = T0 + RUN, TOTAL = FULL + POPMS + 500;
    items.forEach((it) => { it.stop = T0 + (it.att / TOPATT) * RUN; it.py = { x: it.k, v: 0 }; });
    let t = 0, from = before(card), moving = false, flash = POPMS, gone = [], sg = { x: G, v: 0 };
    function layout(w, h) {
      W = w; H = h;
      RBAR = len(card, 'radius-mark', 4);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      slot = (h - TOP) / N;
      bh = Math.max(12, Math.min(22, slot - 14));
      by = (slot - bh) / 2;
      RR = Math.min(RBAR, bh / 2);
      RKW = textW('8', 700, fam, 14) + 10;
      const nameW = Math.min(Math.max(...items.map((it) => textW(it.name, 400, fam, 14))), w * 0.3);
      x0 = RKW + nameW + 12;
      BW = Math.max(40, w - x0 - textW('999%', 700, fam, 14) - 10);
      items.forEach((it) => setRow(it.r, it.name, nameW));
      gone.forEach((g) => setRow(g.r, g.p.name, nameW));
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    function setRow(o, name, nameW) {
      const ty = slot / 2 + 5;
      o.rk.setAttribute('y', ty);
      o.nm.setAttribute('x', RKW);
      o.nm.setAttribute('y', ty);
      o.nm.textContent = trunc(name, nameW);
      o.attE.setAttribute('x', W);
      o.attE.setAttribute('y', ty);
      o.track.setAttribute('d', rrect(x0, by, BW, bh, RR));
    }
    // 앞 장면에서 시작합니다. 같은 이름의 항목은 그 길이와 자리에서, 새 항목은 출발선에서 출발하고, 빠진 항목은 그 자리에서 흐려집니다.
    function begin(prev) {
      if (!prev || !prev.inView || !Array.isArray(prev.items)) return;
      const old = new Map(prev.items.map((p) => [p.key, p]));
      sg = { x: fin(prev.g) ? prev.g : G, v: prev.gv || 0 };
      items.forEach((it) => {
        const p = old.get(it.key);
        if (p) old.delete(it.key);
        it.sf = { x: p ? p.f : 0, v: p ? p.fv : 0 };
        it.sy = { x: p ? p.y : it.k, v: p ? p.yv : 0 };
        it.f0 = it.sf.x;
        it.o = p ? p.att : 0;
        it.al = p ? p.al : 0;
        if (it.met && (!p || !p.met || p.fresh)) fresh.add(it);
      });
      gone = [...old.values()].map((p) => {
        const o = { r: mkRow(p.name), p, a: p.al };
        o.r.attE.textContent = p.attT; o.r.rk.textContent = p.rkT;
        goneG.append(o.r.grp);
        return o;
      });
      moving = true;
      flash = POPMS;
      t = 1e9;
    }
    function settle() {
      moving = false;
      gone.forEach((g) => g.r.grp.remove());
      gone = [];
      items.forEach((it) => { it.al = 1; });
      sg = { x: G, v: 0 };
      flash = fresh.size ? 0 : POPMS;
    }
    function step(dt) {
      let busy = false;
      const go = (sp, to, span, k, c) => {
        springTo(sp, to, k, c, dt);
        if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      go(sg, G, 1, MK, MC);
      items.forEach((it) => {
        go(it.sf, it.a, 1, MK, MC); go(it.sy, it.k, N, MK, MC);
        if (it.al < 1) { it.al = Math.min(1, it.al + dt / FADE); busy = true; }
      });
      gone.forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); if (g.a > 0) busy = true; });
      if (!busy) settle();
    }
    // 재생 중의 줄 자리: 아직 달리는 줄은 처음 순서대로 위에, 멈춘 줄은 순위 자리에 섭니다(달성률이 낮은 막대부터 멈추므로 멈춘 줄은 늘 아래).
    const slotOf = (it) => (t >= it.stop ? it.k : items.filter((x) => t < x.stop && x.i < it.i).length);
    function stepPlay(dt) {
      items.forEach((it) => { springTo(it.py, slotOf(it), SK, SC, dt); });
    }
    const nowOf = (it, mv) => {
      if (mv) {
        const df = it.a - it.f0, q = Math.abs(df) > 1e-4 ? clamp((it.sf.x - it.f0) / df) : 1;
        return { f: it.sf.x, y: it.sy.x, att: lerp(it.o, it.att, q), al: it.al, done: 1, since: 1e9, met: it.sf.x > 0 && it.sf.x >= sg.x - 1e-6 };
      }
      const run = clamp((t - T0) / RUN) * TOPATT, cur = Math.min(it.att, run);
      return { f: cur / MX, y: t >= TOTAL ? it.k : it.py.x, att: cur, al: 1, done: t >= it.stop ? 1 : 0, since: t - it.stop, met: cur >= 100 && it.met };
    };
    const tent = (p) => 1 - Math.abs(2 * clamp(p) - 1);
    function drawRow(o, n, pop) {
      const fw = n.f * BW;
      o.fill.setAttribute('d', rrect(x0, by, fw, bh, RR));
      o.fill.classList.toggle('is-met', n.met);
      o.attE.classList.toggle('is-met', n.met);
      o.grp.setAttribute('transform', `translate(0 ${fx(TOP + n.y * slot)})`);
      o.grp.setAttribute('opacity', fx(n.al));
      o.grp.classList.toggle('is-done', !!n.done);
      const ty = slot / 2, sc = 1 + 0.3 * pop;
      o.rk.setAttribute('transform', sc === 1 ? '' : `translate(4 ${fx(ty)}) scale(${sc.toFixed(3)}) translate(-4 ${fx(-ty)})`);
    }
    function render() {
      if (!W) return;
      const mv = moving, gx = x0 + (mv ? sg.x : G) * BW;
      [halo, goalLn].forEach((ln) => { ln.setAttribute('x1', fx(gx)); ln.setAttribute('x2', fx(gx)); ln.setAttribute('y1', TOP - 3); ln.setAttribute('y2', fx(TOP + N * slot + 1)); });
      goalTx.setAttribute('x', fx(gx)); goalTx.setAttribute('y', 11);
      let cnt = 0;
      gone.forEach((g) => { drawRow(g.r, { f: g.p.f, y: g.p.y, al: g.a, done: 1, met: g.p.met }, 0); });
      const flashT = tent(POP.at(flash));
      const ns = items.map((it) => { const n = nowOf(it, mv); it.now = n; return n; });
      // 옮겨 가는 동안의 순위는 화면의 줄 높이 순서로 셉니다(줄이 엇갈리는 순간에 순위가 바뀝니다).
      const byY = items.slice().sort((x, y) => x.now.y - y.now.y);
      items.forEach((it) => {
        const n = it.now;
        const pop = mv ? 0 : fresh.has(it) && flash < POPMS ? flashT : t < TOTAL && n.since >= 0 && n.since < POPMS ? tent(POP.at(n.since)) : 0;
        if (n.met) cnt++;
        drawRow(it.r, n, pop);
        const attT = pct(n.att), rkT = mv ? String(byY.indexOf(it) + 1) : n.done ? String(it.k + 1) : '';
        if (it.attT !== attT) { it.attT = attT; it.r.attE.textContent = attT; }
        if (it.rkT !== rkT) { it.rkT = rkT; it.r.rk.textContent = rkT; }
      });
      setSum(cnt);
      if (!svg.classList.contains('is-drawn')) requestAnimationFrame(() => svg.classList.add('is-drawn'));
      sumEl.style.opacity = mv ? 1 : fx(clamp((t - FULL + 120) / 240));
    }
    keep(card, () => {
      if (!W) return from;
      return {
        inView, g: moving ? sg.x : G, gv: moving ? sg.v : 0,
        items: items.map((it) => {
          const n = it.now || nowOf(it, moving);
          return { key: it.key, name: it.name, f: n.f, fv: moving ? it.sf.v : 0, y: n.y, yv: moving ? it.sy.v : 0, att: n.att, al: n.al, met: n.met, fresh: fresh.has(it) && (moving || flash < POPMS), attT: it.attT, rkT: it.rkT };
        }).concat(gone.map((g) => ({ ...g.p, key: `\n${g.p.key}`, fv: 0, yv: 0, al: g.a, fresh: false }))),
      };
    });

    const live = card.hasAttribute('data-vzb-live');
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, rest = 0, last = 0, raf = 0;
    const on = () => card.isConnected && inView && (moving || flash < POPMS || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      if (moving) step(dt);
      else if (flash < POPMS) { flash += dt; if (flash >= POPMS) fresh.clear(); }
      else if (rest > 0) { rest -= dt; if (rest <= 0) restart(); }
      else {
        const sp = holds.size ? 8 : 1;   // 재생 중에 마우스 · 포커스가 들어오면 여덟 배 빠르기로 마지막 장면까지 갑니다
        t = Math.min(TOTAL, t + dt * sp);
        stepPlay(dt * sp);
        if (t >= TOTAL) { if (loop) rest = M.ms('rest'); else playing = false; if (holds.size) requestAnimationFrame(() => again(plot)); }
      }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function restart() { t = 0; items.forEach((it) => { it.py = { x: it.i, v: 0 }; }); }
    function play() { if (moving) settle(); flash = POPMS; fresh.clear(); restart(); rest = 0; last = 0; playing = true; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); render(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); render(); } });
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 툴팁: 줄을 짚으면 목표까지 남은 양(앞선 양)과 달성률이 어떻게 나왔는지를 적습니다. 막대 끝의 달성률은 그대로 둡니다.
    interact(plot, N,
      (cx, cy) => Math.max(0, Math.min(N - 1, Math.floor((cy - plot.getBoundingClientRect().top - TOP) / slot))),
      (k) => {
        const it = order[k], r = plot.getBoundingClientRect();
        svg.classList.add('is-hover');
        items.forEach((x) => x.r.grp.classList.toggle('is-on', x === it));
        const a = show(it.fi, it.actual), g2 = show(it.fi, it.goal);
        const tb = tipBody({ value: gapOf(it), tone: it.met ? 'good' : null, note: it.down ? [] : [tx(d, '실적 %1 ÷ 목표 %2 = %3', a, g2, pct(it.att))] }, it.name);
        return { x: r.left + x0 + Math.max(it.a, G) * BW * 0.5, y: r.top + TOP + k * slot + by - 2, label: it.name, value: tb.node, text: tb.text };
      },
      () => { svg.classList.remove('is-hover'); items.forEach((x) => x.r.grp.classList.remove('is-on')); },
      true, true);

    if (live) t = 1e9;
    if (from) inView = !!from.inView;
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && (moving || flash < POPMS)) { if (moving) settle(); flash = POPMS; fresh.clear(); render(); }
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
