  // Bar Stack: 기간별 값을 세로 막대로 세우고, 모든 기간에 같은 목표(goal)를 가로선 하나로 긋습니다. 계열(series)이 하나이면 막대 하나,
  // 여럿(1~3)이면 계열마다 조각으로 쌓습니다. 막대 위에는 합계를 적고, 목표에 닿은(합계 >= goal) 막대의 합계만 좋은 쪽의 글자색(--vzb-good-ink)입니다.
  // 아래 줄에는 목표에 닿은 기간 수를 카드가 계산해 적고, 막대를 짚으면 조각의 값과 목표까지의 차이(남은 양 · 넘은 양)를 툴팁이 적습니다.
  // 움직임: 목표선이 먼저 왼쪽에서 그어지고, 막대가 왼쪽부터 하나씩 차오릅니다(조각은 아래부터 차례로 채워집니다). 다 차면 목표에 닿은 막대의 합계가
  // 차례로 Pop으로 튀어 나오고 멈춥니다. 막대가 차기 전에는 막대 자리를 미리 그리지 않습니다.
  // 카드가 화면에 보이면 한 번 움직이고, 다시 보기 단추로 되풀이합니다. 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 끝에서 잠시 쉬고 되풀이합니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 막대와 조각이 그 자리와 높이에서 새 값으로 옮겨 갑니다(Move: 넘치지 않음).
  // 같은 이름의 기간이 같은 막대이고, 같은 이름의 계열이 같은 조각입니다. 새로 생긴 기간은 바닥에서 자라고, 빠진 기간은 흐려지며 사라집니다.
  // 눈금(가장 큰 값)이 함께 바뀌어도 높이와 목표선은 화면의 자리(px)로 있던 곳에서 새 곳으로 곧장 한 번에 갑니다.
  // 옮겨 가는 동안 합계와 아래 줄의 숫자는 화면의 막대를 그대로 세어 함께 바뀌고, 이번에 새로 목표에 닿은 막대의 합계만 다 옮겨 간 뒤 한 번 Pop으로 튑니다.
  mount('bar-stack', (card, d, f) => {
    // 걸러서 남은 기간이 없을 때(labels가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if (Array.isArray(d.labels) && !d.labels.length) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-bs-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, items: [] }));   // 빈 화면에서 다시 채워지면 막대가 바닥에서 자랍니다
      return;
    }
    // 계열이 하나이면 values, 여럿이면 series([{ name, values }])입니다. 모든 values는 labels와 같은 길이이고, 값이 null인 칸은 0으로 쌓습니다.
    // 계열의 모든 값이 null인 기간은 자리를 남기고 막대를 그리지 않습니다(기간을 빼면 시간 축이 어긋나기 때문입니다).
    const labels = Array.isArray(d.labels) ? d.labels.map(String) : [];
    const multi = Array.isArray(d.series);
    const series = multi ? d.series.map((s) => ({ name: String((s && s.name) != null ? s.name : ''), values: s && Array.isArray(s.values) ? s.values : null })) : [{ name: d.title || '', values: Array.isArray(d.values) ? d.values : null }];
    if (multi && (series.length < 1 || series.length > 3)) throw new Error(tx(d, 'series에 계열을 1~3개 적으세요.'));
    if (!labels.length || series.some((s) => !s.values || s.values.length !== labels.length)) throw new Error(tx(d, multi ? 'labels와 series를 확인하세요.' : 'labels와 values를 확인하세요.'));
    if (!fin(d.goal) || +d.goal <= 0) throw new Error(tx(d, 'goal에 목표를 0보다 큰 숫자로 적으세요.'));
    const stacked = series.length > 1;
    const seenName = {};
    const items = labels.map((name, k) => {
      const vals = series.map((s) => (fin(s.values[k]) ? Math.max(0, +s.values[k]) : null));
      const got = vals.filter((v) => v != null);
      return { k, name, key: `${name}\n${(seenName[name] = (seenName[name] || 0) + 1)}`, vals, v: got.length ? got.reduce((a, b) => a + b, 0) : null };
    });
    const got = items.filter((it) => it.v != null);
    if (!got.length) throw new Error(tx(d, multi ? 'labels와 series를 확인하세요.' : 'labels와 values를 확인하세요.'));
    const goal = +d.goal, N = items.length;
    const goalShow = show(f, goal).replace(/(\d)\.0(?=\D*$)/, '$1');   // 목표는 대개 딱 떨어지는 값이라 '$40.0K'를 '$40K'로 적습니다
    items.forEach((it) => { it.met = it.v != null && it.v >= goal - 1e-9; });
    const label = d.goalLabel || tx(d, '목표');
    const inText = f.lang === 'en' ? label.toLowerCase() : label;   // 문장 안의 영어 이름은 소문자로
    const metList = items.filter((it) => it.met);
    metList.forEach((it, i) => { it.mi = i; });
    const top = Math.max(goal, ...got.map((it) => it.v)) * 1.12 || 1;
    // 아래 줄: 목표에 닿은 기간 수. 옮겨 가는 동안에는 화면의 막대를 세어 적습니다.
    const sumOf = (n) => (!n ? tx(d, '아직 %s 달성 없음', inText) : n === got.length ? tx(d, '모두 %s 달성', inText) : tx(d, '%1개 중 %2개 %3 달성', got.length, n, inText));

    head(card, d, f, null);
    if (stacked) card.append(legendEl(series.map((s, j) => ({ name: s.name, tone: `f${j + 1}`, box: true }))));
    const foot = el('div', 'vzb-foot vzb-fill vzb-bs');
    const plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 항목 %2개 가운데 %3개가 %4 달성입니다. 좌우 화살표로 항목을 옮깁니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', got.length, metList.length, inText));
    const svg = svgEl('svg', { class: 'vzb-bs-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    const ctl = el('div', 'vzb-bs-ctl'), btn = el('button', 'vzb-bs-btn'), sumEl = el('p', 'vzb-bs-sum');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-bs-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    let sumNow = null;
    const setSum = (n) => {
      const text = sumOf(n);
      if (text === sumNow) return;
      sumNow = text;
      sumEl.replaceChildren(...(n ? [el('i', 'vzb-bs-key')] : []), text);
    };
    setSum(metList.length);
    ctl.append(sumEl);
    foot.append(plot, ctl);
    card.querySelector('.vzb-hd').append(btn);   // 다시 보기 단추는 머리의 오른쪽 위
    card.append(foot);
    // 화면 낭독기용 표: 기간 · (계열별 값) · 합계 · 목표 · 차이
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), ...(stacked ? series.map((s) => s.name) : []), tx(d, stacked ? '합계' : '값'), label, tx(d, '차이')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    items.forEach((it) => {
      const tr = el('tr');
      tr.append(el('th', null, it.name), ...(stacked ? it.vals.map((v) => el('td', null, v == null ? tx(d, '데이터 없음') : show(f, v))) : []),
        el('td', null, it.v == null ? tx(d, '데이터 없음') : show(f, it.v)), el('td', null, goalShow), el('td', null, it.v == null ? '' : signed(f, it.v - goal)));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 그림: 바닥선 · 막대(조각) · 기간 이름 · 목표선과 그 이름 · 합계. 목표선은 막대 위에 그어 막대 안에서도 보이게 하고, 합계는 선 위에 얹어 선에 걸려도 읽히게 합니다.
    // 목표선의 이름과 값은 선의 오른쪽 끝, 막대 칸 밖에 늘 같은 자리로 붙입니다(이름은 선 위, 값은 선 아래). 막대 사이에서 빈자리를 찾아 옮겨 다니지 않게
    // 하기 위해서입니다. 그만큼 오른쪽에 자리(gut)를 비우고 막대는 그 왼쪽에 둡니다.
    const base = svgEl('line', { class: 'vzb-bs-base' }), goneG = svgEl('g', {}), barsG = svgEl('g', {}), goalG = svgEl('g', {}), exG = svgEl('g', {});
    const goalHalo = svgEl('line', { class: 'vzb-bs-halo' }), goalLine = svgEl('line', { class: 'vzb-bs-line' });
    const goalName = svgText(0, 0, label, 'vzb-bs-goal', 'start'), goalVal = svgText(0, 0, goalShow, 'vzb-bs-goalv', 'start');
    goalG.append(goalHalo, goalLine, goalName, goalVal);
    const segClass = (j) => `vzb-bs-seg ${stacked ? `vzb-f${Math.min(j, 2) + 1}` : 'is-single'}`;
    items.forEach((it) => {
      it.g = svgEl('g', { class: 'vzb-bs-col' });
      it.segs = series.map((s, j) => svgEl('path', { class: segClass(j) }));
      it.nm = svgText(0, 0, it.name, 'vzb-bs-name', 'middle');
      it.eg = svgEl('g', { class: 'vzb-bs-exg' });
      it.ex = svgText(0, 0, it.v == null ? '' : show(f, it.v), 'vzb-bs-ex', 'middle');
      it.eg.append(it.ex);
      it.g.append(...it.segs, it.nm);
      barsG.append(it.g);
      exG.append(it.eg);
    });
    svg.append(base, goneG, barsG, goalG, exG);
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    // 세로 막대: round가 참이면 위쪽 끝만 둥글게(맨 위 조각). 모서리는 --vzb-radius-mark(비우면 4px)이고 layout에서 읽습니다.
    let RBAR = 4;
    const col = (x, yTop, w, yBottom, round) => {
      const h = yBottom - yTop;
      if (h < 0.5) return '';
      const r = round ? Math.min(RBAR, w / 2, h) : 0;
      return `M${fx(x)},${fx(yBottom)}V${fx(yTop + r)}A${r},${r} 0 0 1 ${fx(x + r)},${fx(yTop)}H${fx(x + w - r)}A${r},${r} 0 0 1 ${fx(x + w)},${fx(yTop + r)}V${fx(yBottom)}Z`;
    };
    // 시간표(밀리초): 목표선만 그어지는 처음 · 막대 사이 간격 · 한 막대가 차는 시간 · 다 찬 뒤 쉬는 시간 · 합계가 튀어 나오는 간격
    // 처음의 뜸(Lead) · 차례의 전체 시간(Seq) · 되풀이 전의 쉼(Rest)과, 막대가 값으로 가는 움직임(Move: 넘치지 않음) · 합계가 튀는 움직임(Pop)은 움직임 값에서 읽습니다.
    const M = motion(card), MOVE = M.curve('move'), POPC = M.curve('pop');
    const T0 = M.ms('lead'), STAG = Math.max(60, Math.min(140, M.ms('seq') / N)), DUR = MOVE.dur, WAIT = 260, POPD = POPC.dur, GAP = 2, NAMEH = 22;
    let W = 0, H = 0, PW = 0, y0 = 0, s = 1, bw = 0, slot = 1, yg = 0, t = 0, FULL = 0, TOTAL = 0;
    // 옮겨 가기(데이터가 바뀌어 다시 그릴 때): 조각의 높이(sh, px)와 목표선의 높이(sly, px), 막대의 자리(sx)와 굵기(sw)를 스프링(Move)으로 새 자리에 보냅니다.
    // 높이는 화면의 자리(px)로 옮기므로, 눈금이 함께 바뀌어도 막대와 목표선은 있던 자리와 새 자리 사이를 한 방향으로만 움직입니다.
    // 옮겨 가는 동안의 값은 그림에서 읽습니다: 목표선의 높이가 목표의 값(slv)이므로, 막대의 높이를 그 비율로 값으로 바꿉니다.
    // 막대의 자리는 막대 칸 폭(PW)에 대한 비율이라 카드 폭이 달라져도 이어집니다.
    const [MK, MC] = M.pair('move'), FADE = M.ms('fade') || 1, fresh = new Set();
    let from = before(card), moving = false, flash = POPD, sly = null, slv = null, sw = null, gone = [];
    // 재생 중(t)의 조각 높이: 막대가 합계의 높이까지 차오르며, 조각은 아래부터 차례로 채워집니다.
    const hsAt = (it) => {
      const hh = it.v * clamp(MOVE.at(t - it.start)) * s, out = [];
      let lo = 0;
      it.vals.forEach((v) => { const w = (v || 0) * s; out.push(Math.max(0, Math.min(w, hh - lo))); lo += w; });
      return out;
    };
    // 합계 글자의 투명도와 크기: 재생 중에는 막대가 다 차면 나타나고, 목표에 닿은 막대는 다 찬 뒤 차례로 Pop으로 나타납니다.
    const labA = (it) => {
      if (!it.exOn || it.v == null) return 0;
      if (moving) return it.exA;
      if (fresh.has(it)) return clamp(flash / FADE);
      if (it.met) return clamp((t - it.ps) / FADE);
      return clamp((t - it.start - DUR) / FADE);
    };
    const labS = (it) => (moving ? 1 : fresh.has(it) ? 0.6 + 0.4 * POPC.at(flash) : it.met ? 0.6 + 0.4 * POPC.at(t - it.ps) : 1);
    function layout(w, h) {
      W = w; H = h;
      RBAR = len(card, 'radius-mark', 4);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      y0 = h - NAMEH;
      s = Math.max(1, y0 - 4) / top;
      // 오른쪽 자리: 목표선 이름(12px)과 값(14px 굵게) 가운데 넓은 쪽에 선과의 틈 6px. 막대는 그 왼쪽(PW)에 둡니다.
      const gut = Math.ceil(Math.max(textW(label, 500, fam, 12), textW(goalShow, 700, fam, 14))) + 8;
      PW = Math.max(w * 0.6, w - gut);
      slot = PW / N;
      bw = Math.max(4, Math.min(30, slot * 0.62));
      yg = y0 - goal * s;
      base.setAttribute('x1', 0);
      base.setAttribute('x2', fx(PW));
      base.setAttribute('y1', y0 + 0.5);
      base.setAttribute('y2', y0 + 0.5);
      [goalHalo, goalLine].forEach((ln) => ln.setAttribute('x1', 0));
      // 기간 이름: 다 들어가면 모두, 모자라면 몇 칸마다 하나씩(마지막 칸은 늘 적습니다)
      const nameW = Math.max(...items.map((it) => textW(it.name, 400, fam, 12))) + 6;
      const every = Math.max(1, Math.ceil(nameW / slot));
      // 합계: 14px로 적고, 어느 막대의 칸에도 들어가지 않으면 12px로 내립니다. 12px로도 칸에 안 들어가는 막대만 적지 않습니다
      // (그 막대는 툴팁이 합계를 적습니다). 글자는 제 칸 안에서 막대 가운데에 둡니다.
      const fits = (it, size) => it.v != null && textW(it.ex.textContent, 700, fam, size) + 4 <= slot;
      const exSize = items.every((it) => it.v == null || fits(it, 14)) ? 14 : 12;
      items.forEach((it) => {
        it.cx = slot * (it.k + 0.5);
        it.x = it.cx - bw / 2;
        it.yv = y0 - (it.v || 0) * s;
        it.nm.setAttribute('y', fx(y0 + 15));
        it.nm.setAttribute('opacity', (N - 1 - it.k) % every === 0 ? 1 : 0);
        it.exOn = fits(it, exSize);
        it.ex.style.fontSize = exSize === 12 ? '12px' : '';
        it.start = T0 + it.k * STAG;
      });
      goalName.setAttribute('x', fx(PW + 8));
      goalVal.setAttribute('x', fx(PW + 8));
      FULL = T0 + (N - 1) * STAG + DUR;
      metList.forEach((it) => { it.ps = FULL + WAIT + it.mi * STAG; });
      TOTAL = FULL + (metList.length ? WAIT + (metList.length - 1) * STAG + POPD : 240);
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 앞 장면에서 시작합니다. 같은 이름의 막대와 조각은 그 자리와 높이에서, 새 막대는 제자리의 바닥에서 출발하고, 빠진 막대는 그 자리에 남겨 흐려지게 합니다.
    function begin(prev) {
      if (!prev || !prev.inView || !Array.isArray(prev.items)) return;
      const old = new Map(prev.items.map((p) => [p.key, p]));
      items.forEach((it) => {
        const p = it.v == null ? null : old.get(it.key);
        if (p) old.delete(it.key);
        it.sh = series.map((sr, j) => {
          const q = p && ((p.segs || []).find((z) => z.n === sr.name) || (!stacked && p.segs && p.segs.length === 1 ? p.segs[0] : null));
          return { x: q ? q.h : 0, v: q ? q.v : 0 };
        });
        it.sx = { x: p ? p.x : it.cx / PW, v: p ? p.xv : 0 };
        it.exA = p ? p.exA : 0;
        if (it.met && (!p || !p.met || p.fresh)) fresh.add(it);
      });
      const had = prev.lpx > 0;
      sly = { x: had ? prev.lpx : goal * s, v: had ? prev.lpxV || 0 : 0 };
      slv = { x: had ? prev.lim : goal, v: had ? prev.limV || 0 : 0 };
      sw = { x: prev.bw > 0 ? prev.bw : bw, v: 0 };
      gone = [...old.values()].map((p) => {
        const hs = (p.segs || []).map((z) => z.h);
        const g = { hs, x: p.x, a: p.a == null ? 1 : p.a, met: !!p.met, g: svgEl('g', { class: 'vzb-bs-col' }), segs: hs.map((z, j) => svgEl('path', { class: segClass(j) })), nm: svgText(0, 0, p.name, 'vzb-bs-name', 'middle') };
        g.nm.setAttribute('opacity', p.nameOn ? 1 : 0);
        g.g.append(...g.segs, g.nm);
        goneG.append(g.g);
        return g;
      });
      moving = true;
      flash = POPD;
      t = 1e9;
    }
    function settle() {
      moving = false;
      gone.forEach((g) => g.g.remove());
      gone = [];
      flash = fresh.size ? 0 : POPD;
    }
    // 스프링을 dt만큼 옮기고, 모두 제자리에 닿았으면 끝냅니다.
    function step(dt) {
      let busy = false;
      const go = (sp, to, span) => {
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      const hh = Math.max(1, y0);
      go(sly, goal * s, hh);
      go(slv, goal, top);
      go(sw, bw, 30);
      items.forEach((it) => {
        if (it.v == null) return;
        it.sh.forEach((sp, j) => go(sp, (it.vals[j] || 0) * s, hh));
        go(it.sx, it.cx / PW, 1);
      });
      gone.forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); if (g.a > 0) busy = true; });
      const fadeBy = dt / FADE;
      items.forEach((it) => {
        const to = it.exOn && it.v != null && !fresh.has(it) ? 1 : 0;
        if (it.exA !== to) { it.exA = to > it.exA ? Math.min(1, it.exA + fadeBy) : Math.max(0, it.exA - fadeBy); busy = true; }
      });
      if (!busy) settle();
    }
    function render() {
      if (!W) return;
      const mv = moving;
      const ygC = mv ? y0 - sly.x : yg, bwC = mv ? sw.x : bw;
      const unit = mv && sly.x > 0.5 ? slv.x / sly.x : 0;   // 옮겨 가는 동안 1px이 나타내는 값(목표선의 높이가 목표의 값)
      // 목표선: 처음에는 왼쪽에서 오른쪽으로 그어지고(Move), 이름과 값은 선이 다 그어진 뒤 나타납니다.
      const lp = mv ? 1 : clamp(MOVE.at(t)), la = mv ? 1 : clamp((t - DUR) / FADE);
      [goalHalo, goalLine].forEach((ln) => {
        ln.setAttribute('x2', fx((PW + 2) * lp));
        ln.setAttribute('y1', fx(ygC));
        ln.setAttribute('y2', fx(ygC));
      });
      goalName.setAttribute('y', fx(ygC - 4));
      goalVal.setAttribute('y', fx(ygC + 15));
      goalName.setAttribute('opacity', fx(la));
      goalVal.setAttribute('opacity', fx(la));
      let cnt = 0;
      // 막대 하나: 조각을 아래부터 쌓고(hs: 조각마다의 높이 px), 맨 위 조각만 위 끝을 둥글게 합니다. 조각 사이는 카드 바탕색 GAP px로 끊습니다. 막대 끝의 자리를 돌려줍니다.
      const bar = (o, cx, hs) => {
        const x = cx - bwC / 2;
        let yb = y0, last = -1;
        hs.forEach((hv, j) => { if (hv > 0.5) last = j; });
        o.segs.forEach((p, j) => {
          const hv = hs[j] || 0;
          if (hv <= 0.5) { p.setAttribute('d', ''); return; }
          p.setAttribute('d', col(x, yb - hv, bwC, yb < y0 - 0.5 ? yb - GAP : yb, j === last));
          yb -= hv;
        });
        return yb;
      };
      gone.forEach((g) => {
        bar(g, g.x * PW, g.hs);
        if (!stacked) g.segs[0].classList.toggle('is-met', g.met);
        g.nm.setAttribute('x', fx(g.x * PW));
        g.nm.setAttribute('y', fx(y0 + 15));
        g.g.setAttribute('opacity', fx(g.a));
      });
      items.forEach((it) => {
        const cx = mv ? it.sx.x * PW : it.cx;
        it.nm.setAttribute('x', fx(cx));
        if (it.v == null) { it.segs.forEach((p) => p.setAttribute('d', '')); it.ex.setAttribute('opacity', 0); return; }
        const hs = mv ? it.sh.map((sp) => Math.max(0, sp.x)) : hsAt(it);
        const yv = bar(it, cx, hs);
        const tot = hs.reduce((a, b) => a + b, 0), metNow = mv ? tot >= sly.x - 0.01 && sly.x > 0 : it.met;
        if (mv && metNow) cnt++;
        if (!stacked) it.segs[0].classList.toggle('is-met', metNow);
        const text = mv ? show(f, tot * unit) : it.v == null ? '' : show(f, it.v);
        if (it.exT !== text) { it.exT = text; it.ex.textContent = text; }
        // 합계는 막대 끝 위에 적습니다. 목표에 못 닿은 막대의 끝이 목표선 바로 밑이라 글자가 선에 걸리면, 선 위로 올려 적습니다.
        // 그대로 두면 목표선이 합계 숫자를 가로질러 지운 숫자처럼 보이기 때문입니다(글자 높이 14px에 위아래 3px).
        const a = labA(it), sc = labS(it), ex = cx, ey0 = yv - 5, ey = ey0 - 14 < ygC + 3 && ey0 + 3 > ygC - 3 ? ygC - 5 : ey0;
        it.ex.setAttribute('x', fx(ex));
        it.ex.setAttribute('y', fx(ey));
        it.ex.setAttribute('transform', sc === 1 ? '' : `translate(${fx(ex)} ${fx(ey - 5)}) scale(${sc.toFixed(3)}) translate(${fx(-ex)} ${fx(-(ey - 5))})`);
        it.ex.setAttribute('opacity', fx(a));
        it.eg.classList.toggle('is-met', metNow);
        it.g.classList.toggle('is-met', metNow);
      });
      if (mv) setSum(cnt); else setSum(metList.length);
      sumEl.style.opacity = mv ? 1 : fx(clamp((t - (metList.length ? FULL + WAIT : FULL)) / FADE));
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 아직 그리기 전이면 받은 장면을 그대로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const mv = moving;
      return {
        inView, lpx: mv ? sly.x : goal * s, lpxV: mv ? sly.v : 0, lim: mv ? slv.x : goal, limV: mv ? slv.v : 0, bw: mv ? sw.x : bw,
        items: items.filter((it) => it.v != null).map((it) => {
          const hs = mv ? it.sh.map((sp) => Math.max(0, sp.x)) : hsAt(it);
          return {
            key: it.key, name: it.name, nameOn: it.nm.getAttribute('opacity') === '1',
            segs: series.map((sr, j) => ({ n: sr.name, h: hs[j], v: mv ? it.sh[j].v : 0 })),
            x: mv ? it.sx.x : it.cx / PW, xv: mv ? it.sx.v : 0,
            exA: labA(it), met: it.met, fresh: fresh.has(it) && (mv || flash < POPD),
          };
        }).concat(gone.map((g) => ({ key: `\n${g.x}`, name: g.nm.textContent, nameOn: g.nm.getAttribute('opacity') === '1', segs: g.hs.map((h) => ({ n: '', h, v: 0 })), x: g.x, xv: 0, exA: 0, met: false, fresh: false, a: g.a }))),
      };
    });

    // 재생: 화면에 보이고(inView) 마우스 · 포커스로 잠시 멈추지 않았을 때(holds)만 움직입니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않습니다
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, rest = 0, last = 0, raf = 0;
    // 옮겨 가기와 그 뒤의 한 번 Pop은 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const on = () => card.isConnected && inView && (moving || flash < POPD || (playing && !holds.size));
    function tick(stamp) {
      raf = 0;
      if (!on()) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      if (moving) step(dt);
      else if (flash < POPD) { flash += dt; if (flash >= POPD) fresh.clear(); }
      else if (rest > 0) { rest -= dt; if (rest <= 0) t = 0; }
      else {
        t = Math.min(TOTAL, t + dt);
        if (t >= TOTAL) { if (loop) rest = M.ms('rest'); else playing = false; }
      }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function play() { if (moving) settle(); flash = POPD; fresh.clear(); t = 0; rest = 0; last = 0; playing = true; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); render(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); render(); } });   // 키보드로 들어왔을 때만 멈춥니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 툴팁: 막대를 짚으면 합계를 이루는 조각의 값(계열이 여럿일 때)과 목표까지의 차이를 보여 주고 그 막대만 진하게 남깁니다.
    // 합계의 글자는 숨기지 않고 그대로 두며(숫자가 사라지면 오류처럼 보이므로), 그 글자가 보이는 막대는 툴팁에 합계를 되풀이하지 않습니다.
    // 합계를 생략한 막대(칸이 좁을 때)와 계열이 하나인 막대는 값을 툴팁 맨 위에 적습니다.
    interact(plot, N,
      (cx) => Math.max(0, Math.min(N - 1, Math.floor((cx - plot.getBoundingClientRect().left) / slot))),
      (k) => {
        const it = items[k], r = plot.getBoundingClientRect();
        svg.classList.add('is-hover');
        items.forEach((x) => { x.g.classList.toggle('is-on', x === it); x.eg.classList.toggle('is-on', x === it); });
        const spec = { note: [`${label} ${goalShow}`] };
        if (it.v == null) spec.value = tx(d, '데이터 없음');
        else {
          if (!it.exOn) spec.value = show(f, it.v);
          if (stacked) spec.rows = series.map((sr, j) => (it.vals[j] == null ? null : { tone: `f${Math.min(j, 2) + 1}`, box: true, value: show(f, it.vals[j]), name: sr.name })).filter(Boolean).reverse();   // 위에 쌓인 조각이 먼저
          const gap = show(f, Math.abs(it.v - goal)), share = num((it.v / goal) * 100, 0);
          // 목표에 닿은 줄은 합계와 같은 좋은 쪽의 색으로 적습니다.
          spec.note.push(it.v > goal ? { text: tx(d, '%1 초과 · %2의 %3%', gap, inText, share), tone: 'good' } : it.v < goal ? tx(d, '%1 남음 · %2의 %3%', gap, inText, share) : { text: tx(d, '%1의 %2', inText, `${share}%`), tone: 'good' });
        }
        const tb = tipBody(spec, it.name);
        return { x: r.left + it.cx, y: r.top + Math.min(it.yv, yg) - 6, label: it.name, value: tb.node, text: tb.text };
      },
      () => { svg.classList.remove('is-hover'); items.forEach((x) => { x.g.classList.remove('is-on'); x.eg.classList.remove('is-on'); }); },
      false, true);

    if (live) t = 1e9;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보일 때 움직입니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && (moving || flash < POPD)) { if (moving) settle(); flash = POPD; fresh.clear(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
