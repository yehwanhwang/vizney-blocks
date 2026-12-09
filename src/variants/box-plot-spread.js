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
        st = { n: a.length, lo: inn.length ? inn[0] : q1, q1, med: quant(a, 0.5), q3, hi: inn.length ? inn[inn.length - 1] : q3, out: a.filter((v) => v < q1 - 1.5 * iq || v > q3 + 1.5 * iq), vals: a };
      } else {
        const need = [o.min, o.q1, o.median, o.q3, o.max];
        if (!need.every(fin)) throw new Error(tx(d, 'groups의 values에 숫자를 두 개 이상 적거나 min · q1 · median · q3 · max를 적으세요.'));
        const [lo, q1, med, q3, hi] = need.map(Number);
        if (!(lo <= q1 && q1 <= med && med <= q3 && q3 <= hi)) throw new Error(tx(d, 'min ≤ q1 ≤ median ≤ q3 ≤ max 순서로 적으세요.'));
        st = { n: fin(o.n) ? +o.n : null, lo, q1, med, q3, hi, out: (Array.isArray(o.outliers) ? o.outliers : []).filter(fin).map(Number).sort((x, y) => x - y), vals: null };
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

    // 눈금 값: 원 단위 값의 눈금이 모두 만 원으로 나누어떨어지면 '5만'처럼 줄여 적습니다('200,000원'은 눈금 자리를 많이 차지합니다). 그 밖에는 값의 표기 그대로입니다.
    const man = !d.format && d.unit === '원' && tstep >= 1e4 && ticks.every((v) => v % 1e4 === 0);
    const tickOf = (v) => (man ? (v ? `${num(v / 1e4, 0)}만` : '0') : show(f, v));

    head(card, d, f, null);
    const foot = el('div', 'vzb-foot vzb-fill vzb-bp');
    const plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 그룹 %2개의 분포입니다. 사분위 범위가 가장 넓은 그룹은 %3입니다. 좌우 화살표로 그룹을 옮깁니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', N, widest.name));
    const svg = svgEl('svg', { class: 'vzb-bp-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    const ctl = el('div', 'vzb-bp-ctl'), sumEl = el('p', 'vzb-bp-sum');
    let sumNow = null;
    const setSum = (text) => { if (text !== sumNow) { sumNow = text; sumEl.replaceChildren(el('i', 'vzb-bp-key'), text); } };
    ctl.append(sumEl);
    foot.append(plot, ctl);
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

    // 그림: 눈금선과 눈금 값(왼쪽) · 그룹마다 수염 → 상자 → 중앙값 선(카드 바탕색 테두리로 상자 위에서도 또렷이) → 이상치 점 · 펼친 점(원래 값) · 그룹 이름
    const gridG = svgEl('g', {}), goneG = svgEl('g', {}), barsG = svgEl('g', {});
    const tk = ticks.map((v) => ({ v, line: svgEl('line', { class: v === 0 ? 'vzb-bp-base' : 'vzb-bp-grid' }), tx: svgText(0, 0, tickOf(v), 'vzb-bp-tick', 'end') }));
    tk.forEach((t) => gridG.append(t.line, t.tx));
    const mk = (name) => {
      const o = { g: svgEl('g', { class: 'vzb-bp-grp' }), wh: svgEl('path', { class: 'vzb-bp-wh' }), box: svgEl('rect', { class: 'vzb-bp-box' }), mh: svgEl('line', { class: 'vzb-bp-mh' }), ml: svgEl('line', { class: 'vzb-bp-ml' }), dots: svgEl('g', { class: 'vzb-bp-outs' }), sw: svgEl('g', { class: 'vzb-bp-sw' }), nm: svgText(0, 0, name, 'vzb-bp-name', 'middle') };
      o.g.append(o.wh, o.box, o.mh, o.ml, o.dots, o.sw, o.nm);
      return o;
    };
    items.forEach((it) => { Object.assign(it, mk(it.name)); barsG.append(it.g); });
    svg.append(gridG, goneG, barsG);
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    const KS = ['lo', 'q1', 'med', 'q3', 'hi'], TOP = 8, NAMEH = 22, RD = 3.5, RS = 3, GAP = 6;
    let RB = 4;
    // 펼치기: 짚은 그룹(at)의 상자가 칸의 왼쪽으로 비켜서고, 그 그룹의 원래 값(주문 하나하나)이 상자에서 오른쪽으로 흩어져 나와 점으로 섭니다.
    // 점의 높이는 처음부터 끝까지 그 값의 자리이고, 움직이는 것은 가로 자리뿐입니다(값이 아니므로 Settle). 그래서 펼치는 동안에도 점은 늘 바른 값에 있습니다.
    // ow는 상자가 비켜선 정도(0~1), sp는 점이 흩어진 정도(0~1)이고 둘 다 Settle로 갑니다.
    const M = motion(card), [SK, SC] = M.pair('settle'), [MK, MC] = M.pair('move'), FADE = M.ms('fade') || 1;
    let W = 0, H = 0, y0 = 0, s = 1, gutL = 0, bw = 20, cw = 1, ow = 1, span = 1, two = false;
    let from = before(card), moving = false, up = null, gone = [], oldDots = [];
    let at = -1, pin = pointed.k, ready = false;   // at: 펼친 그룹(-1이면 모두 접힘), pin: 마우스가 그래프를 벗어나면 돌아갈 그룹
    const shown = () => items[at >= 0 ? at : pin];
    items.forEach((it) => { it.ow = { x: 0, v: 0 }; it.sp = { x: 0, v: 0 }; it.hs = null; it.off = []; });
    const dotsOf = (o, cx, list, a) => {
      while (o.dots.childNodes.length < list.length) o.dots.append(svgEl('circle', { class: 'vzb-bp-dot' }));
      while (o.dots.childNodes.length > list.length) o.dots.lastChild.remove();
      list.forEach((hh, i) => {
        const c = o.dots.childNodes[i];
        c.setAttribute('cx', fx(cx)); c.setAttribute('cy', fx(y0 - hh)); c.setAttribute('r', RD);
        c.setAttribute('opacity', fx(a));
      });
    };
    const draw = (o, cx, E) => {
      const hw = bw / 2, ym = y0 - E.med, ww = bw * 0.3;
      for (const l of [o.mh, o.ml]) { l.setAttribute('x1', fx(cx - hw)); l.setAttribute('x2', fx(cx + hw)); l.setAttribute('y1', fx(ym)); l.setAttribute('y2', fx(ym)); }
      const bh = E.q3 - E.q1;
      o.box.setAttribute('x', fx(cx - hw)); o.box.setAttribute('y', fx(y0 - E.q3));
      o.box.setAttribute('width', fx(bw)); o.box.setAttribute('height', fx(Math.max(0, bh)));
      o.box.setAttribute('rx', fx(Math.min(RB, hw, Math.max(0, bh) / 2)));
      o.box.setAttribute('opacity', bh >= 0.5 ? 1 : 0);
      o.wh.setAttribute('d', `M${fx(cx)},${fx(y0 - E.q3)}V${fx(y0 - E.hi)}M${fx(cx - ww)},${fx(y0 - E.hi)}H${fx(cx + ww)}M${fx(cx)},${fx(y0 - E.q1)}V${fx(y0 - E.lo)}M${fx(cx - ww)},${fx(y0 - E.lo)}H${fx(cx + ww)}`);
      return { lo: E.lo, q1: E.q1, med: E.med, q3: E.q3, hi: E.hi };
    };
    // 칸의 자리: 칸은 왼쪽부터 같은 폭(cw)으로 놓입니다. o는 그룹마다 펼친 정도입니다.
    const slotsOf = (o) => {
      const ws = o.map((v) => cw + (ow - cw) * v), sum = ws.reduce((a, v) => a + v, 0) || 1, k = span / sum;
      let x = gutL;
      return ws.map((w, i) => { const l = x; x += w * k; return { l, w: w * k, o: o[i] }; });
    };
    // 상자의 가운데: 접힌 칸은 칸의 가운데이고, 펼치면 상자가 칸의 왼쪽으로 비켜서고 그 오른쪽을 점이 씁니다.
    const boxX = (sl) => sl.l + (sl.w / 2) * (1 - sl.o) + (bw / 2 + 4) * sl.o;
    const aim = () => items.map((it) => (it.k === at ? 1 : 0));
    // 한 줄로 쌓은 점(beeswarm): 낮은 값부터, 이미 놓인 점과 겹치지 않는 가장 왼쪽 자리에 둡니다. 폭이 모자라면 가로로만 줄여 겹치게 둡니다.
    function swarm(it) {
      if (!it.vals) { it.off = []; return; }
      const d2 = (RS * 2 + 1) ** 2, placed = [], room = Math.max(0, cw - bw - 8 - GAP - RS * 2 - 4);
      it.hs = it.vals.map((v) => (v - dmin) * s);
      it.hs.forEach((y) => {
        const near = placed.filter((p) => Math.abs(p.y - y) ** 2 < d2);
        const cand = [0, ...near.map((p) => p.x + Math.sqrt(d2 - (p.y - y) ** 2))].sort((a, b) => a - b);
        const x = cand.find((c) => near.every((p) => (p.x - c) ** 2 + (p.y - y) ** 2 >= d2 - 0.01));
        placed.push({ x, y });
      });
      const most = Math.max(...placed.map((p) => p.x), 0), k = most > room ? room / most : 1;
      it.off = placed.map((p) => p.x * k);
    }
    function layout(w, h) {
      W = w; H = h;
      RB = len(card, 'radius-mark', 4);
      svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      gutL = Math.ceil(Math.max(...tk.map((x) => textW(x.tx.textContent, 400, fam, 12)))) + 10;
      span = Math.max(1, w - gutL);
      // 칸은 모두 같은 폭입니다. 펼쳐도 칸의 폭은 그대로라 이웃 그룹이 밀려나지 않고, 마우스 아래의 그룹이 달아나지 않습니다.
      ow = cw = span / N;
      bw = Math.max(10, Math.min(48, cw * 0.3));
      // 접힌 칸에 이름이 다 들어가지 않으면 이름을 두 줄로 엇갈려 적어, 이름마다 이웃 칸까지 두 칸의 폭을 씁니다(좁은 폭에서 이름이 잘리지 않게).
      two = N > 2 && items.some((it) => textW(it.name, 700, fam, 12) > cw - 4);
      y0 = h - NAMEH - (two ? 14 : 0);
      s = Math.max(1, y0 - TOP) / (dmax - dmin);
      tk.forEach((x) => {
        const y = y0 - (x.v - dmin) * s;
        x.line.setAttribute('x1', gutL); x.line.setAttribute('x2', w);
        x.line.setAttribute('y1', fx(y)); x.line.setAttribute('y2', fx(y));
        x.tx.setAttribute('x', gutL - 8); x.tx.setAttribute('y', fx(y + 4));
      });
      const fin2 = slotsOf(aim());
      items.forEach((it) => {
        it.H = { lo: (it.lo - dmin) * s, q1: (it.q1 - dmin) * s, med: (it.med - dmin) * s, q3: (it.q3 - dmin) * s, hi: (it.hi - dmin) * s };
        it.oh = it.out.map((v) => (v - dmin) * s);
        it.fx = (boxX(fin2[it.k]) - gutL) / span;
        swarm(it);
        while (it.sw.childNodes.length < it.off.length) it.sw.append(svgEl('circle', { class: 'vzb-bp-pt', r: RS }));
        it.nm.setAttribute('y', fx(y0 + 15 + (two && it.k % 2 ? 14 : 0)));
      });
      if (from) { begin(from); from = null; }
      render();
      kick();
    }
    // 앞 장면에서 시작합니다. 같은 이름의 그룹은 그 자리와 높이에서, 새 그룹은 0의 자리에서 출발하고, 빠진 그룹은 그 자리에 남겨 흐려지게 합니다.
    // 펼친 그룹과 머물던 그룹은 이름으로 이어 갑니다. 펼친 그룹의 점은 상자로 들어갔다가, 상자와 수염이 다 옮겨 간 뒤 새 값으로 다시 흩어져 나옵니다.
    function begin(prev) {
      if (!prev || !Array.isArray(prev.groups)) return;
      const byName = (nm) => items.findIndex((it) => it.name === nm);
      if (prev.pin != null && byName(prev.pin) >= 0) pin = byName(prev.pin);
      if (prev.at != null) at = byName(prev.at);
      ready = ready || !!prev.ready;
      const old = new Map(prev.groups.map((p) => [p.key, p]));
      items.forEach((it) => { const p = old.get(it.key); if (p) it.ow = { x: p.ow || 0, v: p.owv || 0 }; });
      if (!prev.inView) return;
      const base0 = Math.max(0, -dmin * s);
      up = { x: prev.upp > 0 ? prev.upp : 1 / s, v: prev.uv || 0 };
      items.forEach((it) => {
        const p = old.get(it.key);
        if (p) old.delete(it.key);
        it.hsp = {};
        KS.forEach((k) => { it.hsp[k] = { x: p ? p.h[k] : base0, v: p && p.hv ? p.hv[k] || 0 : 0 }; });
        it.sx = { x: p ? p.x : it.fx, v: p ? p.xv || 0 : 0 };
        // 이상치 점이 그대로면 그대로 두고, 달라졌으면 이전 점은 흐려지고 새 점은 다 옮겨 간 뒤 나타납니다.
        const same = p && p.out.length === it.oh.length && it.oh.every((v, i) => Math.abs(v - p.out[i]) < 0.5);
        it.fresh = !same && it.oh.length > 0;
        if (p && !same && p.out.length) {
          const g = Object.assign(mk(''), { x: p.x, out: p.out, a: 1 });
          g.g.replaceChildren(g.dots);
          goneG.append(g.g);
          oldDots.push(g);
        }
        it.sp = { x: 0, v: 0 };
      });
      gone = [...old.values()].map((p) => {
        const g = Object.assign(mk(p.name), { H: p.h, x: p.x, out: p.out, a: p.a == null ? 1 : p.a });
        goneG.append(g.g);
        return g;
      });
      moving = true;
    }
    function settle() {
      moving = false;
      gone.forEach((g) => g.g.remove());
      oldDots.forEach((g) => g.g.remove());
      gone = []; oldDots = [];
    }
    // 한 프레임: 칸의 폭과 점의 흩어짐은 Settle, 옮겨 가는 상자 · 수염의 높이와 자리는 Move로 갑니다. 아직 움직이는 것이 있으면 참을 돌려줍니다.
    function step(dt) {
      let busy = false;
      const go = (sp, to, span0, k, c) => {
        springTo(sp, to, k, c, dt);
        if (Math.abs(sp.x - to) > span0 * 0.0006 || Math.abs(sp.v) > span0 * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      const goal = aim();
      items.forEach((it) => {
        go(it.ow, goal[it.k], 1, SK, SC);
        // 점은 칸이 다 넓어진 쪽으로 갈 때만 흩어지고, 접힐 때는 칸과 함께 상자로 들어갑니다. 옮겨 가는 동안에는 상자에 들어가 있습니다.
        go(it.sp, goal[it.k] && !moving ? 1 : 0, 1, SK, SC);
      });
      if (moving) {
        let mv = false;
        const hh = Math.max(1, y0);
        const g2 = (sp, to, sp0) => { springTo(sp, to, MK, MC, dt); if (Math.abs(sp.x - to) > sp0 * 0.0006 || Math.abs(sp.v) > sp0 * 0.01) mv = true; else { sp.x = to; sp.v = 0; } };
        g2(up, 1 / s, 1 / s);
        const fin2 = slotsOf(goal);
        items.forEach((it) => { KS.forEach((k) => g2(it.hsp[k], it.H[k], hh)); g2(it.sx, (boxX(fin2[it.k]) - gutL) / span, 1); });
        [...gone, ...oldDots].forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); if (g.a > 0) mv = true; });
        if (!mv) settle();
        busy = true;
      }
      return busy;
    }
    function render() {
      if (!W) return;
      const mv = moving, sl = slotsOf(items.map((it) => it.ow.x)), cur = shown();
      [...gone, ...oldDots].forEach((g) => {
        const cx = gutL + g.x * span;
        if (g.H) draw(g, cx, g.H);
        dotsOf(g, cx, g.out, 1);
        g.g.setAttribute('opacity', fx(g.a));
        g.nm.setAttribute('x', fx(cx)); g.nm.setAttribute('y', fx(y0 + 15));
      });
      items.forEach((it) => {
        const sk = sl[it.k], cx = mv ? gutL + it.sx.x * span : boxX(sk);
        const E = mv ? { lo: it.hsp.lo.x, q1: it.hsp.q1.x, med: it.hsp.med.x, q3: it.hsp.q3.x, hi: it.hsp.hi.x } : it.H;
        it.cur = draw(it, cx, E);
        it.curX = (cx - gutL) / span;
        it.g.classList.toggle('is-focus', it === cur);
        // 이름은 칸의 가운데에 두고, 칸보다 길면 끝을 줄임표로 줄입니다(이름 전체는 툴팁과 표에 있습니다).
        let nm = it.name;
        while (nm.length > 1 && textW(nm, it === cur ? 700 : 400, fam, 12) > (two ? sk.w + cw : sk.w) - 4) nm = nm.slice(0, -1);
        const label = nm === it.name ? nm : `${nm.trimEnd()}…`;
        if (it.nm.textContent !== label) it.nm.textContent = label;
        it.nm.setAttribute('x', fx(sk.l + sk.w / 2));
        // 펼친 점: 높이는 늘 값의 자리이고, 가로로만 상자 가운데에서 제자리로 흩어집니다. 상자 안에 있는 동안은 보이지 않습니다.
        const p = it.sp.x, a = clamp(p * 3), x0 = cx + bw / 2 + GAP + RS;
        it.off.forEach((o, i) => {
          const c = it.sw.childNodes[i];
          c.setAttribute('cx', fx(cx + (x0 + o - cx) * p));
          c.setAttribute('cy', fx(y0 - it.hs[i]));
          c.setAttribute('opacity', fx(a));
        });
        // 이상치 점(수염 밖의 값)은 원래 값이 흩어져 나오는 동안 그 점들 속으로 물러납니다.
        const op = mv ? (it.fresh ? 0 : 1) : 1;
        dotsOf(it, cx, it.oh, op * (it.off.length ? 1 - a : 1));
      });
      if (mv && up) setSum(sumOf(cur.name, (cur.hsp.q3.x - cur.hsp.q1.x) * up.x, (cur.hsp.hi.x - cur.hsp.lo.x) * up.x));
      else setSum(sumOf(cur.name, cur.q3 - cur.q1, cur.hi - cur.lo));
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 아직 그리기 전이면 받은 장면을 그대로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const mv = moving;
      return {
        inView, ready, at: at >= 0 ? items[at].name : null, pin: items[pin].name, upp: mv ? up.x : 1 / s, uv: mv ? up.v : 0,
        groups: items.map((it) => ({
          key: it.key, name: it.name, x: it.curX, xv: mv ? it.sx.v : 0, h: it.cur, hv: mv ? Object.fromEntries(KS.map((k) => [k, it.hsp[k].v])) : null,
          out: mv && it.fresh ? [] : it.oh, ow: it.ow.x, owv: it.ow.v,
        })).concat(gone.map((g) => ({ key: `\n${g.x}`, name: g.nm.textContent, x: g.x, xv: 0, h: g.H, hv: null, out: g.out, a: g.a }))),
      };
    });

    // 움직임: 화면에 보이는 동안(inView)만 프레임을 돌립니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않습니다
    let inView = false, seen = false, last = 0, raf = 0, wait = 0, idle = 0;
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      let busy = false;
      if (wait > 0) { wait -= dt; busy = true; if (wait <= 0) { wait = 0; open(pin); } }
      if (step(dt)) busy = true;
      render();
      if (busy) raf = requestAnimationFrame(tick); else last = 0;
    }
    function kick() { if (!raf && W && inView) raf = requestAnimationFrame(tick); }
    // 그룹 펼치기: 한 번에 한 그룹만 펼칩니다. 앞 그룹은 점이 상자로 들어가며 접히고, 새 그룹은 상자가 비켜서며 점이 흩어집니다.
    function open(i) {
      ready = true;
      if (i === at) return;
      at = i;
      render();
      kick();
    }
    // 화면에 처음 보이면 상자를 그린 채 뜸(Lead)을 두고, 짚을 그룹(focus, 비우면 가장 흩어진 그룹)을 펼칩니다. 마지막 장면은 그 그룹이 펼쳐진 장면입니다.
    const start = () => { if (seen) return; seen = true; if (ready) open(pin); else wait = M.ms('lead') || 1; kick(); };
    const touch = () => { idle = performance.now() + 6000; if (wait > 0) { wait = 0; ready = true; } };
    // 짚기: 마우스를 올린 그룹을 잠시 펼치고, 그래프를 벗어나면 머물던 그룹(pin)으로 돌아갑니다. 누르거나 키보드로 옮긴 그룹이 머무는 그룹이 됩니다.
    const pickAt = (cx) => {
      const x = cx - plot.getBoundingClientRect().left;
      const sl = slotsOf(aim());
      return x < gutL || x > gutL + span ? -1 : Math.max(0, sl.findIndex((q) => x < q.l + q.w) < 0 ? N - 1 : sl.findIndex((q) => x < q.l + q.w));
    };
    const ui = interact(plot, N, (cx) => pickAt(cx),
      (k) => {
        const it = items[k], r = plot.getBoundingClientRect();
        touch();
        open(k);
        svg.classList.add('is-hover');
        const tail = [it.n == null ? '' : tx(d, '표본 %s개', it.n), it.out.length ? tx(d, it.out.length === 1 ? '이상치 %s개|1' : '이상치 %s개', it.out.length) : ''].filter(Boolean).join(' · ');
        const note = [tx(d, '사분위 범위 %s', show(f, it.q3 - it.q1)), tx(d, '범위 %1 – %2', show(f, it.lo), show(f, it.hi)), tail];
        const tb = tipBody({ flow: [{ value: show(f, it.q1), name: 'Q1' }, { value: show(f, it.med), name: tx(d, '중앙값') }, { value: show(f, it.q3), name: 'Q3' }], note }, it.name);
        // 툴팁은 펼친 칸(상자와 점)을 덮지 않는 자리에 둡니다.
        const q = slotsOf(aim())[k];
        const avoid = () => [{ left: r.left + q.l, right: r.left + q.l + q.w, top: r.top, bottom: r.bottom, weight: 4 }];
        return { x: r.left + q.l + (k >= N / 2 ? 0 : q.w), y: r.top + y0 - it.H.med, label: it.name, value: tb.node, text: tb.text, side: k >= N / 2 ? 'left' : 'right', avoid };
      },
      () => { svg.classList.remove('is-hover'); if (ready) open(pin); },
      false, true);
    plot.addEventListener('pointerdown', () => { const k = ui.at(); if (k >= 0) { pin = k; touch(); } });
    plot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); pin = pointed.k; ui.end(); open(pin); touch(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') requestAnimationFrame(() => { const k = ui.at(); if (k >= 0) pin = k; });
    });

    if (live) ready = true;
    if (from) inView = !!from.inView;
    if (live && !from) at = pin;
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && moving) { settle(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
    // 갤러리(data-vzb-loop): 화면에 보이는 동안, 손을 대기 전과 손을 뗀 지 6초 뒤부터 그룹을 왼쪽부터 차례로 펼쳐 보입니다.
    if (card.closest('[data-vzb-loop]')) {
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        if (!inView || !ready || performance.now() < idle || ui.at() >= 0 || plot.matches(':focus-visible')) return;
        pin = (Math.max(at, 0) + 1) % N;   // 갤러리의 둘러보기는 카드 요소에 적지 않습니다
        open(pin);
      }, M.ms('rest') || 2600);
    }
  });
