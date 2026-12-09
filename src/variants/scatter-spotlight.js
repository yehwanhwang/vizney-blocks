  // Scatter Spotlight: 항목(점) 수십 개를 두 값(가로 x · 세로 y)의 자리에 점으로 찍고, 추세선(최소제곱)과 그 위아래 띠(band, 예: ±10분)를 긋습니다.
  // 띠 안의 점은 회색, 띠를 넘친 점만 빨강(--vzb-alert)입니다. 띠의 끝에서 점까지 넘친 거리를 빨간 선으로 긋고, 점 곁에 이름과 넘친 양을 적습니다.
  // 아래 줄에는 띠를 넘친 점의 수를 카드가 계산해 적습니다. 눈금 · 추세선 · 넘친 양은 카드가 계산합니다.
  // 눈금은 0에서 시작하지 않고 값의 범위에 맞춰 1 · 2 · 2.5 · 5로 끊습니다. 세로 눈금만 가로선으로 긋습니다.
  // 움직임: 화면에 보이면 점이 함께 나타나고 추세선이 왼쪽에서 그어진 뒤, 띠가 추세선에서 위아래로 벌어집니다(Move). 띠가 다 벌어지면
  // 넘친 점이 빨개지며 띠의 끝에서 점까지 넘친 거리 선이 뻗고, 넘친 양이 그 선을 따라 셉니다. 다 뻗으면 넘친 곳만 세 번 깜빡이고 멈춥니다(Bar Overflow와 같은 박자).
  // 마우스를 올리거나 포커스한 뒤 좌우 화살표를 누르면 점을 x 순서대로 잠시 짚어 볼 수 있고(툴팁은 추세선 대비와 평균 대비), 누르거나 Enter를 누르면 그 점에 머뭅니다(다시 누르거나 Esc로 풉니다).
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 점 · 추세선 · 띠가 새 자리로 옮겨 갑니다(Move: 넘치지 않음). 같은 이름의 점이 같은 점이고,
  // 이번에 새로 띠를 넘친 점만 다 옮겨 간 뒤 한 번 깜빡입니다. 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 끝에서 잠시 쉬고 되풀이합니다.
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
    // 계산: 평균 · 최소제곱 추세선 · 점마다 추세선에서 벗어난 거리(res = y - 추세선의 값)와 띠를 넘친 양(over)
    const mean = (k) => pts.reduce((s, p) => s + p[k], 0) / N, mx = mean('x'), my = mean('y');
    let sxx = 0, sxy = 0;
    pts.forEach((p) => { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my); });
    const trend = sxx > 0 ? { b: sxy / sxx, a: my - (sxy / sxx) * mx } : { b: 0, a: my };
    pts.forEach((p) => { p.fit = trend.a + trend.b * p.x; p.res = p.y - p.fit; });
    // 띠의 반폭(band): 적지 않으면 추세선에서 벗어난 거리의 표준편차 두 배를 유효숫자 두 자리로 씁니다.
    const sd = Math.sqrt(pts.reduce((s, p) => s + p.res ** 2, 0) / Math.max(1, N - 2));
    if (d.band != null && (!fin(d.band) || d.band < 0)) throw new Error(tx(d, 'band에 띠의 반폭을 0 이상의 숫자로 적으세요.'));
    const band = d.band != null ? +d.band : +(2 * sd).toPrecision(2);
    pts.forEach((p) => { p.over = Math.max(0, Math.abs(p.res) - band) * Math.sign(p.res); p.out = Math.abs(p.res) > band; });
    const outs = pts.filter((p) => p.out);
    const ord = pts.slice().sort((p, q) => p.x - q.x || p.y - q.y || p.i - q.i);
    ord.forEach((p, k) => { p.k = k; });
    const xmin = ord[0].x, xmax = ord[N - 1].x, ymin = Math.min(...pts.map((p) => p.y)), ymax = Math.max(...pts.map((p) => p.y));
    const sgn = (fa, v) => { const [a, u] = fa.parts(Math.abs(v)); return withUnit(`${/[1-9]/.test(a) ? (v < 0 ? '-' : '+') : ''}${a}`, u); };
    const bandShow = `±${show(yf, band).replace(/(\d)\.0(?=\D*$)/, '$1')}`;   // 띠는 대개 딱 떨어지는 값이라 '10.0분'을 '10분'으로 적습니다
    const label = d.bandLabel || tx(d, '추세선');
    const inText = f.lang === 'en' ? label.toLowerCase() : label;   // 문장 안의 영어 이름은 소문자로
    // 짚어 둔 점(pin): 보는 사람이 눌러 둔 점(카드 요소의 data-vzb-focus)이 있으면 그것, 없으면 focus. 없으면 -1.
    const byName = (n) => pts.findIndex((p) => p.name === String(n));
    const saved = card.getAttribute('data-vzb-focus');
    let pin = saved != null ? (saved === 'null' ? -1 : byName(saved)) : d.focus != null && d.focus !== '' ? byName(d.focus) : -1;
    let at = -1, gat = Math.max(0, pin);   // at: 지금 짚은 점(마우스를 올린 점 포함), gat: 안내선이 붙은 마지막 점

    // 머리: 제목 · 부제와 오른쪽 위 다시 보기 단추. 아래 줄: 띠를 넘친 점의 수(Bar Overflow처럼 빨간 견본과 함께).
    head(card, d, f, null);
    const btn = el('button', 'vzb-sc-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-sc-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    card.querySelector('.vzb-hd').append(btn);
    const sumOf = (n) => (!n ? tx(d, '모두 %1 %2 안', inText, bandShow) : tx(d, '%1개 중 %2개 %3 %4 밖', N, n, inText, bandShow));
    const sumEl = el('p', 'vzb-sc-sum');
    let sumNow = null;
    const setSum = (n) => { const text = sumOf(n); if (text === sumNow) return; sumNow = text; sumEl.replaceChildren(...(n ? [el('i', 'vzb-sc-key')] : []), text); };

    const foot = el('div', 'vzb-foot vzb-fill vzb-sc');
    const plot = el('div', 'vzb-plot vzb-sc-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    const svg = svgEl('svg', { class: 'vzb-sc-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    const ctl = el('div', 'vzb-sc-ctl');
    ctl.append(sumEl);
    foot.append(plot, ctl);
    card.append(foot);
    setSum(outs.length);
    const say = el('span', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    card.append(say);
    plot.setAttribute('aria-label', tx(d, '%1. 점 %2개 가운데 %3개가 %4 %5 밖입니다. 좌우 화살표로 점을 %6 순서대로 옮기고 Enter로 고르며 Esc로 풉니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', N, outs.length, inText, bandShow, xName));
    // 화면 낭독기용 표: 점마다 x · y(· 크기) 값과 추세선 대비
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), xName, yName, tx(d, '추세선 대비'), ...(sized ? [zName] : [])].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    ord.forEach((p) => {
      const tr = el('tr');
      tr.append(el('th', null, p.name), el('td', null, show(xf, p.x)), el('td', null, show(yf, p.y)), el('td', null, sgn(yf, p.res)), ...(sized ? [el('td', null, p.size == null ? tx(d, '데이터 없음') : show(zf, p.size))] : []));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 그림(아래부터): 가로 눈금선과 눈금 값 · 축 이름 · 띠 · 추세선과 그 이름 · 넘친 거리 선 · 점 · 안내선과 축의 값 알약 · 넘친 점의 이름과 넘친 양 · 짚은 점의 고리와 이름
    // 띠와 추세선은 그래프 칸 밖으로 나가지 않게 잘라 냅니다(clipPath). 추세선의 이름과 띠의 값은 선의 오른쪽 끝, 점 칸 밖에 붙입니다(이름은 선 위, 값은 선 아래).
    const cid = `vzb-sc${Math.random().toString(36).slice(2, 8)}`;
    const defs = svgEl('defs', {}), clip = svgEl('clipPath', { id: cid }), clipR = svgEl('rect', {});
    clip.append(clipR);
    defs.append(clip);
    const gridG = svgEl('g', {}), axG = svgEl('g', {}), bandG = svgEl('g', { 'clip-path': `url(#${cid})` }), trendG = svgEl('g', {}), redG = svgEl('g', {}), dotsG = svgEl('g', {}), guideG = svgEl('g', { opacity: 0 }), labG = svgEl('g', {}), topG = svgEl('g', {});
    const bandA = svgEl('path', { class: 'vzb-sc-band' }), bandU = svgEl('line', { class: 'vzb-sc-bedge' }), bandD = svgEl('line', { class: 'vzb-sc-bedge' });
    bandG.append(bandA, bandU, bandD);
    const tline = svgEl('line', { class: 'vzb-sc-tline', 'clip-path': `url(#${cid})` }), tlab = svgText(0, 0, label, 'vzb-sc-tlab', 'start'), tval = svgText(0, 0, bandShow, 'vzb-sc-tval', 'start');
    trendG.append(tline, tlab, tval);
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
      p.rl = svgEl('line', { class: 'vzb-sc-rline', opacity: 0 });
      redG.append(p.rl);
      // 넘친 점의 이름(글자색)과 넘친 양(빨강): 한 줄로 점 곁에 적습니다.
      p.lab = svgEl('text', { class: 'vzb-sc-olab', opacity: 0 });
      p.labN = svgEl('tspan', { class: 'vzb-sc-oname' });
      p.labN.textContent = p.name;
      p.labV = svgEl('tspan', { class: 'vzb-sc-oval', dx: 6 });
      p.lab.append(p.labN, p.labV);
      labG.append(p.lab);
    });
    svg.append(defs, gridG, axG, bandG, trendG, redG, dotsG, guideG, labG, topG);

    const fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    const M = motion(card), [MK, MC] = M.pair('move'), POP = M.curve('pop'), MOVE = M.curve('move'), FADE = M.ms('fade') || 1;
    // 시간표(밀리초): 처음의 뜸(Lead) 뒤에 점이 함께 나타나고(Fade) 추세선이 그어진 뒤, 띠가 벌어지고(Move), 넘친 거리 선이 뻗고(Move), 쉬었다가 세 번 깜빡입니다.
    const T0 = M.ms('lead'), FA = FADE * 2, TL0 = T0 + FA, TLD = 760, TB0 = TL0 + TLD, TR0 = TB0 + MOVE.dur, FULL = TR0 + MOVE.dur, WAIT = 260, BLINK = 440, TIMES = 3, TOTAL = FULL + WAIT + BLINK * TIMES;
    const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : MOVE.at(x * MOVE.dur));
    let W = 0, H = 0, GL = 0, PW = 1, yT = 0, y0 = 1, GRr = 8, t = 0, RP = 10, xlo = 0, xhi = 1, ylo = 0, yhi = 1;
    let TL = null, BW = 0, yTicks = [], xTicks = [];   // 추세선 끝점(화면 px), 띠의 반폭(px), 눈금 글자(알약이 덮으면 숨깁니다)
    const X = (v) => GL + ((v - xlo) / (xhi - xlo)) * PW, Y = (v) => y0 - ((v - ylo) / (yhi - ylo)) * (y0 - yT);
    const gd = { x: 0, v: 0 };   // 안내선이 뻗은 정도
    let spotT = 1e9, gridA = 1, moving = false, gone = [], from = before(card), flash = BLINK, tl = null, bw = null, fresh = new Set();

    // 눈금: 1 · 2 · 2.5 · 5로 끊고, 범위의 6%를 비운 뒤 눈금에 맞춰 넓힙니다. 값이 모두 0 이상이면 0 밑으로 내려가지 않습니다.
    const nice = (lo, hi, want) => {
      const R = hi - lo || Math.abs(hi) * 0.2 || 1;
      let a = lo - R * 0.06, b = hi + R * 0.06;
      if (lo >= 0 && a < 0) a = 0;
      const rw = (b - a) / Math.max(1, want), mag10 = 10 ** Math.floor(Math.log10(rw));
      const st = [1, 2, 2.5, 5, 10].map((m) => m * mag10).find((s) => s >= rw * 0.999) || rw;
      const l = Math.floor(a / st + 1e-9) * st, h = Math.ceil(b / st - 1e-9) * st, ticks = [];
      for (let i = Math.round(l / st); i * st <= h + st * 1e-9; i++) ticks.push(+(i * st).toPrecision(12));
      return { lo: ticks[0], hi: ticks[ticks.length - 1], ticks };
    };
    // 원화 눈금은 한 축 안에서 같은 단위로 적습니다(2만 · 4만 · 6만). 칸마다 '20,000원'과 '10만'이 섞이면 길고 읽기 어렵기 때문입니다.
    const tickText = (fa, v, ticks) => {
      if (fa === xf ? d.xFormat === 'krw' : d.yFormat === 'krw') {
        const top = Math.max(...ticks.map(Math.abs));
        if (top >= 1e4 && top < 1e8) return v ? withUnit(num(v / 1e4, Number.isInteger(v / 1e4) ? 0 : 1), '만') : '0';
      }
      const [a, u] = fa.parts(v);
      return (fa.plain ? a : withUnit(a, u)).replace(/(\d)\.0(?=\D*$)/, '$1');
    };
    const PH = 20;   // 축의 값 알약 높이

    function layout(w, h) {
      W = w; H = h;
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      RP = Math.min(len(card, 'radius-mark', 10), 10);
      const fam = getComputedStyle(card).fontFamily;
      yT = 26; y0 = Math.max(yT + 40, h - 24);
      const ph = y0 - yT, yd = nice(ymin, ymax, Math.max(3, Math.min(6, Math.round(ph / 32))));   // 눈금 사이가 32px 안팎이 되게 끊습니다(셋 아래로는 줄이지 않습니다)
      const ytx = yd.ticks.map((v) => tickText(yf, v, yd.ticks));
      // 왼쪽 여백은 눈금 값과, 짚은 점의 세로 값 알약이 카드 밖으로 나가지 않을 만큼입니다.
      const pillW = Math.max(...pts.map((p) => Math.ceil(textW(show(yf, p.y), 700, fam, 12)) + 16));
      GL = Math.max(Math.ceil(Math.max(...ytx.map((s) => textW(s, 400, fam, 12)))) + 10, pillW + 4);
      GRr = Math.ceil(Math.max(textW(label, 500, fam, 12), textW(bandShow, 700, fam, 14))) + 12;
      PW = Math.max(40, w - GL - GRr);
      let want = Math.max(3, Math.min(8, Math.round(PW / 90))), xd, xtx;
      for (let k = 0; k < 4; k++) {
        xd = nice(xmin, xmax, want);
        xtx = xd.ticks.map((v) => tickText(xf, v, xd.ticks));
        if (xd.ticks.length < 3 || Math.max(...xtx.map((s) => textW(s, 400, fam, 12))) + 14 <= PW / (xd.ticks.length - 1)) break;
        want--;
      }
      xlo = xd.lo; xhi = xd.hi; ylo = yd.lo; yhi = yd.hi;
      gridG.replaceChildren();
      yTicks = yd.ticks.map((v, i) => {
        const y = Math.round(Y(v)) + 0.5, tEl = svgText(GL - 8, y + 4, ytx[i], 'vzb-sc-tick', 'end');
        gridG.append(svgEl('line', { class: 'vzb-sc-grid', x1: GL, x2: fx(GL + PW), y1: y, y2: y }), tEl);
        return { el: tEl, y };
      });
      // 세로 눈금선은 긋지 않고 눈금 값만 적습니다(다른 카드처럼 가로선만).
      xTicks = xd.ticks.map((v, i) => {
        const tEl = svgText(X(v), y0 + 16, xtx[i], 'vzb-sc-tick', 'middle');
        gridG.append(tEl);
        return { el: tEl, x: X(v), w: textW(xtx[i], 400, fam, 12) };
      });
      axG.replaceChildren(svgText(0, 12, `↑ ${yName}`, 'vzb-sc-axis', 'start'), svgText(GL + PW, 12, `${xName} →`, 'vzb-sc-axis', 'end'));
      clipR.setAttribute('x', GL); clipR.setAttribute('y', yT); clipR.setAttribute('width', PW); clipR.setAttribute('height', y0 - yT);
      pts.forEach((p) => { p.px = X(p.x); p.py = Y(p.y); });
      // 추세선과 띠는 점 칸의 왼쪽 끝에서 오른쪽 끝까지 긋습니다(칸 밖은 잘라 냅니다).
      TL = [GL, Y(trend.a + trend.b * xlo), GL + PW, Y(trend.a + trend.b * xhi)];
      BW = (band / (yhi - ylo)) * (y0 - yT);
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 앞 장면에서 시작합니다. 같은 이름의 점은 있던 자리에서, 새 점은 제자리에서 나타나고, 빠진 점은 그 자리에서 흐려집니다.
    // 카드 크기가 달라졌으면 옮겨 가지 않고, 앞 카드가 재생하던 중이었으면 그 자리에서 마저 재생합니다.
    function begin(prev) {
      if (!prev || !prev.inView || prev.W !== W || prev.H !== H || !Array.isArray(prev.pts)) return;
      if (prev.t != null) { t = prev.t; playing = true; seen = true; return; }
      const old = new Map(prev.pts.map((q) => [q.name, q]));
      pts.forEach((p) => {
        const q = old.get(p.name);
        if (q) old.delete(p.name);
        p.sx = { x: q ? q.x : p.px, v: q ? q.vx : 0 };
        p.sy = { x: q ? q.y : p.py, v: q ? q.vy : 0 };
        p.a = q ? q.a : 0;
        if (p.out && !(q && q.out)) fresh.add(p.i);   // 이번에 새로 띠를 넘친 점
      });
      gone = [...old.values()].map((q) => { const c = svgEl('circle', { class: `vzb-sc-dot vzb-sc-gone${q.out ? ' is-out' : ''}`, r: q.r, cx: fx(q.x), cy: fx(q.y) }); dotsG.append(c); return { c, a: q.a }; });
      tl = TL.map((v, k) => ({ x: prev.tl ? prev.tl[k] : v, v: prev.tl ? prev.tlv[k] : 0 }));
      bw = { x: prev.bw != null ? prev.bw : BW, v: prev.bwv || 0 };
      if (prev.axes !== axesKey()) gridA = 0;   // 눈금이 달라졌으면 다 옮겨 간 뒤에 다시 긋습니다
      moving = true;
      t = 1e9;
    }
    const axesKey = () => [xlo, xhi, ylo, yhi].join('|');
    function settle() {
      moving = false;
      gone.forEach((g) => g.c.remove());
      gone = [];
      tl = null; bw = null;
      if (fresh.size) flash = 0;   // 이번에 새로 넘친 점만 한 번 깜빡입니다
    }
    function step(dt) {
      let busy = false;
      const go = (sp, to, span) => {
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      pts.forEach((p) => { go(p.sx, p.px, W); go(p.sy, p.py, H); if (p.a < 1) { p.a = Math.min(1, p.a + dt / FA); busy = true; } });
      tl.forEach((sp, k) => go(sp, TL[k], k % 2 ? H : W));
      go(bw, BW, H);
      gone.forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); g.c.setAttribute('opacity', fx(g.a)); if (g.a > 0) busy = true; });
      if (!busy) settle();
    }
    // 화면의 추세선(L)에서 x 자리의 높이
    const footAt = (L, x) => L[1] + ((L[3] - L[1]) * (x - L[0])) / ((L[2] - L[0]) || 1);
    function render() {
      if (!W) return;
      const mv = moving, L = mv ? tl.map((s) => s.x) : TL, pr = mv ? 1 : ease((t - TL0) / TLD);
      const bwNow = mv ? bw.x : BW * ease((t - TB0) / MOVE.dur), rg = mv ? 1 : ease((t - TR0) / MOVE.dur);
      // 깜빡임: 다 뻗은 뒤 넘친 곳만 옅어졌다 돌아오기를 되풀이하고, 진한 상태로 끝납니다. 마우스 · 포커스로 값을 읽는 동안은 진하게 둡니다.
      const b = (t - FULL - WAIT) / BLINK, wave = (x) => 1 - 0.84 * (0.5 - 0.5 * Math.cos(2 * Math.PI * x));
      const glow = mv || b <= 0 || b >= TIMES || holds.size ? 1 : wave(b);
      const glow2 = mv || flash >= BLINK || holds.size ? 1 : wave(flash / BLINK);
      const shown = mv || t >= TR0;   // 넘친 점을 빨갛게 칠하기 시작했는지
      let cnt = 0;
      // 추세선과 띠
      tline.setAttribute('x1', fx(L[0])); tline.setAttribute('y1', fx(L[1]));
      tline.setAttribute('x2', fx(L[0] + (L[2] - L[0]) * pr)); tline.setAttribute('y2', fx(L[1] + (L[3] - L[1]) * pr));
      tline.setAttribute('opacity', pr > 0 ? 1 : 0);
      const lb = clamp((pr - 0.85) / 0.15);
      tlab.setAttribute('x', fx(L[2] + 8)); tlab.setAttribute('y', fx(L[3] - 5)); tlab.setAttribute('opacity', fx(lb));
      tval.setAttribute('x', fx(L[2] + 8)); tval.setAttribute('y', fx(L[3] + 15)); tval.setAttribute('opacity', fx(clamp(bwNow / (BW || 1))));
      bandA.setAttribute('d', bwNow > 0.3 ? `M${fx(L[0])},${fx(L[1] - bwNow)}L${fx(L[2])},${fx(L[3] - bwNow)}L${fx(L[2])},${fx(L[3] + bwNow)}L${fx(L[0])},${fx(L[1] + bwNow)}Z` : '');
      [[bandU, -1], [bandD, 1]].forEach(([ln, s]) => { ln.setAttribute('x1', fx(L[0])); ln.setAttribute('x2', fx(L[2])); ln.setAttribute('y1', fx(L[1] + s * bwNow)); ln.setAttribute('y2', fx(L[3] + s * bwNow)); ln.setAttribute('opacity', bwNow > 0.3 ? 1 : 0); });
      gridG.setAttribute('opacity', fx(gridA));
      // 점과 넘친 거리 선: 띠의 끝에서 점까지. 넘친 양은 화면의 선 길이를 그대로 세어 적습니다.
      const unit = (yhi - ylo) / (y0 - yT);
      pts.forEach((p) => {
        let cx, cy, a;
        if (mv) { cx = p.sx.x; cy = p.sy.x; a = p.a; } else { cx = p.px; cy = p.py; a = clamp((t - T0) / FA); }
        p.cx = cx; p.cy = cy; p.oa = a;
        const ft = footAt(L, cx), dy = cy - ft, side = dy < 0 ? -1 : 1, edge = ft + side * bwNow, beyond = Math.abs(dy) - bwNow;
        const red = shown && (mv ? beyond > 0.5 : p.out);
        const lit = red ? (fresh.has(p.i) ? glow2 : mv ? 1 : glow) : 1;
        p.g.classList.toggle('is-out', red);
        p.c.setAttribute('cx', fx(cx)); p.c.setAttribute('cy', fx(cy)); p.c.setAttribute('opacity', fx(a * lit));
        if (red) {
          cnt++;
          const y1 = edge, y2 = edge + (cy - edge) * rg;
          p.rl.setAttribute('x1', fx(cx)); p.rl.setAttribute('x2', fx(cx)); p.rl.setAttribute('y1', fx(y1)); p.rl.setAttribute('y2', fx(y2));
          p.rl.setAttribute('opacity', fx(lit));
          p.labV.textContent = sgn(yf, mv ? side * beyond * unit : p.over * rg);
          const right = cx < GL + PW * 0.6;
          p.lab.setAttribute('text-anchor', right ? 'start' : 'end');
          p.lab.setAttribute('x', fx(cx + (right ? 1 : -1) * (p.r + 7)));
          p.lab.setAttribute('y', fx(Math.max(yT + 4, Math.min(y0 - 6, cy + (side < 0 ? -p.r - 4 : p.r + 14)))));
          p.lab.setAttribute('opacity', fx(clamp(rg * 3)));
        } else { p.rl.setAttribute('opacity', 0); p.lab.setAttribute('opacity', 0); }
      });
      if (mv) setSum(cnt);
      // 안내선 · 알약 · 고리 · 이름. 알약이 덮는 눈금 값은 그동안 숨깁니다. 넘친 점은 이름이 이미 적혀 있으므로 고리만 둡니다.
      const p = pts[gat], g = clamp(gd.x), vis = at >= 0 || g > 0.001;
      let hideY = null, hideX = null, ga = 0;
      if (vis && p.oa > 0) {
        ga = Math.min(1, g * 2);
        guideG.setAttribute('opacity', fx(ga));
        gh.setAttribute('x1', fx(p.cx)); gh.setAttribute('x2', fx(p.cx - (p.cx - GL) * g)); gh.setAttribute('y1', fx(p.cy)); gh.setAttribute('y2', fx(p.cy));
        gv.setAttribute('x1', fx(p.cx)); gv.setAttribute('x2', fx(p.cx)); gv.setAttribute('y1', fx(p.cy)); gv.setAttribute('y2', fx(p.cy + (y0 - p.cy) * g));
        const ty = show(yf, p.y), tx_ = show(xf, p.x), fam = getComputedStyle(card).fontFamily, wy = Math.ceil(textW(ty, 700, fam, 12)) + 16, wx = Math.ceil(textW(tx_, 700, fam, 12)) + 16, rr = Math.min(RP, PH / 2);
        pillYt.textContent = ty; pillXt.textContent = tx_;
        const ly = Math.max(yT + PH / 2, Math.min(y0 - PH / 2, p.cy)), lx = Math.max(GL + wx / 2, Math.min(GL + PW - wx / 2 + GRr, p.cx));
        [[pillY, GL - 4 - wy, ly - PH / 2, wy], [pillX, lx - wx / 2, y0 + 3, wx]].forEach(([r, x, y, w]) => { r.setAttribute('x', fx(x)); r.setAttribute('y', fx(y)); r.setAttribute('width', w); r.setAttribute('height', PH); r.setAttribute('rx', rr); });
        pillYt.setAttribute('x', fx(GL - 4 - wy / 2)); pillYt.setAttribute('y', fx(ly + 4));
        pillXt.setAttribute('x', fx(lx)); pillXt.setAttribute('y', fx(y0 + 3 + PH / 2 + 4));
        hideY = ly; hideX = [lx, wx];
        const k = at >= 0 ? (spotT >= POP.dur ? 1 : POP.at(spotT)) : 0, right = p.cx > GL + PW * 0.6, named = p.g.classList.contains('is-out');
        ring.setAttribute('cx', fx(p.cx)); ring.setAttribute('cy', fx(p.cy)); ring.setAttribute('r', fx((p.r + 4) * k)); ring.setAttribute('opacity', at >= 0 && k > 0 ? 1 : 0);
        slab.textContent = p.name;
        slab.setAttribute('text-anchor', right ? 'end' : 'start');
        slab.setAttribute('x', fx(p.cx + (right ? -1 : 1) * (p.r + 7)));
        slab.setAttribute('y', fx(p.cy - p.r - 8 >= yT + 8 ? p.cy - p.r - 8 : p.cy + p.r + 18));
        slab.setAttribute('opacity', named ? 0 : fx(clamp(g * 2)));
      } else { guideG.setAttribute('opacity', 0); ring.setAttribute('opacity', 0); slab.setAttribute('opacity', 0); }
      yTicks.forEach((k) => k.el.setAttribute('opacity', hideY != null && Math.abs(k.y - hideY) < PH / 2 + 7 ? fx(1 - ga) : 1));
      xTicks.forEach((k) => k.el.setAttribute('opacity', hideX && Math.abs(k.x - hideX[0]) < (hideX[1] + k.w) / 2 + 4 ? fx(1 - ga) : 1));
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const mv = moving;
      return {
        inView, W, H, axes: axesKey(), t: !mv && playing && t < FULL ? t : null,
        pts: pts.map((p) => ({ name: p.name, r: p.r, a: p.a, out: p.out, x: mv ? p.sx.x : p.px, y: mv ? p.sy.x : p.py, vx: mv ? p.sx.v : 0, vy: mv ? p.sy.v : 0 })),
        tl: mv ? tl.map((s) => s.x) : TL, tlv: mv ? tl.map((s) => s.v) : [0, 0, 0, 0], bw: mv ? bw.x : BW, bwv: mv ? bw.v : 0,
      };
    });
    // 짚기: 짚은 점에 고리가 튀고(Pop), 나머지는 흐려지며(Fade) 안내선이 뻗습니다.
    function paint() {
      pts.forEach((p, i) => { p.g.classList.toggle('is-spot', i === at); p.g.classList.toggle('is-dim', at >= 0 && i !== at); });
      svg.classList.toggle('is-spot', at >= 0);
      if (at >= 0) dotsG.append(pts[at].g);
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
    // 옮겨 가기와 그 뒤의 한 번 깜빡임은 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const on = () => card.isConnected && inView && (moving || flash < BLINK || gridA < 1 || gBusy() || (at >= 0 && spotT < POP.dur) || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { stamp0 = 0; return; }
      const dt = stamp0 ? Math.min(100, stamp - stamp0) : 16;
      stamp0 = stamp;
      spotT += dt;
      if (moving) step(dt);
      else {
        if (gridA < 1) gridA = Math.min(1, gridA + dt / FA);
        if (flash < BLINK) { flash = Math.min(BLINK, flash + dt); if (flash >= BLINK) fresh.clear(); }
      }
      if (!moving && playing && !(holds.size && rest > 0)) {
        if (rest > 0) { rest -= dt; if (rest <= 0) reset(); }
        else {
          t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1));   // 재생 중에 마우스 · 포커스가 들어오면 멈추지 않고 여덟 배 빠르기로 마지막 장면까지 갑니다
          if (t >= TOTAL) {
            if (loop) rest = M.ms('rest'); else playing = false;
            if (pin >= 0 && at < 0) setSpot(pin);
            if (holds.size) requestAnimationFrame(() => again(plot));
          }
        }
      }
      springTo(gd, at >= 0 ? 1 : 0, MK, MC, dt);
      if (!gBusy()) { gd.x = at >= 0 ? 1 : 0; gd.v = 0; }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function reset() { t = 0; at = -1; gd.x = 0; gd.v = 0; paint(); }
    function play() {
      if (moving) settle();
      gridA = 1; flash = BLINK; fresh.clear();
      pts.forEach((p) => { p.a = 1; });
      rest = 0; stamp0 = 0; playing = true;
      reset();
      render();
      kick();
    }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); render(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); const r = pin >= 0 ? pin : outs.length ? outs[0].i : -1; if (api.at() < 0 && r >= 0) api.show(pts[r].k); render(); } });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 점 고르기: 가장 가까운 점(손이 닿는 범위 안)의 x 순서
    const nearest = (cx, cy) => {
      const r = plot.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
      let best = -1, gap = Infinity;
      pts.forEach((p) => { if (p.oa < 0.5) return; const dd = Math.hypot(p.cx - x, p.cy - y); if (dd <= Math.max(14, p.r + 8) && dd < gap) { gap = dd; best = p.k; } });
      return best;
    };
    // 툴팁: 추세선 대비와 평균 대비(x · y 값은 축의 알약이, 넘친 양은 점 곁의 글자가 적고 있으므로 되풀이하지 않습니다)
    const api = interact(plot, N, (cx, cy) => nearest(cx, cy),
      (k) => {
        const p = ord[k], r = plot.getBoundingClientRect();
        setSpot(p.i);
        const rows = [
          { value: sgn(yf, p.res), name: tx(d, '%1 · %2 %3 대비', yName, inText, show(yf, p.fit)) },
          { value: signed(xf, p.x - mx), name: tx(d, '%1 · 평균 %2 대비', xName, show(xf, mx)) },
          { value: signed(yf, p.y - my), name: tx(d, '%1 · 평균 %2 대비', yName, show(yf, my)) },
        ];
        if (sized && p.size != null) rows.push({ value: show(zf, p.size), name: zName });
        const tb = tipBody({ rows, note: p.out ? tx(d, '%1 %2 밖', inText, bandShow) : tx(d, '%1 %2 안', inText, bandShow) }, p.name);
        return { x: r.left + p.cx, y: r.top + p.cy, label: p.name, value: tb.node, text: tb.text, side: p.cx > GL + PW / 2 ? 'left' : true };
      },
      () => setSpot(playing ? -1 : pin), false, true);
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

    if (live) { t = TOTAL; if (pin >= 0) { at = pin; gat = pin; gd.x = 1; paint(); } }   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보일 때 움직입니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && moving) { settle(); gridA = 1; flash = BLINK; fresh.clear(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
