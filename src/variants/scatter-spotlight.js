  // Scatter Spotlight: 항목(점) 수십 개를 두 값(가로 x · 세로 y)의 자리에 점으로 찍고, 두 값의 관계를 추세선과 상관계수로 읽게 하는 산점도입니다.
  // 점은 모두 회색이고, 짚은 점만 첫째 데이터 색입니다. 점마다 name · x · y(와 점의 크기 size)를 적고, 눈금 · 추세선(최소제곱) · 상관계수 · 순위는 카드가 계산합니다.
  // 눈금은 0에서 시작하지 않고 값의 범위에 맞춰 1 · 2 · 2.5 · 5로 끊습니다. 머리의 큰 숫자는 상관계수(r)이고, 점을 짚으면 그 점의 이름과 순위(y 기준)를 뒤에 적습니다.
  // 움직임: 화면에 보이면 점이 x 순서대로 차례로(Seq) 가로축에서 제 자리로 떠오르고, 다 오르면 추세선이 왼쪽에서 그어지며 상관계수가 그에 맞춰 셉니다.
  // focus(점의 이름)를 적으면 그 뒤에 그 점이 짚입니다: 나머지 점이 흐려지고, 그 점에서 두 축으로 안내선이 그어져 축에 값이 적힙니다.
  // 마우스를 올리거나 포커스한 뒤 좌우 화살표를 누르면 점을 x 순서대로 잠시 짚어 볼 수 있고(툴팁은 평균과 추세선 대비), 누르거나 Enter를 누르면 그 점에 머뭅니다(다시 누르거나 Esc로 풉니다).
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 점 · 추세선이 새 자리로 옮겨 갑니다(Move: 넘치지 않음). 같은 이름의 점이 같은 점입니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 끝에서 잠시 쉬고 되풀이합니다.
  mount('scatter-spotlight', (card, d, f) => {
    // 걸러서 남은 것이 없을 때(points가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if (Array.isArray(d.points) && !d.points.length) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-sc-none', tx(d, '표시할 항목이 없습니다.')));
      return;
    }
    const raw = Array.isArray(d.points) ? d.points : [];
    if (raw.some((p) => !p || p.name == null || p.name === '' || !fin(p.x) || !fin(p.y) || (fin(p.size) && p.size < 0))) throw new Error(tx(d, 'points를 확인하세요.'));
    if (raw.length < 3) throw new Error(tx(d, 'points에 항목을 3개 이상 적으세요.'));
    const pts = raw.map((p, i) => ({ i, name: String(p.name), x: +p.x, y: +p.y, size: fin(p.size) ? +p.size : null, a: 1 })), N = pts.length;
    const ax = (pre) => { const fa = format({ format: d[`${pre}Format`], unit: d[`${pre}Unit`], decimals: d[`${pre}Decimals`] }, d); fa.plain = !d[`${pre}Format`] || d[`${pre}Format`] === 'count'; return fa; };
    const xf = ax('x'), yf = ax('y'), zf = format({ format: 'count', unit: d.sizeUnit, decimals: d.sizeDecimals }, d);
    const xName = d.xLabel || tx(d, '가로축'), yName = d.yLabel || tx(d, '세로축'), zName = d.sizeLabel || tx(d, '크기');
    const sized = pts.some((p) => p.size != null), zs = pts.map((p) => p.size).filter((v) => v != null), zmin = sized ? Math.min(...zs) : 0, zmax = sized ? Math.max(...zs) : 0;
    pts.forEach((p) => { p.r = sized ? 4 + 6 * Math.sqrt(zmax > zmin ? ((p.size == null ? zmin : p.size) - zmin) / (zmax - zmin) : 0.5) : 5; });
    // 계산: 평균 · 최소제곱 추세선 · 상관계수 · y 기준 순위(큰 값이 1위)
    const mean = (k) => pts.reduce((s, p) => s + p[k], 0) / N, mx = mean('x'), my = mean('y');
    let sxx = 0, syy = 0, sxy = 0;
    pts.forEach((p) => { sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; sxy += (p.x - mx) * (p.y - my); });
    const trend = sxx > 0 ? { b: sxy / sxx, a: my - (sxy / sxx) * mx } : null, corr = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
    pts.forEach((p) => { p.rank = 1 + pts.filter((q) => q.y > p.y).length; });
    const ord = pts.slice().sort((p, q) => p.x - q.x || p.y - q.y || p.i - q.i);
    ord.forEach((p, k) => { p.k = k; });
    const xmin = ord[0].x, xmax = ord[N - 1].x, ymin = Math.min(...pts.map((p) => p.y)), ymax = Math.max(...pts.map((p) => p.y));
    // 짚어 둔 점(pin): 보는 사람이 눌러 둔 점(카드 요소의 data-vzb-focus)이 있으면 그것, 없으면 focus. 없으면 -1(전체 장면).
    const byName = (n) => pts.findIndex((p) => p.name === String(n));
    const saved = card.getAttribute('data-vzb-focus');
    let pin = saved != null ? (saved === 'null' ? -1 : byName(saved)) : d.focus != null && d.focus !== '' ? byName(d.focus) : -1;
    let at = -1, gat = Math.max(0, pin);   // at: 지금 짚은 점(마우스를 올린 점 포함), gat: 안내선이 붙은 마지막 점
    const fmtR = (v) => `${v < -0.005 ? '-' : ''}${num(Math.abs(v), 2)}`;
    const mag = (fa, v) => (fa.rel ? show(fa, v) : `${pp(fa, v)}%p`);

    // 머리: 제목 · 부제, 그 아래 상관계수(r)와 설명. 점을 짚으면 설명이 그 점의 이름과 순위로 바뀝니다.
    head(card, d, f, null);
    const btn = el('button', 'vzb-sc-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-sc-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    card.querySelector('.vzb-hd').append(btn);
    const fig = el('div', 'vzb-fig'), numEl = el('div', 'vzb-num vzb-sc-num'), numT = document.createTextNode(''), dl = el('span', 'vzb-delta'), vs = el('span', 'vzb-vs');
    numEl.append(numT);
    dl.append(vs);
    fig.append(numEl, dl);
    card.append(fig);
    let figKey = '';
    const setFig = (v) => { const k = fmtR(v); if (k !== figKey) { figKey = k; numT.nodeValue = k; } };
    const setVs = () => { vs.textContent = at >= 0 ? tx(d, '%1 · %2 기준 %3개 중 %4위', pts[at].name, yName, N, pts[at].rank) : tx(d, '상관계수 · %s개 항목', N); };

    const foot = el('div', 'vzb-foot vzb-fill vzb-sc');
    const plot = el('div', 'vzb-plot vzb-sc-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    const svg = svgEl('svg', { class: 'vzb-sc-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(plot);
    card.append(foot);
    const say = el('span', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    card.append(say);
    const describe = () => plot.setAttribute('aria-label', tx(d, '%1. 점 %2개, 상관계수 %3. 좌우 화살표로 점을 %4 순서대로 옮기고 Enter로 고르며 Esc로 풉니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', N, fmtR(corr), xName));
    // 화면 낭독기용 표: 점마다 x · y(· 크기) 값
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), xName, yName, ...(sized ? [zName] : [])].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    ord.forEach((p) => {
      const tr = el('tr');
      tr.append(el('th', null, p.name), el('td', null, show(xf, p.x)), el('td', null, show(yf, p.y)), ...(sized ? [el('td', null, p.size == null ? tx(d, '데이터 없음') : show(zf, p.size))] : []));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 그림: 눈금선과 눈금 값 · 축 이름 · 추세선 · 안내선과 축의 값 알약 · 점 · 짚은 점의 고리와 이름
    const gridG = svgEl('g', {}), axG = svgEl('g', {}), trendG = svgEl('g', { class: 'vzb-sc-trend' }), guideG = svgEl('g', { opacity: 0 }), dotsG = svgEl('g', {}), topG = svgEl('g', {});
    const tline = svgEl('line', { class: 'vzb-sc-tline' }), tlab = svgEl('text', { class: 'vzb-sc-tlab', 'text-anchor': 'start' });
    tlab.textContent = tx(d, '추세선');
    trendG.append(tline, tlab);
    const gh = svgEl('line', { class: 'vzb-sc-guide' }), gv = svgEl('line', { class: 'vzb-sc-guide' });
    const pillY = svgEl('rect', { class: 'vzb-sc-pill' }), pillYt = svgText(0, 0, '', 'vzb-sc-pillt', 'middle'), pillX = svgEl('rect', { class: 'vzb-sc-pill' }), pillXt = svgText(0, 0, '', 'vzb-sc-pillt', 'middle');
    guideG.append(gh, gv, pillY, pillYt, pillX, pillXt);
    const ring = svgEl('circle', { class: 'vzb-sc-ring', opacity: 0 }), slab = svgText(0, 0, '', 'vzb-sc-slab', 'start');
    topG.append(ring, slab);
    pts.forEach((p) => {
      p.g = svgEl('g', { class: 'vzb-sc-pt' });
      p.c = svgEl('circle', { class: 'vzb-sc-dot', r: p.r, opacity: 0 });
      p.g.append(p.c);
      dotsG.append(p.g);
    });
    svg.append(gridG, axG, trendG, dotsG, guideG, topG);

    const fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    const M = motion(card), [MK, MC] = M.pair('move'), POP = M.curve('pop'), MOVE = M.curve('move'), FADE = M.ms('fade') || 1;
    // 시간표(밀리초): 처음의 뜸(Lead) 뒤에 점이 차례로(Seq를 점 수로 나눈 간격, 위아래 한계는 카드가 둡니다) 떠오르고, 다 오르면 추세선이 그어지며, 그 뒤에 focus의 점이 짚입니다.
    const T0 = M.ms('lead'), GAP = Math.max(8, Math.min(60, M.ms('seq') / N)), TLD = 760;
    const TL0 = T0 + (N - 1) * GAP + MOVE.dur - 120, TL1 = TL0 + TLD, TOTAL = TL1 + 700;
    const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : MOVE.at(x * MOVE.dur));
    const rise = (age) => (age <= 0 ? 0 : age >= MOVE.dur ? 1 : MOVE.at(age));
    let W = 0, H = 0, GL = 0, PW = 1, yT = 0, y0 = 1, GRr = 8, t = 0, RP = 10, xlo = 0, xhi = 1, ylo = 0, yhi = 1, pr = 0;   // pr: 추세선이 그어진 정도(0~1)
    let tl = null, tlTo = null, TL = null;   // 추세선 끝점(화면 px)
    const X = (v) => GL + ((v - xlo) / (xhi - xlo)) * PW, Y = (v) => y0 - ((v - ylo) / (yhi - ylo)) * (y0 - yT);
    const gd = { x: 0, v: 0 }, kv = { x: 0, v: 0 };   // 안내선이 뻗은 정도, 상관계수 숫자
    let spotT = 1e9, gridA = 1, moving = false, gone = [], from = before(card), spotDone = true;

    // 눈금: 1 · 2 · 2.5 · 5로 끊고, 범위의 6%를 비운 뒤 눈금에 맞춰 넓힙니다. 값이 모두 0 이상이면 0 밑으로 내려가지 않습니다.
    const nice = (lo, hi, want) => {
      const R = hi - lo || Math.abs(hi) * 0.2 || 1;
      let a = lo - R * 0.06, b = hi + R * 0.06;
      if (lo >= 0 && a < 0) a = 0;
      const raw = (b - a) / Math.max(1, want), mag10 = 10 ** Math.floor(Math.log10(raw));
      const st = [1, 2, 2.5, 5, 10].map((m) => m * mag10).find((s) => s >= raw * 0.999) || raw;
      const l = Math.floor(a / st + 1e-9) * st, h = Math.ceil(b / st - 1e-9) * st, ticks = [];
      for (let i = Math.round(l / st); i * st <= h + st * 1e-9; i++) ticks.push(+(i * st).toPrecision(12));
      return { lo: ticks[0], hi: ticks[ticks.length - 1], ticks };
    };
    const tickText = (fa, v) => { const [a, u] = fa.parts(v); return (fa.plain ? a : withUnit(a, u)).replace(/(\d)\.0(?=\D*$)/, '$1'); };

    function layout(w, h) {
      W = w; H = h;
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      RP = Math.min(len(card, 'radius-mark', 10), 10);
      const fam = getComputedStyle(card).fontFamily;
      yT = 26; y0 = Math.max(yT + 40, h - 24);
      const ph = y0 - yT, yd = nice(ymin, ymax, Math.max(2, Math.min(6, Math.round(ph / 46))));
      const ytx = yd.ticks.map((v) => tickText(yf, v));
      GL = Math.ceil(Math.max(...ytx.map((s) => textW(s, 400, fam, 12)))) + 10;
      GRr = trend ? Math.ceil(textW(tlab.textContent, 500, fam, 12)) + 12 : 8;
      PW = Math.max(40, w - GL - GRr);
      let want = Math.max(2, Math.min(8, Math.round(PW / 90))), xd, xtx;
      for (let k = 0; k < 4; k++) {
        xd = nice(xmin, xmax, want);
        xtx = xd.ticks.map((v) => tickText(xf, v));
        if (xd.ticks.length < 3 || Math.max(...xtx.map((s) => textW(s, 400, fam, 12))) + 14 <= PW / (xd.ticks.length - 1)) break;
        want--;
      }
      xlo = xd.lo; xhi = xd.hi; ylo = yd.lo; yhi = yd.hi;
      gridG.replaceChildren();
      yd.ticks.forEach((v, i) => {
        const y = Math.round(Y(v)) + 0.5;
        gridG.append(svgEl('line', { class: 'vzb-sc-grid', x1: GL, x2: fx(GL + PW), y1: y, y2: y }), svgText(GL - 8, y + 4, ytx[i], 'vzb-sc-tick', 'end'));
      });
      xd.ticks.forEach((v, i) => {
        const x = Math.round(X(v)) + 0.5;
        gridG.append(svgEl('line', { class: 'vzb-sc-grid', x1: x, x2: x, y1: yT, y2: y0 }), svgText(X(v), y0 + 16, xtx[i], 'vzb-sc-tick', 'middle'));
      });
      axG.replaceChildren(svgText(0, 12, `↑ ${yName}`, 'vzb-sc-axis', 'start'), svgText(GL + PW, 12, `${xName} →`, 'vzb-sc-axis', 'end'));
      pts.forEach((p) => { p.px = X(p.x); p.py = Y(p.y); });
      // 추세선: 데이터의 가로 범위에서, 눈금 범위를 벗어나는 끝은 잘라 냅니다.
      if (trend) {
        let a = xmin, b = xmax;
        if (trend.b) { const u = (ylo - trend.a) / trend.b, v = (yhi - trend.a) / trend.b; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
        TL = a < b ? [X(a), Y(trend.a + trend.b * a), X(b), Y(trend.a + trend.b * b)] : null;
      } else TL = null;
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 앞 장면에서 시작합니다. 같은 이름의 점은 있던 자리에서, 새 점은 제자리에서 나타나고, 빠진 점은 그 자리에서 흐려집니다.
    // 카드 크기가 달라졌으면 옮겨 가지 않고, 앞 카드가 재생하던 중이었으면 그 자리에서 마저 재생합니다.
    function begin(prev) {
      if (!prev || !prev.inView || prev.W !== W || prev.H !== H || !Array.isArray(prev.pts)) return;
      if (prev.t != null) { t = prev.t; playing = true; seen = true; spotDone = pin < 0; at = -1; gd.x = 0; return; }
      const old = new Map(prev.pts.map((q) => [q.name, q]));
      pts.forEach((p) => {
        const q = old.get(p.name);
        if (q) old.delete(p.name);
        p.sx = { x: q ? q.x : p.px, v: q ? q.vx : 0 };
        p.sy = { x: q ? q.y : p.py, v: q ? q.vy : 0 };
        p.a = q ? q.a : 0;
      });
      gone = [...old.values()].map((q) => { const c = svgEl('circle', { class: 'vzb-sc-dot vzb-sc-gone', r: q.r, cx: fx(q.x), cy: fx(q.y) }); dotsG.append(c); return { c, a: q.a }; });
      if (TL) {
        const q = prev.tl;
        tl = TL.map((v, k) => ({ x: q ? q[k] : v, v: q ? prev.tlv[k] : 0 }));
        tlTo = TL;
      } else { tl = null; tlTo = null; }
      kv.x = prev.kv; kv.v = prev.kvv;
      if (prev.axes !== axesKey()) gridA = 0;   // 눈금이 달라졌으면 다 옮겨 간 뒤에 다시 긋습니다
      moving = true;
      t = 1e9;
    }
    const axesKey = () => [xlo, xhi, ylo, yhi].join('|');
    function settle() {
      moving = false;
      gone.forEach((g) => g.c.remove());
      gone = [];
    }
    function step(dt) {
      let busy = false;
      const go = (sp, to, span) => {
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      pts.forEach((p) => { go(p.sx, p.px, W); go(p.sy, p.py, H); if (p.a < 1) { p.a = Math.min(1, p.a + dt / (FADE * 2)); busy = true; } });
      if (tl) tl.forEach((sp, k) => go(sp, tlTo[k], k % 2 ? H : W));
      go(kv, corr, 1);
      gone.forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); g.c.setAttribute('opacity', fx(g.a)); if (g.a > 0) busy = true; });
      if (!busy) settle();
    }
    // 짚은 점의 이름은 점 곁(오른쪽 절반에서는 왼쪽)에, 안내선은 점에서 두 축으로 뻗습니다.
    function render() {
      if (!W) return;
      const mv = moving;
      pts.forEach((p) => {
        let cx, cy, a;
        if (mv) { cx = p.sx.x; cy = p.sy.x; a = p.a; } else {
          const age = t - T0 - p.k * GAP, u = rise(age);
          cx = p.px; cy = y0 + (p.py - y0) * u; a = age <= 0 ? 0 : Math.min(1, age / (FADE * 2));
        }
        p.cx = cx; p.cy = cy; p.oa = a;
        p.c.setAttribute('cx', fx(cx)); p.c.setAttribute('cy', fx(cy)); p.c.setAttribute('opacity', fx(a));
      });
      // 추세선
      pr = mv ? 1 : ease((t - TL0) / TLD);
      const L = mv ? (tl ? tl.map((sp) => sp.x) : null) : TL;
      if (L && pr > 0) {
        tline.setAttribute('x1', fx(L[0])); tline.setAttribute('y1', fx(L[1]));
        tline.setAttribute('x2', fx(L[0] + (L[2] - L[0]) * pr)); tline.setAttribute('y2', fx(L[1] + (L[3] - L[1]) * pr));
        tline.setAttribute('opacity', 1);
        tlab.setAttribute('x', fx(L[2] + 8)); tlab.setAttribute('y', fx(L[3] + 4));
        tlab.setAttribute('opacity', fx(clamp((pr - 0.85) / 0.15)));
      } else { tline.setAttribute('opacity', 0); tlab.setAttribute('opacity', 0); }
      setFig(mv ? kv.x : corr * pr);
      gridG.setAttribute('opacity', fx(gridA));
      // 안내선 · 알약 · 고리 · 이름
      const p = pts[gat], g = clamp(gd.x), vis = at >= 0 || g > 0.001;
      if (vis && p.oa > 0) {
        guideG.setAttribute('opacity', fx(Math.min(1, g * 2)));
        gh.setAttribute('x1', fx(p.cx)); gh.setAttribute('x2', fx(p.cx - (p.cx - GL) * g)); gh.setAttribute('y1', fx(p.cy)); gh.setAttribute('y2', fx(p.cy));
        gv.setAttribute('x1', fx(p.cx)); gv.setAttribute('x2', fx(p.cx)); gv.setAttribute('y1', fx(p.cy)); gv.setAttribute('y2', fx(p.cy + (y0 - p.cy) * g));
        const ty = show(yf, p.y), tx_ = show(xf, p.x), fam = getComputedStyle(card).fontFamily, wy = Math.ceil(textW(ty, 700, fam, 12)) + 16, wx = Math.ceil(textW(tx_, 700, fam, 12)) + 16, hh = 20, rr = Math.min(RP, hh / 2);
        pillYt.textContent = ty; pillXt.textContent = tx_;
        const ly = Math.max(yT + hh / 2, Math.min(y0 - hh / 2, p.cy)), lx = Math.max(GL + wx / 2, Math.min(GL + PW - wx / 2 + GRr, p.cx));
        [[pillY, GL - 4 - wy, ly - hh / 2, wy], [pillX, lx - wx / 2, y0 + 3, wx]].forEach(([r, x, y, w]) => { r.setAttribute('x', fx(x)); r.setAttribute('y', fx(y)); r.setAttribute('width', w); r.setAttribute('height', hh); r.setAttribute('rx', rr); });
        pillYt.setAttribute('x', fx(GL - 4 - wy / 2)); pillYt.setAttribute('y', fx(ly + 4));
        pillXt.setAttribute('x', fx(lx)); pillXt.setAttribute('y', fx(y0 + 3 + hh / 2 + 4));
        const k = at >= 0 ? (spotT >= POP.dur ? 1 : POP.at(spotT)) : 0, right = p.cx > GL + PW * 0.6;
        ring.setAttribute('cx', fx(p.cx)); ring.setAttribute('cy', fx(p.cy)); ring.setAttribute('r', fx((p.r + 4) * k)); ring.setAttribute('opacity', at >= 0 && k > 0 ? 1 : 0);
        slab.textContent = p.name;
        slab.setAttribute('text-anchor', right ? 'end' : 'start');
        slab.setAttribute('x', fx(p.cx + (right ? -1 : 1) * (p.r + 7)));
        const above = p.cy - p.r - 8 >= yT + 8;
        slab.setAttribute('y', fx(above ? p.cy - p.r - 8 : p.cy + p.r + 18));
        slab.setAttribute('opacity', fx(clamp(g * 2)));
      } else { guideG.setAttribute('opacity', 0); ring.setAttribute('opacity', 0); slab.setAttribute('opacity', 0); }
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const mv = moving;
      return {
        inView, W, H, axes: axesKey(), t: !mv && playing && t < TOTAL ? t : null,
        pts: pts.map((p) => ({ name: p.name, r: p.r, a: p.a, x: mv ? p.sx.x : p.px, y: mv ? p.sy.x : p.py, vx: mv ? p.sx.v : 0, vy: mv ? p.sy.v : 0 })),
        tl: mv ? (tl ? tl.map((s) => s.x) : null) : TL, tlv: mv && tl ? tl.map((s) => s.v) : [0, 0, 0, 0], kv: mv ? kv.x : corr, kvv: mv ? kv.v : 0,
      };
    });
    // 짚기: 짚은 점은 첫째 색, 나머지는 흐려지고(Fade) 안내선이 뻗습니다.
    function paint() {
      pts.forEach((p, i) => { p.g.classList.toggle('is-spot', i === at); p.g.classList.toggle('is-dim', at >= 0 && i !== at); });
      svg.classList.toggle('is-spot', at >= 0);
      if (at >= 0) dotsG.append(pts[at].g);
      setVs();
    }
    function setSpot(i) {
      if (i === at) return;
      at = i;
      if (i >= 0) gat = i;
      spotT = 0;
      paint();
      render();
      kick();
    }
    // 재생: 화면에 보일 때(inView)만 움직입니다. 재생 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 곧바로 마지막 장면까지 가고, 갤러리의 되풀이만 그동안 쉽니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live');
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, rest = 0, stamp0 = 0, raf = 0;
    const gBusy = () => Math.abs(gd.x - (at >= 0 ? 1 : 0)) > 0.002 || Math.abs(gd.v) > 0.01;
    const on = () => card.isConnected && inView && (moving || gridA < 1 || gBusy() || (at >= 0 && spotT < POP.dur) || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { stamp0 = 0; return; }
      const dt = stamp0 ? Math.min(100, stamp - stamp0) : 16;
      stamp0 = stamp;
      spotT += dt;
      if (moving) step(dt);
      else if (gridA < 1) gridA = Math.min(1, gridA + dt / (FADE * 2));
      if (!moving && playing && !(holds.size && rest > 0)) {
        if (rest > 0) { rest -= dt; if (rest <= 0) reset(); }
        else {
          t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1));   // 재생 중에 마우스 · 포커스가 들어오면 멈추지 않고 여덟 배 빠르기로 마지막 장면까지 갑니다
          if (!spotDone && t >= TL1) { spotDone = true; if (api.at() < 0) setSpot(pin); }   // 보는 사람이 짚고 있는 점은 그대로 둡니다
          if (t >= TOTAL) { if (loop) rest = M.ms('rest'); else playing = false; if (holds.size) requestAnimationFrame(() => again(plot)); }
        }
      }
      springTo(gd, at >= 0 ? 1 : 0, MK, MC, dt);
      if (!gBusy()) { gd.x = at >= 0 ? 1 : 0; gd.v = 0; }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function reset() {
      t = 0; at = -1; gd.x = 0; gd.v = 0; spotDone = pin < 0;
      paint();
    }
    function play() {
      if (moving) settle();
      gridA = 1;
      pts.forEach((p) => { p.a = 1; });
      rest = 0; stamp0 = 0; playing = true;
      reset();
      render();
      kick();
    }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); render(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); if (api.at() < 0 && pin >= 0) api.show(pts[pin].k); render(); } });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 점 고르기: 가장 가까운 점(손이 닿는 범위 안)의 x 순서
    const nearest = (cx, cy) => {
      const r = plot.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
      let best = -1, gap = Infinity;
      pts.forEach((p) => { if (p.oa < 0.5) return; const dd = Math.hypot(p.cx - x, p.cy - y); if (dd <= Math.max(14, p.r + 8) && dd < gap) { gap = dd; best = p.k; } });
      return best;
    };
    // 툴팁: 평균과 추세선 대비(값 자체는 축의 알약이 적고 있으므로 되풀이하지 않습니다)
    const api = interact(plot, N, (cx, cy) => nearest(cx, cy),
      (k) => {
        const p = ord[k], r = plot.getBoundingClientRect(), res = trend ? p.y - (trend.a + trend.b * p.x) : null;
        setSpot(p.i);
        const rows = [
          { value: signed(xf, p.x - mx), name: tx(d, '%1 · 평균 %2 대비', xName, show(xf, mx)) },
          { value: signed(yf, p.y - my), name: tx(d, '%1 · 평균 %2 대비', yName, show(yf, my)) },
        ];
        if (sized && p.size != null) rows.push({ value: show(zf, p.size), name: zName });
        const note = res == null ? null : Math.abs(res) < 1e-9 ? tx(d, '추세선 위') : tx(d, res > 0 ? '추세선보다 %s 높음' : '추세선보다 %s 낮음', mag(yf, Math.abs(res)));
        const tb = tipBody({ rows, note }, p.name);
        return { x: r.left + p.cx, y: r.top + p.cy, label: p.name, value: tb.node, text: tb.text, side: p.cx > GL + PW / 2 ? 'left' : true };
      },
      () => setSpot(spotDone ? pin : -1), false, true);
    // 누르거나 Enter를 누르면 그 점에 머뭅니다. 머물던 점을 다시 누르면(빈 곳을 눌러도) 풀립니다. Esc는 모두 풉니다.
    const keepPin = (i) => {
      pin = i;
      card.setAttribute('data-vzb-focus', i < 0 ? 'null' : pts[i].name);
      if (i >= 0) say.textContent = tx(d, '%s 강조', pts[i].name);
    };
    plot.addEventListener('click', (e) => {
      const k = nearest(e.clientX, e.clientY);
      if (k < 0) { if (pin >= 0) { keepPin(-1); setSpot(-1); } return; }
      keepPin(pin === ord[k].i ? -1 : ord[k].i);
    });
    plot.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && api.at() >= 0) { e.preventDefault(); const i = ord[api.at()].i; keepPin(pin === i ? -1 : i); }
      else if (e.key === 'Escape' && (pin >= 0 || at >= 0)) { e.preventDefault(); keepPin(-1); api.end(); setSpot(-1); }
    });
    describe();
    setVs();

    if (live) { t = 1e9; if (pin >= 0) { at = pin; gat = pin; gd.x = 1; paint(); } }   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    else spotDone = pin < 0;
    if (from) inView = !!from.inView;
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보일 때 움직입니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && moving) { settle(); gridA = 1; render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
