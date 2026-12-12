  // Bump Race: 기간마다 값이 큰 순서로 순위(1위가 맨 위)를 매기고, 기간 사이를 S자 선으로 잇는 범프 차트입니다.
  // 순위는 값의 차이를 감춥니다. 1위와 2위가 근소한지 크게 벌어졌는지, 아래쪽에서 자주 바뀐 순위가 몇 개 차이였는지는 순위만으로 알 수 없습니다.
  // 그래서 머리 오른쪽의 '순위 · 값' 단추로, 같은 선이 순위 자리에서 값의 높이로 옮겨 가 라인 차트가 됩니다(되돌아오기도 같습니다).
  // 기간마다 선의 위아래 순서는 순위 그대로이고, 벌어지고 좁혀지는 것은 순위가 감췄던 차이뿐입니다. 선이 옮겨 가는 동안 이어져 있어,
  // 회색 선이 여럿이어도 어느 선이 어느 선이었는지 다시 찾지 않습니다. 값은 Move로 가서 넘치지 않습니다.
  // 짚을 항목(focus, 비우면 첫 항목) 하나만 첫째 데이터 색이고 나머지는 회색입니다. 선이나 이름표를 누르면 그 항목이 짚을 항목이 됩니다.
  // 왼쪽 눈금은 순위 화면에서 순위, 값 화면에서 값입니다. 아래에 기간 이름을 적습니다.
  // 움직임: 화면에 보이면 순위 화면에서 잠시 뜸을 두고, 값으로 한 번 펼쳤다가 순위로 돌아와 멈춥니다. 단추가 무엇을 하는지 한 번 보여 주는 것입니다.
  // 처음 화면은 view(비우면 rank)이고, value로 적으면 값 화면에서 멈춰 있습니다(펼쳐 보이지 않습니다).
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 순위 → 값 → 순위를 되풀이하고, 손을 대면 멈춥니다.
  mount('bump-race', (card, d, f) => {
    const none = () => { head(card, d, f, null); card.append(el('p', 'vzb-br-none', tx(d, '표시할 항목이 없습니다.'))); };
    if (Array.isArray(d.items) && !d.items.length) { none(); return; }
    const labels = Array.isArray(d.labels) ? d.labels.map(String) : [], n = labels.length;
    const list = Array.isArray(d.items) ? d.items.filter((it) => it && it.name != null && it.name !== '') : [];
    if (n < 2) throw new Error(tx(d, 'labels에 기간을 2개 이상 적으세요.'));
    if (list.length < 2 || list.length > 8) throw new Error(tx(d, 'items에 항목을 2~8개 적으세요.'));
    if (list.some((it) => !Array.isArray(it.values) || it.values.length !== n || it.values.some((v) => v != null && !fin(v)))) throw new Error(tx(d, 'labels와 values를 확인하세요.'));
    const picked = card.getAttribute('data-vzb-focus');
    let at = list.findIndex((it) => String(it.name) === picked);
    if (at < 0) at = list.findIndex((it) => String(it.name) === String(d.focus));
    const items = list.map((it, i) => ({ i, name: String(it.name), vals: it.values.map((v) => (fin(v) ? +v : null)), focus: i === Math.max(0, at) }));
    const N = items.length, down = d.better === 'down', last = n - 1;
    items.forEach((it) => { it.rk = Array(n).fill(0); });
    for (let t = 0; t < n; t++) {
      items.filter((it) => it.vals[t] != null)
        .sort((a, b) => (down ? a.vals[t] - b.vals[t] : b.vals[t] - a.vals[t]) || (t ? (a.rk[t - 1] || N + 1) - (b.rk[t - 1] || N + 1) : 0) || a.i - b.i)
        .forEach((it, r) => { it.rk[t] = r + 1; });
    }
    if (items.every((it) => it.rk.every((r) => !r))) { none(); return; }
    let focus = items.find((it) => it.focus);
    const all = items.flatMap((it) => it.vals.filter((v) => v != null));
    const vmin = Math.min(...all), vmax = Math.max(...all);
    const lastOf = (it) => { for (let t = last; t >= 0; t--) if (it.rk[t]) return t; return -1; };
    const rankText = (r) => (r ? tx(d, '%s위', r) : '–');

    head(card, d, f, null);
    const hd = card.querySelector('.vzb-hd');
    // 순위 · 값 단추: 하나만 늘 골라져 있는 라디오 묶음입니다. 고른 자리에 글자색 알약이 미끄러져 옮겨 갑니다(Settle).
    const sw = el('div', 'vzb-br-sw');
    sw.setAttribute('role', 'radiogroup');
    sw.setAttribute('aria-label', tx(d, '보기'));
    const pill = el('span', 'vzb-br-pill');
    pill.setAttribute('aria-hidden', 'true');
    sw.append(pill);
    const opts = [tx(d, '순위'), d.measure ? String(d.measure) : tx(d, '값')].map((name, k) => {
      const b = el('button', 'vzb-br-opt', name);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => pick(k, true));
      sw.append(b);
      return b;
    });
    sw.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowDown: 1, End: 1, ArrowLeft: 0, ArrowUp: 0, Home: 0 }[e.key];
      if (k == null) return;
      e.preventDefault();
      pick(k, true);
      opts[k].focus();
    });
    hd.append(sw);

    const foot = el('div', 'vzb-foot vzb-fill vzb-br');
    const plot = el('div', 'vzb-plot vzb-br-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    const svg = svgEl('svg', { class: 'vzb-br-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(plot);
    card.append(foot);
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(el('th', null, tx(d, '항목')), ...labels.map((l) => el('th', null, l)));
    table.append(el('caption', null, tx(d, '%s 순위', d.title || '')), hr);
    items.slice().sort((a, b) => (a.rk[lastOf(a)] || N + 1) - (b.rk[lastOf(b)] || N + 1)).forEach((it) => {
      const tr = el('tr');
      tr.append(el('th', null, it.name), ...labels.map((_, t) => el('td', null, it.rk[t] ? `${rankText(it.rk[t])} (${show(f, it.vals[t])})` : '')));
      table.append(tr);
    });
    const say = el('div', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    sr.append(table);
    card.append(sr, say);

    // 그림: 눈금(순위 · 값) → 회색 선 → 짚을 항목의 선 → 선 끝 점 → 이름표 → 기간 이름
    const gRank = svgEl('g', { class: 'vzb-br-axis' }), gVal = svgEl('g', { class: 'vzb-br-axis' });
    const gLines = svgEl('g', {}), gHeads = svgEl('g', {}), gLabs = svgEl('g', {}), gX = svgEl('g', {});
    items.forEach((it) => {
      const cls = it.focus ? ' is-focus' : '';
      it.line = svgEl('g', { class: `vzb-br-item${cls}` });
      it.path = svgEl('path', { class: 'vzb-br-line' });
      it.dots = labels.map(() => svgEl('circle', { class: 'vzb-br-dot', r: 2.5 }));
      it.line.append(it.path, ...it.dots);
      it.head = svgEl('circle', { class: `vzb-br-head${cls}`, r: it.focus ? 5 : 4 });
      it.lab = svgText(0, 0, it.name, `vzb-br-lab${cls}`, 'start');
      gHeads.append(it.head);
      gLabs.append(it.lab);
    });
    items.filter((it) => !it.focus).concat(focus).forEach((it) => gLines.append(it.line));
    const names = labels.map((l) => svgText(0, 0, l, 'vzb-br-x', 'middle'));
    gX.append(...names);
    svg.append(gRank, gVal, gLines, gHeads, gLabs, gX);

    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1), show2 = (v) => show(f, v);
    // 값 눈금: 1 · 2 · 2.5 · 5로 끊어 네다섯 줄. 범위에 맞춰 잡고(라인 차트처럼 0에서 시작하지 않습니다), 왼쪽에 값을 적어 알립니다.
    const span0 = Math.max(1e-9, vmax - vmin), raw = span0 / 4, mag = 10 ** Math.floor(Math.log10(raw));
    const st = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw * 0.999) || raw;
    const lo = Math.floor(vmin / st) * st, hi = Math.ceil(vmax / st) * st;
    const ticks = [];
    for (let v = lo; v <= hi + st * 1e-6; v += st) ticks.push(+v.toPrecision(12));
    const tickText = (v) => { const [a, u] = f.parts(v); return (d.format && d.format !== 'count' ? withUnit(a, u) : a).replace(/(\d)\.0(?=\D*$)/, '$1'); };
    const ranks = Array.from({ length: N }, (_, k) => rankText(k + 1));
    let GL = 0, nameW = 0, xW = 0;
    const measure = () => {
      GL = Math.ceil(Math.max(...ticks.map((v) => textW(tickText(v), 400, fam, 12)), ...ranks.map((r) => textW(r, 400, fam, 12)))) + 10;
      nameW = Math.max(...items.map((it) => textW(it.name, 700, fam, 14)));
      xW = Math.max(...labels.map((l) => textW(l, 400, fam, 12)));
    };
    measure();
    let W = 0, H = 0, xs = [], top = 0, bot = 0, RT = 0;
    const AXH = 24;
    const YR = (r) => (N < 2 ? (top + bot) / 2 : top + ((r - 1) * (bot - top)) / (N - 1));
    const YV = (v) => bot - ((v - lo) / Math.max(1e-9, hi - lo)) * (bot - top);
    // 보기: m은 0(순위)에서 1(값)까지 옮겨 간 몫입니다. 값의 자리로 가는 움직임이라 Move(넘치지 않음)로 갑니다.
    const [MK, MC] = motion(card).pair('move');
    const kept = card.getAttribute('data-vzb-view');
    let to = (kept || d.view) === 'value' ? 1 : 0;
    const m = { x: to, v: 0 };
    const yAt = (it, t) => YR(it.rk[t]) + (YV(it.vals[t]) - YR(it.rk[t])) * m.x;
    function layout(w, h) {
      W = w; H = h;
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      top = 8; bot = h - AXH - 8;
      RT = Math.max(GL + 40, w - nameW - 16);
      xs = labels.map((_, t) => GL + (t * (RT - GL)) / last);
      // 순위 눈금
      gRank.replaceChildren(...ranks.map((r, k) => svgText(GL - 10, fx(YR(k + 1) + 4), r, 'vzb-br-tick', 'end')));
      // 값 눈금: 가로선과 왼쪽의 값
      gVal.replaceChildren();
      ticks.forEach((v) => {
        const y = Math.round(YV(v)) + 0.5;
        gVal.append(svgEl('line', { class: 'vzb-br-grid', x1: GL - 4, x2: fx(RT), y1: y, y2: y }), svgText(GL - 10, y + 4, tickText(v), 'vzb-br-tick', 'end'));
      });
      // 기간 이름: 다 들어가면 모두, 모자라면 몇 칸마다 하나씩(마지막 기간은 늘 적습니다)
      const slot = (RT - GL) / last, every = Math.max(1, Math.ceil((xW + 10) / slot));
      names.forEach((tn, t) => {
        tn.setAttribute('x', fx(xs[t]));
        tn.setAttribute('y', fx(h - 6));
        const show2 = t === last || ((last - t) % every === 0 && last - t >= every * 0.8) || (t === 0 && last % every === 0);
        tn.style.display = show2 ? '' : 'none';
        if (!tn.getAttribute('style')) tn.removeAttribute('style');
      });
      render();
    }
    // 선 한 칸: 순위에서는 가로로 나갔다 들어오는 S자, 값에서는 곧은 선입니다. 조절점을 m만큼 옮겨 둘 사이를 잇습니다.
    function seg(x0, y0, x1, y1) {
      const dx = x1 - x0, k = 0.5 - m.x / 6, dy = (y1 - y0) * (m.x / 3);
      return `C${fx(x0 + dx * k)},${fx(y0 + dy)} ${fx(x1 - dx * k)},${fx(y1 - dy)} ${fx(x1)},${fx(y1)}`;
    }
    function render() {
      if (!W) return;
      gRank.style.opacity = Math.max(0, 1 - 2 * m.x).toFixed(3);   // 두 눈금이 겹쳐 보이지 않게 앞 절반에 순위가 사라지고 뒤 절반에 값이 나타납니다
      gVal.style.opacity = Math.max(0, 2 * m.x - 1).toFixed(3);
      const ends = [];
      items.forEach((it) => {
        let dp = '', prev = -1;
        for (let t = 0; t < n; t++) {
          if (!it.rk[t]) { prev = -1; it.dots[t].style.display = 'none'; continue; }
          const y = yAt(it, t);
          dp += prev === t - 1 && prev >= 0 ? seg(xs[t - 1], yAt(it, t - 1), xs[t], y) : `M${fx(xs[t])},${fx(y)}`;
          prev = t;
          it.dots[t].style.display = '';
          it.dots[t].setAttribute('cx', fx(xs[t]));
          it.dots[t].setAttribute('cy', fx(y));
        }
        it.path.setAttribute('d', dp);
        const e = lastOf(it);
        const on = e >= 0;
        it.head.style.display = on ? '' : 'none';
        it.lab.style.display = on ? '' : 'none';
        if (!on) return;
        const y = yAt(it, e);
        it.head.setAttribute('cx', fx(xs[e]));
        it.head.setAttribute('cy', fx(y));
        ends.push({ it, x: xs[e], y });
      });
      // 이름표: 선 끝 오른쪽에 두고, 값 화면에서 가까이 붙으면 위아래로 벌립니다(16px).
      ends.sort((a, b) => a.y - b.y);
      const G = 16;
      ends.forEach((e2, k) => { e2.ly = k ? Math.max(e2.y, ends[k - 1].ly + G) : e2.y; });
      const over = ends.length ? ends[ends.length - 1].ly - bot : 0;
      if (over > 0) for (let k = ends.length - 1; k >= 0; k--) ends[k].ly = Math.min(ends[k].ly, k === ends.length - 1 ? bot : ends[k + 1].ly - G);
      ends.forEach((e2) => {
        e2.it.lab.setAttribute('x', fx(e2.x + 10));
        e2.it.lab.setAttribute('y', fx(e2.ly + 5));
      });
    }

    // 움직임: 보기 전환(m)과, 처음 한 번 펼쳐 보이기 · 갤러리의 되풀이(peek: 차례와 기다린 시간)
    const LEAD = motion(card).ms('lead'), REST = motion(card).ms('rest'), READ = 900, PEEK = 1800;
    const live = card.hasAttribute('data-vzb-live'), loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let raf = 0, stamp0 = 0, inView = false, seen = false, took = false, peek = null;
    const moving = () => Math.abs(m.x - to) > 1e-4 || Math.abs(m.v) > 1e-3;
    const on = () => card.isConnected && inView && (moving() || (peek && !took));
    function setPill() {
      opts.forEach((b, k) => { b.classList.toggle('is-on', k === to); b.setAttribute('aria-checked', String(k === to)); b.tabIndex = k === to ? 0 : -1; });
      const b = opts[to];
      if (!b.offsetWidth) return;
      pill.style.width = `${b.offsetWidth}px`;
      pill.style.transform = `translateX(${b.offsetLeft}px)`;
      if (!sw.classList.contains('is-ready')) requestAnimationFrame(() => sw.classList.add('is-ready'));
    }
    function setAria() {
      const e = lastOf(focus);
      plot.setAttribute('aria-label', to
        ? tx(d, '%1, %2–%3을 값으로 그린 선. %4: %5. 위아래 화살표로 항목을 옮깁니다. 모든 순위와 값은 이어지는 표에 있습니다.', d.title || '', labels[0], labels[last], focus.name, show2(focus.vals[e]))
        : tx(d, '%1 순위 변화, %2–%3. %4: %5 → %6. 위아래 화살표로 항목을 옮깁니다. 모든 순위는 이어지는 표에 있습니다.', d.title || '', labels[0], labels[last], focus.name, rankText(focus.rk[focus.rk.findIndex(Boolean)]), rankText(focus.rk[e])));
    }
    function pick(k, user) {
      if (user) { took = true; peek = null; card.setAttribute('data-vzb-view', k ? 'value' : 'rank'); }
      if (k === to) return;
      to = k;
      setPill();
      setAria();
      if (user) say.textContent = k ? tx(d, '값으로 보기') : tx(d, '순위로 보기');
      stamp0 = 0;
      if (!inView) { m.x = to; m.v = 0; render(); }
      kick();
    }
    function setFocus(it) {
      if (!it || it === focus) return;
      focus = it;
      items.forEach((x) => {
        x.focus = x === it;
        [x.line, x.head, x.lab].forEach((n2) => n2.classList.toggle('is-focus', x.focus));
        x.head.setAttribute('r', x.focus ? 5 : 4);
      });
      gLines.append(it.line);
      card.setAttribute('data-vzb-focus', it.name);
      setAria();
      say.textContent = tx(d, '%s 강조', it.name);
    }
    // 펼쳐 보이기: 순위에서 READ만큼 읽게 두고 값으로 펼친 뒤, PEEK만큼 두었다가 순위로 접습니다. 갤러리는 REST 뒤에 되풀이합니다.
    // 마우스 · 포커스가 들어오면 기다리는 시간만 멈추고, 옮겨 가던 선은 끝까지 갑니다.
    function tick(stamp) {
      raf = 0;
      if (!on()) { stamp0 = 0; return; }
      const dt = stamp0 ? Math.min(100, stamp - stamp0) : 16;
      stamp0 = stamp;
      if (moving()) {
        springTo(m, to, MK, MC, dt);
        if (!moving()) { m.x = to; m.v = 0; }
      } else if (peek && !took && !holds.size) {
        peek.t += dt;
        if (peek.t >= peek.wait) {
          peek.t = 0;
          if (to === 0 && peek.step === 0) { peek.step = 1; peek.wait = PEEK; pick(1); }
          else if (to === 1) { peek.wait = REST; peek.step = loop ? 0 : 2; pick(0); if (!loop) peek = null; }
          else peek.wait = READ;
        }
      }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }

    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') holds.add('hover'); });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { holds.add('focus'); });
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 툴팁: 선을 짚으면 그 기간의 순위 · 값 · 앞 기간 대비 오르내림을 보이고 그 항목만 진하게 남깁니다.
    let tipT = last, tipIt = null;
    const ranked = (t) => items.filter((it) => it.rk[t]).sort((a, b) => a.rk[t] - b.rk[t]);
    interact(plot, () => ranked(tipT).length,
      (cx, cy) => {
        const r = plot.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
        let t = 0;
        for (let k = 0; k < n; k++) if (Math.abs(xs[k] - x) < Math.abs(xs[t] - x)) t = k;
        const l2 = ranked(t);
        if (!l2.length) return -1;
        let best = 0;
        l2.forEach((it, k) => { if (Math.abs(yAt(it, t) - y) < Math.abs(yAt(l2[best], t) - y)) best = k; });
        tipT = t;
        return best;
      },
      (k) => {
        const t = tipT, it = ranked(t)[k];
        tipIt = it;
        svg.classList.add('is-hover');
        items.forEach((x) => [x.line, x.head, x.lab].forEach((n2) => n2.classList.toggle('is-on', x === it)));
        const r = plot.getBoundingClientRect(), rk = it.rk[t], pv = t > 0 ? it.rk[t - 1] : 0, mv = rk && pv ? pv - rk : 0;
        const note = [`${labels[t]} · ${to ? rankText(rk) : show2(it.vals[t])}`];
        if (t > 0 && rk && pv) note.push({ text: `${mv > 0 ? tx(d, '%s계단 오름', mv) : mv < 0 ? tx(d, '%s계단 내림', -mv) : tx(d, '그대로')} · ${tx(d, '%s 대비', labels[t - 1])}`, tone: mv > 0 ? 'good' : mv < 0 ? 'bad' : null });
        const tb = tipBody({ value: to ? show2(it.vals[t]) : rankText(rk), note }, it.name);
        return { x: r.left + xs[t], y: r.top + yAt(it, t), side: xs[t] < r.width * 0.35 ? 'right' : 'left', label: it.name, value: tb.node, text: tb.text };
      },
      () => { tipIt = null; svg.classList.remove('is-hover'); items.forEach((x) => [x.line, x.head, x.lab].forEach((n2) => n2.classList.remove('is-on'))); },
      true);
    plot.addEventListener('click', () => setFocus(tipIt));
    plot.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && tipIt) { e.preventDefault(); setFocus(tipIt); } });

    setPill();
    setAria();
    onSize(plot, layout);
    onSize(sw, () => { setPill(); hd.style.paddingRight = `${sw.offsetWidth + 12}px`; });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); setPill(); if (W) layout(W, H); });
    const start = () => { if (!seen) { seen = true; if (!live && !took && to === 0) peek = { step: 0, t: 0, wait: LEAD + READ }; } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (inView) start();
        else if (moving()) { m.x = to; m.v = 0; render(); }
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); kick(); }
  });
