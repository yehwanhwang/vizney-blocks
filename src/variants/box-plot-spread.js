  // Box Plot Spread: 그룹마다 한 측정값의 분포(퍼짐)를 상자 수염 그림으로 그립니다. 상자는 사분위(Q1–Q3), 상자 안의 선은 중앙값, 수염은 상자 밖 1.5 × 사분위 범위(IQR) 안에서
  // 가장 먼 값까지이고, 그 밖의 값은 이상치 점입니다. 같은 눈금에 그룹을 나란히 세워 어느 그룹이 한쪽으로 치우치고 얼마나 흩어졌는지 견줍니다.
  // 데이터는 두 가지입니다. groups[].values에 원래 값을 적으면 카드가 사분위(선형 보간: 정렬한 값에서 (n-1)×p 번째, 엑셀 QUARTILE.INC · R 7번과 같은 방법)와 수염 · 이상치를 계산합니다.
  // 이미 계산한 값이면 groups[]에 min · q1 · median · q3 · max(수염 끝)와 outliers(선택) · n(선택)을 적습니다. values가 있으면 values가 먼저입니다.
  // 짚을 그룹(focus)은 첫째 색, 나머지는 회색입니다. focus를 비우면 사분위 범위가 가장 넓은 그룹(가장 흩어진 그룹)을 짚습니다.
  // 움직임: 그룹마다 중앙값 선이 먼저 그어지고, 상자가 그 선에서 Q1과 Q3로 벌어지고, 수염이 상자 끝에서 뻗고, 이상치 점이 튑니다. 그룹은 왼쪽부터 차례로 움직입니다.
  // 값을 나타내는 상자와 수염은 넘치지 않고(Move), 이상치 점의 크기만 튑니다(Pop). 멈춘 장면만으로 모든 값이 읽힙니다. 카드가 화면에 보이면 한 번 움직이고,
  // 다시 보기 단추로 되풀이합니다. data-vzb-loop 안(갤러리)에서는 끝에서 잠시 쉬고 되풀이합니다. 재생 중에 마우스를 올리거나 포커스하면 멈추지 않고 곧바로 마지막 장면까지 갑니다.
  // 그룹을 짚으면 나머지가 옅어지고 툴팁이 Q1 → 중앙값 → Q3, 사분위 범위, 수염의 범위, 표본 수와 이상치 수를 적습니다(차트에는 눈금과 그룹 이름뿐이라 값을 툴팁이 모두 말합니다).
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 상자와 수염이 그 자리(px)에서 새 값으로 옮겨 갑니다(Move: 넘치지 않음).
  // 같은 이름의 그룹이 같은 상자입니다. 새 그룹은 0의 자리에서 자라고, 빠진 그룹은 흐려집니다. 자리가 바뀐 이상치만 옮겨 간 뒤 한 번 튑니다.
  // 눈금이 함께 바뀌어도 상자는 화면에서 있던 자리에서 새 자리로 곧장 한 번에 갑니다. 아래 줄의 숫자는 화면의 상자를 그대로 세어 함께 바뀝니다.
  mount('box-plot-spread', (card, d, f) => {
    // 걸러서 남은 그룹이 없을 때(groups가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if (Array.isArray(d.groups) && !d.groups.length) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-bp-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, groups: [] }));
      return;
    }
    if (!Array.isArray(d.groups) || d.groups.length < 2 || d.groups.length > 8) throw new Error(tx(d, 'groups에 그룹을 2~8개 적으세요.'));
    const quant = (a, p) => { const i = (a.length - 1) * p, l = Math.floor(i); return a[l] + (a[Math.min(l + 1, a.length - 1)] - a[l]) * (i - l); };
    const seenName = {};
    const items = d.groups.map((o, k) => {
      if (!o) throw new Error(tx(d, 'groups의 values에 숫자를 두 개 이상 적거나 min · q1 · median · q3 · max를 적으세요.'));
      const name = String(o.name == null ? '' : o.name);
      let st;
      if (Array.isArray(o.values)) {
        const a = o.values.filter(fin).map(Number).sort((x, y) => x - y);
        if (a.length < 2) throw new Error(tx(d, 'groups의 values에 숫자를 두 개 이상 적거나 min · q1 · median · q3 · max를 적으세요.'));
        const q1 = quant(a, 0.25), q3 = quant(a, 0.75), iq = q3 - q1, inn = a.filter((v) => v >= q1 - 1.5 * iq && v <= q3 + 1.5 * iq);
        st = { n: a.length, lo: inn.length ? inn[0] : q1, q1, med: quant(a, 0.5), q3, hi: inn.length ? inn[inn.length - 1] : q3, out: a.filter((v) => v < q1 - 1.5 * iq || v > q3 + 1.5 * iq) };
      } else {
        const need = [o.min, o.q1, o.median, o.q3, o.max];
        if (!need.every(fin)) throw new Error(tx(d, 'groups의 values에 숫자를 두 개 이상 적거나 min · q1 · median · q3 · max를 적으세요.'));
        const [lo, q1, med, q3, hi] = need.map(Number);
        if (!(lo <= q1 && q1 <= med && med <= q3 && q3 <= hi)) throw new Error(tx(d, 'min ≤ q1 ≤ median ≤ q3 ≤ max 순서로 적으세요.'));
        st = { n: fin(o.n) ? +o.n : null, lo, q1, med, q3, hi, out: (Array.isArray(o.outliers) ? o.outliers : []).filter(fin).map(Number).sort((x, y) => x - y) };
      }
      return Object.assign(st, { k, name, key: `${name}\n${(seenName[name] = (seenName[name] || 0) + 1)}` });
    });
    const N = items.length;
    const widest = items.reduce((a, it) => (it.q3 - it.q1 > a.q3 - a.q1 ? it : a), items[0]);
    const pointed = items.find((it) => it.name === d.focus) || widest;
    items.forEach((it) => { it.focus = it === pointed; });
    // 눈금: 0(음수가 있으면 그 아래)에서 가장 큰 값까지 4칸 안팎의 보기 좋은 간격. 상자는 크기를 견주므로 0에서 시작합니다.
    const all = items.flatMap((it) => [it.lo, it.hi, ...it.out]);
    const loV = Math.min(0, ...all), hiV = Math.max(...all, loV + 1);
    const raw = (hiV - loV) / 4, mag = 10 ** Math.floor(Math.log10(raw)), tstep = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw * 0.999);
    const dmin = Math.floor(loV / tstep + 1e-9) * tstep, dmax = Math.ceil(hiV / tstep - 1e-9) * tstep, ticks = [];
    for (let v = dmin; v <= dmax + tstep * 1e-6 && ticks.length < 9; v += tstep) ticks.push(+v.toFixed(10));
    const sumOf = (name, iq, rg) => tx(d, '%1 · 사분위 범위 %2 · 범위 %3', name, show(f, iq), show(f, rg));

    head(card, d, f, null);
    const foot = el('div', 'vzb-foot vzb-fill vzb-bp');
    const plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 그룹 %2개의 분포입니다. 사분위 범위가 가장 넓은 그룹은 %3입니다. 좌우 화살표로 그룹을 옮깁니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', N, widest.name));
    const svg = svgEl('svg', { class: 'vzb-bp-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    const ctl = el('div', 'vzb-bp-ctl'), btn = el('button', 'vzb-bp-btn'), sumEl = el('p', 'vzb-bp-sum');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-bp-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    let sumNow = null;
    const setSum = (text) => { if (text !== sumNow) { sumNow = text; sumEl.replaceChildren(el('i', 'vzb-bp-key'), text); } };
    setSum(sumOf(pointed.name, pointed.q3 - pointed.q1, pointed.hi - pointed.lo));
    ctl.append(sumEl);
    foot.append(plot, ctl);
    card.querySelector('.vzb-hd').append(btn);   // 다시 보기 단추는 머리의 오른쪽 위
    card.append(foot);
    // 화면 낭독기용 표: 그룹 · 최소 · Q1 · 중앙값 · Q3 · 최대(수염 끝) · 표본 수 · 이상치
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), tx(d, '최소'), 'Q1', tx(d, '중앙값'), 'Q3', tx(d, '최대'), tx(d, '표본 수'), tx(d, '이상치')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    items.forEach((it) => {
      const tr = el('tr');
      tr.append(el('th', null, it.name), ...[it.lo, it.q1, it.med, it.q3, it.hi].map((v) => el('td', null, show(f, v))), el('td', null, it.n == null ? '' : String(it.n)), el('td', null, it.out.map((v) => show(f, v)).join(', ')));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 그림: 눈금선과 눈금 값(왼쪽) · 그룹마다 수염 → 상자 → 중앙값 선(카드 바탕색 테두리로 상자 위에서도 또렷이) → 이상치 점 · 그룹 이름
    const gridG = svgEl('g', {}), goneG = svgEl('g', {}), barsG = svgEl('g', {});
    const tk = ticks.map((v) => ({ v, line: svgEl('line', { class: v === 0 ? 'vzb-bp-base' : 'vzb-bp-grid' }), tx: svgText(0, 0, show(f, v), 'vzb-bp-tick', 'end') }));
    tk.forEach((t) => gridG.append(t.line, t.tx));
    const mk = (name) => {
      const o = { g: svgEl('g', { class: 'vzb-bp-grp' }), wh: svgEl('path', { class: 'vzb-bp-wh' }), box: svgEl('rect', { class: 'vzb-bp-box' }), mh: svgEl('line', { class: 'vzb-bp-mh' }), ml: svgEl('line', { class: 'vzb-bp-ml' }), dots: svgEl('g', { class: 'vzb-bp-outs' }), nm: svgText(0, 0, name, 'vzb-bp-name', 'middle') };
      o.g.append(o.wh, o.box, o.mh, o.ml, o.dots, o.nm);
      return o;
    };
    items.forEach((it) => { Object.assign(it, mk(it.name)); it.g.classList.toggle('is-focus', it.focus); barsG.append(it.g); });
    svg.append(gridG, goneG, barsG);
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    const KS = ['lo', 'q1', 'med', 'q3', 'hi'], TOP = 8, NAMEH = 22, RD = 3.5;
    let RB = 4;
    // 시간표(밀리초): 처음의 뜸(Lead) · 그룹 사이 간격(Seq를 그룹 수로 나눔) · 한 단계(중앙값 선)가 가는 시간은 Move, 이상치의 튐은 Pop에서 읽습니다.
    // 한 그룹은 중앙값 선(0) → 상자(0.6) → 수염(1.2) → 이상치(1.9) 단계 순서로 DUR의 배수만큼 늦게 시작합니다.
    const M = motion(card), MOVE = M.curve('move'), POP = M.curve('pop');
    const T0 = M.ms('lead'), STAG = Math.max(80, Math.min(220, M.ms('seq') / N)), DUR = MOVE.dur, POPDUR = POP.dur, GDUR = DUR * 1.9 + POPDUR, BIG = 1e9;
    let W = 0, H = 0, y0 = 0, s = 1, slot = 1, gutL = 0, bw = 20, t = 0, FULL = 0, TOTAL = 0, popT = BIG;
    // 옮겨 가기: 그룹마다 Q1 · 중앙값 · Q3 · 수염 끝의 높이(px)와 자리(sx, 그림 폭에 대한 비율)를 스프링(Move)으로 새 자리에 보냅니다. 눈금이 함께 바뀌어도 있던 자리와 새 자리 사이를 한 방향으로만 갑니다.
    // 옮겨 가는 동안의 값은 그림에서 읽습니다: up은 1px이 나타내는 값이고, 높이의 차에 곱해 사분위 범위와 범위를 셉니다.
    const [MK, MC] = M.pair('move'), FADE = M.ms('fade') || 1;
    let from = before(card), moving = false, up = null, gone = [], oldDots = [];
    const dotsOf = (o, cx, list, p, a) => {
      while (o.dots.childNodes.length < list.length) o.dots.append(svgEl('circle', { class: 'vzb-bp-dot' }));
      while (o.dots.childNodes.length > list.length) o.dots.lastChild.remove();
      list.forEach((hh, i) => {
        const c = o.dots.childNodes[i];
        c.setAttribute('cx', fx(cx));
        c.setAttribute('cy', fx(y0 - hh));
        c.setAttribute('r', fx(RD * Math.max(0, p)));
        c.setAttribute('opacity', fx(clamp(p * 2) * a));
      });
    };
    // 한 그룹을 그립니다. E는 지금 그려야 할 높이(px: 바닥에서 위로), ph는 중앙값 · 상자 · 수염의 진행(0~1)입니다.
    const draw = (o, cx, E, ph) => {
      const hw = (bw / 2) * clamp(ph.m), ym = y0 - E.med, eq = clamp(ph.b), eh = clamp(ph.w);
      const q3 = E.med + (E.q3 - E.med) * eq, q1 = E.med + (E.q1 - E.med) * eq, hi = q3 + (E.hi - q3) * eh, lo = q1 - (q1 - E.lo) * eh, cw = bw * 0.3;
      for (const l of [o.mh, o.ml]) {
        l.setAttribute('x1', fx(cx - hw)); l.setAttribute('x2', fx(cx + hw));
        l.setAttribute('y1', fx(ym)); l.setAttribute('y2', fx(ym));
        l.setAttribute('opacity', ph.m > 0.01 ? 1 : 0);
      }
      const bh = q3 - q1;
      o.box.setAttribute('x', fx(cx - bw / 2)); o.box.setAttribute('y', fx(y0 - q3));
      o.box.setAttribute('width', fx(bw)); o.box.setAttribute('height', fx(Math.max(0, bh)));
      o.box.setAttribute('rx', fx(Math.min(RB, bw / 2, Math.max(0, bh) / 2)));
      o.box.setAttribute('opacity', bh >= 0.5 ? 1 : 0);
      o.wh.setAttribute('d', eh > 0.01 ? `M${fx(cx)},${fx(y0 - q3)}V${fx(y0 - hi)}M${fx(cx - cw)},${fx(y0 - hi)}H${fx(cx + cw)}M${fx(cx)},${fx(y0 - q1)}V${fx(y0 - lo)}M${fx(cx - cw)},${fx(y0 - lo)}H${fx(cx + cw)}` : '');
      return { lo, q1, med: E.med, q3, hi };
    };
    function layout(w, h) {
      W = w; H = h;
      RB = len(card, 'radius-mark', 4);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      y0 = h - NAMEH;
      s = Math.max(1, y0 - TOP) / (dmax - dmin);
      gutL = Math.ceil(Math.max(...tk.map((x) => textW(x.tx.textContent, 400, fam, 12)))) + 10;
      slot = Math.max(1, (w - gutL) / N);
      bw = Math.max(10, Math.min(56, slot * 0.5));
      tk.forEach((x) => {
        const y = y0 - (x.v - dmin) * s;
        x.line.setAttribute('x1', gutL); x.line.setAttribute('x2', w);
        x.line.setAttribute('y1', fx(y)); x.line.setAttribute('y2', fx(y));
        x.tx.setAttribute('x', gutL - 8); x.tx.setAttribute('y', fx(y + 4));
      });
      items.forEach((it) => {
        it.fx = (it.k + 0.5) / N;
        it.cx = gutL + slot * (it.k + 0.5);
        it.H = { lo: (it.lo - dmin) * s, q1: (it.q1 - dmin) * s, med: (it.med - dmin) * s, q3: (it.q3 - dmin) * s, hi: (it.hi - dmin) * s };
        it.oh = it.out.map((v) => (v - dmin) * s);
        it.start = T0 + it.k * STAG;
        // 이름이 칸보다 길면 끝을 줄임표로 줄입니다(이름 전체는 툴팁과 표에 있습니다).
        let nm = it.name;
        while (nm.length > 1 && textW(nm, 400, fam, 12) > slot - 6) nm = nm.slice(0, -1);
        it.nm.textContent = nm === it.name ? nm : `${nm.trimEnd()}…`;
        it.nm.setAttribute('y', fx(y0 + 15));
      });
      FULL = T0 + (N - 1) * STAG + GDUR;
      TOTAL = FULL + 240;
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 앞 장면에서 시작합니다. 같은 이름의 그룹은 그 자리와 높이에서, 새 그룹은 0의 자리에서 출발하고, 빠진 그룹은 그 자리에 남겨 흐려지게 합니다.
    function begin(prev) {
      if (!prev || !prev.inView || !Array.isArray(prev.groups)) return;
      const old = new Map(prev.groups.map((p) => [p.key, p])), base0 = Math.max(0, -dmin * s);
      up = { x: prev.upp > 0 ? prev.upp : 1 / s, v: prev.uv || 0 };
      items.forEach((it) => {
        const p = old.get(it.key);
        if (p) old.delete(it.key);
        it.sp = {};
        KS.forEach((k) => { it.sp[k] = { x: p ? p.h[k] : base0, v: p && p.hv ? p.hv[k] || 0 : 0 }; });
        it.sx = { x: p ? p.x : it.fx, v: p ? p.xv || 0 : 0 };
        // 이상치 점이 그대로면 그대로 두고, 달라졌으면 이전 점은 흐려지고 새 점은 다 옮겨 간 뒤 한 번 튑니다.
        const same = p && p.out.length === it.oh.length && it.oh.every((v, i) => Math.abs(v - p.out[i]) < 0.5);
        it.fresh = !same && it.oh.length > 0;
        if (p && !same && p.out.length) {
          const g = Object.assign(mk(''), { x: p.x, out: p.out, a: 1 });
          g.g.replaceChildren(g.dots);
          goneG.append(g.g);
          oldDots.push(g);
        }
      });
      gone = [...old.values()].map((p) => {
        const g = Object.assign(mk(p.name), { H: p.h, x: p.x, out: p.out, a: p.a == null ? 1 : p.a });
        goneG.append(g.g);
        return g;
      });
      moving = true;
      popT = BIG;
      t = BIG;
    }
    function settle() {
      moving = false;
      gone.forEach((g) => g.g.remove());
      oldDots.forEach((g) => g.g.remove());
      gone = []; oldDots = [];
      popT = items.some((it) => it.fresh) ? 0 : BIG;
    }
    function step(dt) {
      let busy = false;
      const go = (sp, to, span) => {
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      const hh = Math.max(1, y0);
      go(up, 1 / s, 1 / s);
      items.forEach((it) => { KS.forEach((k) => go(it.sp[k], it.H[k], hh)); go(it.sx, it.fx, 1); });
      [...gone, ...oldDots].forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); if (g.a > 0) busy = true; });
      if (!busy) settle();
    }
    const ALL = { m: 1, b: 1, w: 1 };
    function render() {
      if (!W) return;
      const mv = moving, span = slot * N;
      [...gone, ...oldDots].forEach((g) => {
        const cx = gutL + g.x * span;
        if (g.H) draw(g, cx, g.H, ALL);
        dotsOf(g, cx, g.out, 1, 1);
        g.g.setAttribute('opacity', fx(g.a));
        g.nm.setAttribute('x', fx(cx)); g.nm.setAttribute('y', fx(y0 + 15));
      });
      let best = null;
      items.forEach((it) => {
        const cx = mv ? gutL + it.sx.x * span : it.cx, u = t - it.start;
        const ph = mv ? ALL : { m: MOVE.at(u), b: MOVE.at(u - DUR * 0.6), w: MOVE.at(u - DUR * 1.2) };
        const E = mv ? { lo: it.sp.lo.x, q1: it.sp.q1.x, med: it.sp.med.x, q3: it.sp.q3.x, hi: it.sp.hi.x } : it.H;
        it.cur = draw(it, cx, E, ph);
        it.curX = mv ? it.sx.x : it.fx;
        it.nm.setAttribute('x', fx(cx));
        // 이상치: 옮겨 가는 동안 바뀐 점은 숨기고(그대로인 점은 그대로), 다 옮겨 간 뒤(popT) 바뀐 점만 튑니다. 처음 재생에서는 수염 다음에 튑니다.
        const p = mv ? (it.fresh ? 0 : 1) : popT < POPDUR ? (it.fresh ? POP.at(popT) : 1) : POP.at(u - DUR * 1.9);
        dotsOf(it, cx, it.oh, p, 1);
        if (it.focus) best = it;
      });
      if (mv && best) setSum(sumOf(best.name, (best.sp.q3.x - best.sp.q1.x) * up.x, (best.sp.hi.x - best.sp.lo.x) * up.x));
      else setSum(sumOf(pointed.name, pointed.q3 - pointed.q1, pointed.hi - pointed.lo));
      sumEl.style.opacity = mv ? 1 : fx(clamp((t - FULL) / 240));
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 아직 그리기 전이면 받은 장면을 그대로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const mv = moving;
      return {
        inView, upp: mv ? up.x : 1 / s, uv: mv ? up.v : 0,
        groups: items.map((it) => ({
          key: it.key, name: it.name, x: it.curX, xv: mv ? it.sx.v : 0, h: it.cur, hv: mv ? Object.fromEntries(KS.map((k) => [k, it.sp[k].v])) : null,
          out: it.oh.length && !mv && t >= it.start + DUR * 1.9 ? it.oh : [],
        })).concat(gone.map((g) => ({ key: `\n${g.x}`, name: g.nm.textContent, x: g.x, xv: 0, h: g.H, hv: null, out: g.out, a: g.a }))),
      };
    });

    // 재생: 화면에 보일 때(inView)만 움직입니다. 재생 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 곧바로 마지막 장면까지 가고, 갤러리의 되풀이만 그동안 쉽니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않습니다
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, rest = 0, last = 0, raf = 0;
    // 옮겨 가기와 그 뒤의 이상치 튐은 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const on = () => card.isConnected && inView && (moving || popT < POPDUR || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      if (moving) step(dt);
      else if (popT < POPDUR) { popT += dt; if (popT >= POPDUR) popT = BIG; }
      else if (rest > 0) { rest -= dt; if (rest <= 0) t = 0; }
      else {
        t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1));   // 재생 중에 마우스 · 포커스가 들어오면 멈추지 않고 여덟 배 빠르기로 마지막 장면까지 갑니다
        if (t >= TOTAL) { if (loop) rest = M.ms('rest'); else playing = false; if (holds.size) requestAnimationFrame(() => again(plot)); }   // 마우스 · 포커스 아래에서 끝났으면 다 그린 장면에서 다시 짚습니다
      }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function play() { if (moving) settle(); popT = BIG; t = 0; rest = 0; last = 0; playing = true; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); render(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); render(); } });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 툴팁: 그룹을 짚으면 그 그룹만 진하게 남기고, Q1 → 중앙값 → Q3, 사분위 범위, 수염의 범위, 표본 수와 이상치 수를 적습니다.
    interact(plot, N,
      (cx) => { const x = cx - plot.getBoundingClientRect().left - gutL; return x < 0 || x > slot * N ? -1 : Math.min(N - 1, Math.floor(x / slot)); },
      (k) => {
        const it = items[k], r = plot.getBoundingClientRect();
        svg.classList.add('is-hover');
        items.forEach((x) => x.g.classList.toggle('is-on', x === it));
        const tail = [it.n == null ? '' : tx(d, '표본 %s개', it.n), it.out.length ? tx(d, it.out.length === 1 ? '이상치 %s개|1' : '이상치 %s개', it.out.length) : ''].filter(Boolean).join(' · ');
        const note = [tx(d, '사분위 범위 %s', show(f, it.q3 - it.q1)), tx(d, '범위 %1 – %2', show(f, it.lo), show(f, it.hi)), tail];
        const tb = tipBody({ flow: [{ value: show(f, it.q1), name: 'Q1' }, { value: show(f, it.med), name: tx(d, '중앙값') }, { value: show(f, it.q3), name: 'Q3' }], note }, it.name);
        // 툴팁은 짚은 상자 옆(왼쪽 절반의 그룹은 오른쪽, 오른쪽 절반은 왼쪽)에 두어 상자와 수염을 덮지 않습니다.
        const left = k >= N / 2;
        return { x: r.left + it.cx + (left ? -bw / 2 : bw / 2), y: r.top + y0 - it.H.med, label: it.name, value: tb.node, text: tb.text, side: left ? 'left' : 'right' };
      },
      () => { svg.classList.remove('is-hover'); items.forEach((x) => x.g.classList.remove('is-on')); },
      false, true);

    if (live) t = BIG;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보일 때 움직입니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && (moving || popT < POPDUR)) { if (moving) settle(); popT = BIG; render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
