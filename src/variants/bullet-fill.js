  // Bullet Fill: 항목마다 실적을 가로 막대로, 목표를 막대 위의 짧은 세로 눈금 하나로 그어 목표 대비 달성률을 한눈에 보게 하는 불릿 차트입니다.
  // 막대 끝이 눈금에 닿았는지만 보면 되고, 달성률 · 차이 · 달성 여부는 카드가 계산합니다. 항목이 하나면 게이지처럼 큰 달성률 하나를 읽는 KPI가 됩니다.
  // 항목마다 단위가 달라도 됩니다(format · unit · decimals를 항목에 적으면 그 항목만 따릅니다). 줄어들수록 좋은 값은 better: "down"(눈금 안쪽이면 달성)입니다.
  // 눈금은 기본으로 목표의 80% 자리에 서도록 항목마다 막대 길이의 끝(max)을 잡아 눈금이 줄마다 나란히 서게 합니다(max를 적으면 그 값이 끝).
  // 줄마다 글자는 막대 위 한 줄입니다: 왼쪽에 이름, 오른쪽에 실적 / 목표. 달성률은 항목이 하나일 때만 큰 숫자로 적습니다(줄어들수록 좋은 값은 목표와의 차이).
  // 움직임: 눈금이 위에서 내려앉고(Settle), 막대가 0에서 실적까지 차오릅니다(Move: 넘치지 않음). 실적의 숫자는 막대와 함께 셉니다.
  // 막대가 눈금에 닿는 순간(줄어들수록 좋은 값은 다 찬 순간) 막대가 첫째 색으로 바뀌고 실적이 한 번 튑니다(Pop). 못 미친 막대는 회색으로 끝납니다.
  // 못 미친 자리는 주의 색으로 짚습니다. 늘어야 좋은 값은 막대 끝에서 눈금까지 모자란 구간이 테두리로 나타나고, 줄어야 좋은 값은 눈금을 넘어선 구간이 빨강으로 칠해집니다.
  // 모든 막대가 다 찬 뒤 그 구간이 세 번 깜빡여 어느 항목이 얼마나 모자란지로 눈을 이끕니다(Bar Overflow의 넘친 구간과 같은 박자).
  // 카드가 화면에 보이면 한 번 움직이고, 다시 보기 단추로 되풀이합니다. data-vzb-loop 안(갤러리)에서는 끝에서 잠시 쉬고 되풀이합니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 막대와 눈금이 새 값으로 옮겨 갑니다(Move: 넘치지 않음). 같은 이름의 항목이 같은 줄입니다.
  // 새 항목은 바닥에서 자라고, 빠진 항목은 흐려지며 사라집니다. 막대와 눈금은 막대 칸 폭에 대한 비율로 옮기므로 눈금(max)이 함께 바뀌어도 한 방향으로만 갑니다.
  // 옮겨 가는 동안의 숫자는 막대를 따라 바뀌고, 이번에 새로 목표를 이룬 항목만 다 옮겨 간 뒤 한 번 튑니다.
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
    const N = items.length, big = N === 1, label = d.goalLabel || tx(d, '목표');
    const rnd = (v, dp) => +v.toFixed(dp), clamp = (v) => Math.max(0, Math.min(1, v)), lerp = (a, b, q) => a + (b - a) * q;
    const amt = (it, v) => (it.fi.rel ? show(it.fi, v) : `${pp(it.fi, v)}%p`);
    const pct = (v) => `${num(v, 0)}%`;
    const shown = items.filter((it) => it.met).length;
    const sumOf = (n) => tx(d, '%1개 중 %2개 목표 달성', N, n);

    head(card, d, f, null);
    const foot = el('div', 'vzb-foot vzb-fill vzb-bf');
    if (big) foot.setAttribute('data-big', '');   // 항목이 하나면 달성률을 대표 수치(34px)로 적습니다
    const plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.style.minHeight = `${big ? 108 : N * 54}px`;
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
    card.querySelector('.vzb-hd').append(btn);   // 다시 보기 단추는 머리의 오른쪽 위
    card.append(foot);
    // 화면 낭독기용 표: 항목 · 실적 · 목표 · 달성률 · 차이
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), tx(d, '실적'), label, tx(d, '달성률'), tx(d, '차이')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    // 차이: 늘어야 좋은 값은 남은 양 · 앞선 양, 줄어야 좋은 값은 목표보다 낮거나 높은 양입니다(달성률 %는 줄어야 좋은 값에서 헷갈리므로 쓰지 않습니다).
    const gapOf = (it) => {
      const diff = Math.abs(it.actual - it.goal);
      if (it.down) return it.met ? tx(d, '목표보다 %s 낮음', amt(it, diff)) : tx(d, '목표보다 %s 높음', amt(it, diff));
      return it.met ? tx(d, '%s 앞섬', amt(it, diff)) : tx(d, '%s 남음', amt(it, diff));
    };
    items.forEach((it) => { const tr = el('tr'); tr.append(el('th', null, it.name), el('td', null, show(it.fi, it.actual)), el('td', null, show(it.fi, it.goal)), el('td', null, it.down ? '' : pct(it.att)), el('td', null, gapOf(it))); table.append(tr); });
    sr.append(table);
    card.append(sr);

    // 그림: 줄마다 이름 · 실적 / 목표(위 한 줄), 막대와 눈금(아래). 막대 칸은 줄 폭 전체이고 눈금은 막대 위에 그어 막대 끝과 견줍니다.
    // 눈금은 카드 바탕색 굵은 선 위에 글자색 선을 겹쳐 그려, 막대 위에서도 막대와 또렷이 갈립니다(맞닿은 면 사이의 2px 구분선과 같은 뜻).
    const rowsG = svgEl('g', {}), goneG = svgEl('g', {});
    svg.append(rowsG, goneG);
    const mkRow = (name) => {
      const o = { grp: svgEl('g', { class: 'vzb-bf-row' }) };
      o.nm = svgText(0, 0, name, 'vzb-bf-name', 'start');
      o.attE = svgText(0, 0, '', 'vzb-bf-att', big ? 'start' : 'end');
      o.track = svgEl('path', { class: 'vzb-bf-track' });
      o.fill = svgEl('path', { class: 'vzb-bf-fill' });
      o.gap = svgEl('path', { class: 'vzb-bf-gap' });   // 못 미친 구간: 모자란 구간은 테두리, 넘어선 구간은 면
      o.halo = svgEl('line', { class: 'vzb-bf-halo' });
      o.tick = svgEl('line', { class: 'vzb-bf-tick' });
      o.valE = svgText(0, 0, '', 'vzb-bf-val', 'end');   // 실적(굵게) / 목표(12px)
      o.actE = svgEl('tspan', { class: 'vzb-bf-act' });
      o.glE = svgEl('tspan', { class: 'vzb-bf-goal' });
      o.valE.append(o.actE, o.glE);
      o.grp.append(o.nm, o.track, o.fill, o.gap, o.halo, o.tick, o.valE);
      if (big) o.grp.append(o.attE);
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
    let RBAR = 4, W = 0, H = 0, slot = 1, nameB = 15, attB = 15, bt = 24, bh = 12, lineB = 50, off = 0, RR = 4;
    // 시간표(밀리초): 처음의 뜸(Lead) · 줄 사이 간격(Seq를 항목 수로 나눔) · 눈금이 내려앉는 시간(Settle) · 막대가 차는 시간(Move) · 튀는 시간(Pop)은 움직임 값에서 읽습니다.
    const M = motion(card), MOVE = M.curve('move'), POP = M.curve('pop'), SETTLE = M.curve('settle');
    const T0 = M.ms('lead'), STAG = Math.max(80, Math.min(240, M.ms('seq') / N)), LEAD = SETTLE.dur * 0.5, DUR = MOVE.dur, POPMS = POP.dur;
    // 못 미친 구간의 깜빡임: 모든 막대가 다 찬 뒤 잠깐(WAIT) 쉬고, 한 번에 BLINK 밀리초씩 세 번(1초에 세 번을 넘지 않음). 데이터가 바뀌어 새로 못 미친 항목은 한 번만 깜빡입니다.
    const WAIT = 260, BLINK = 440, TIMES = 3, FL = Math.max(POPMS, BLINK), wave = (x) => 1 - 0.84 * (0.5 - 0.5 * Math.cos(2 * Math.PI * x));
    let FULL = 0, TOTAL = 0, t = 0;
    // 옮겨 가기(데이터가 바뀌어 다시 그릴 때): 막대 끝(sf)과 눈금(sg)을 막대 칸 폭에 대한 비율로, 줄의 자리(sy)를 줄 번호로 스프링(Move)에 실어 새 자리에 보냅니다.
    // 옮겨 가는 동안의 숫자(실적 · 목표 · 달성률)는 막대(없으면 눈금)가 간 만큼의 비율로 앞 값에서 새 값으로 갑니다.
    const [MK, MC] = M.pair('move'), FADE = M.ms('fade') || 1, fresh = new Set();
    let from = before(card), moving = false, flash = FL, gone = [];
    function layout(w, h) {
      W = w; H = h;
      RBAR = len(card, 'radius-mark', 4);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      slot = h / N;
      nameB = 15;
      if (big) { attB = 56; bt = 72; bh = Math.max(16, Math.min(32, 16 + (slot - 102) / 4)); }
      else { attB = 15; bt = 25; bh = Math.max(14, Math.min(26, 14 + (slot - 52) / 3)); }
      lineB = bt + bh;
      off = Math.max(0, (slot - (lineB + 4)) / 2);
      RR = Math.min(RBAR, bh / 2);
      items.forEach((it) => {
        setRow(it.r, it.name, W, big ? 0 : valW(it) + 14);
        it.start = T0 + it.k * STAG;
        it.bstart = it.start + LEAD;
        // 막대가 눈금에 닿는 때: 줄어들수록 좋은 값은 다 찬 때입니다. 이때 달성률이 한 번 튑니다.
        let hit = DUR;
        if (!it.down && it.met && it.a > 0) { hit = 0; while (hit < DUR && MOVE.at(hit) * it.a < it.g) hit += 8; }
        it.cross = it.bstart + hit;
      });
      FULL = T0 + (N - 1) * STAG + LEAD + DUR;
      TOTAL = FULL + Math.max(POPMS + 160, items.some((it) => !it.met) ? WAIT + BLINK * TIMES + 120 : 0);
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 이름 옆 오른쪽 글자의 폭: 다 셌을 때의 실적 / 목표(셀 때 폭이 흔들려도 이름이 잘리는 자리는 그대로입니다)
    const valW = (it) => textW(show(it.fi, it.actual), 700, fam, 14) + textW(` / ${show(it.fi, it.goal)}`, 400, fam, 12);
    function setRow(o, name, w, vw) {
      o.nm.textContent = trunc(name, big ? w : w - vw);
      o.nm.setAttribute('y', nameB);
      o.attE.setAttribute('x', 0);
      o.attE.setAttribute('y', attB);
      o.track.setAttribute('d', rrect(0, bt, w, bh, RR));
      o.valE.setAttribute('x', w);
      o.valE.setAttribute('y', big ? attB : nameB);
    }
    // 앞 장면에서 시작합니다. 같은 이름의 항목은 그 자리와 길이에서, 새 항목은 바닥(0)에서 출발하고, 빠진 항목은 그 자리에 남겨 흐려지게 합니다.
    function begin(prev) {
      if (!prev || !prev.inView || !Array.isArray(prev.items)) return;
      const old = new Map(prev.items.map((p) => [p.key, p]));
      items.forEach((it) => {
        const p = old.get(it.key);
        if (p) old.delete(it.key);
        it.sf = { x: p ? p.f : 0, v: p ? p.fv : 0 };
        it.sg = { x: p ? p.g : it.g, v: p ? p.gv : 0 };
        it.sy = { x: p ? p.y : it.k, v: p ? p.yv : 0 };
        it.f0 = it.sf.x; it.g0 = it.sg.x;
        it.o = p ? { act: p.act, goal: p.goal, att: p.att } : { act: 0, goal: it.goal, att: 0 };
        it.al = p ? p.al : 0;
        if (!p || p.met !== it.met || p.fresh) fresh.add(it);   // 이번에 새로 목표를 이룬 항목은 한 번 튀고, 새로 못 미친 항목은 한 번 깜빡입니다
      });
      gone = [...old.values()].map((p) => {
        const o = { r: mkRow(p.name), p, a: p.al };
        setRow(o.r, p.name, W, 0);
        o.r.attE.textContent = p.attT; o.r.actE.textContent = p.actT; o.r.glE.textContent = p.glT;
        goneG.append(o.r.grp);
        return o;
      });
      moving = true;
      flash = FL;
      t = 1e9;
    }
    function settle() {
      moving = false;
      gone.forEach((g) => g.r.grp.remove());
      gone = [];
      items.forEach((it) => { it.al = 1; });
      flash = fresh.size ? 0 : FL;
    }
    function step(dt) {
      let busy = false;
      const go = (sp, to, span) => {
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      items.forEach((it) => {
        go(it.sf, it.a, 1); go(it.sg, it.g, 1); go(it.sy, it.k, N);
        if (it.al < 1) { it.al = Math.min(1, it.al + dt / FADE); busy = true; }
      });
      gone.forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); if (g.a > 0) busy = true; });
      if (!busy) settle();
    }
    // 항목 하나의 지금 모습: 막대 끝(f)과 눈금(g)의 비율, 줄의 자리(y), 숫자(act · goal · att), 눈금의 내려앉음(drop), 이룬 여부(met)
    const qOf = (it) => {
      const df = it.a - it.f0, dg = it.g - it.g0;
      return clamp(Math.abs(df) > 1e-4 ? (it.sf.x - it.f0) / df : Math.abs(dg) > 1e-4 ? (it.sg.x - it.g0) / dg : 1);
    };
    const nowOf = (it, mv) => {
      if (mv) {
        const q = qOf(it);
        return { f: it.sf.x, g: it.sg.x, y: it.sy.x, act: lerp(it.o.act, it.actual, q), goal: lerp(it.o.goal, it.goal, q), att: lerp(it.o.att, it.att, q), al: it.al, drop: 0, vis: 1, ga: 1, met: it.down ? q >= 0.999 && it.met : it.sf.x > 0 && it.sf.x >= it.sg.x - 1e-6 };
      }
      const p = clamp(MOVE.at(t - it.bstart));
      const f2 = it.a * p;
      return { f: f2, g: it.g, y: it.k, act: it.actual * p, goal: it.goal, att: it.att * p, al: 1, drop: 1 - clamp(SETTLE.at(t - it.start)), vis: clamp((t - it.start) / FADE), ga: it.down ? 1 : clamp((t - it.bstart - DUR) / FADE), met: it.down ? t - it.bstart >= DUR && it.met : f2 > 0 && f2 >= it.g - 1e-9 };
    };
    const tent = (p) => 1 - Math.abs(2 * clamp(p) - 1);
    // 한 줄 그리기. glow는 못 미친 구간의 깜빡임(1이면 또렷함)입니다.
    function drawRow(o, n, pop, glow) {
      const x = Math.max(1, Math.min(W - 1, n.g * W)), fw = n.f * W, ex = 2 * pop;
      o.fill.setAttribute('d', rrect(0, bt - ex, fw, bh + 2 * ex, RR));
      o.fill.classList.toggle('is-met', n.met);
      // 못 미친 구간: 늘어야 좋은 값은 막대 끝에서 눈금까지 테두리(모자란 만큼), 줄어야 좋은 값은 눈금을 넘어선 막대를 빨강으로 덮습니다(넘친 만큼).
      const short = !n.met && (n.down ? fw > x + 0.5 : fw < x - 0.5);
      o.gap.classList.toggle('is-over', !!n.down);
      if (short && n.ga > 0) {
        o.gap.setAttribute('d', n.down ? rrect(x, bt, fw - x, bh, Math.min(RR, (fw - x) / 2)) : rrect(fw + 0.75, bt + 0.75, x - fw - 1.5, bh - 1.5, Math.max(0, RR - 0.75)));
        o.gap.setAttribute('opacity', fx(n.ga * glow));
      } else o.gap.setAttribute('d', '');
      const dy = -10 * n.drop;
      [o.halo, o.tick].forEach((ln) => { ln.setAttribute('x1', fx(x)); ln.setAttribute('x2', fx(x)); ln.setAttribute('y1', fx(bt - 5 + dy)); ln.setAttribute('y2', fx(bt + bh + 5 + dy)); ln.setAttribute('opacity', fx(n.vis)); });
      o.grp.setAttribute('transform', `translate(0 ${fx(n.y * slot + off)})`);
      o.grp.setAttribute('opacity', fx(n.al));
      const tg = big ? o.attE : o.valE, ax = big ? 0 : W, ay = big ? attB : nameB, sc = 1 + 0.22 * pop;
      tg.setAttribute('transform', sc === 1 ? '' : `translate(${fx(ax)} ${fx(ay)}) scale(${sc.toFixed(3)}) translate(${fx(-ax)} ${fx(-ay)})`);
      o.attE.classList.toggle('is-met', n.met);
      o.valE.classList.toggle('is-short', n.ga >= 1 && short);
    }
    function render() {
      if (!W) return;
      const mv = moving;
      let cnt = 0;
      gone.forEach((g) => {
        const p = g.p;
        drawRow(g.r, { f: p.f, g: p.g, y: p.y, al: g.a, drop: 0, vis: 1, ga: 1, down: p.down, met: p.met }, 0, 1);
      });
      const flashT = tent(POP.at(flash)), b = (t - FULL - WAIT) / BLINK;
      const glow = mv || b <= 0 || b >= TIMES || holds.size ? 1 : wave(b), glowF = flash < BLINK ? wave(flash / BLINK) : 1;
      items.forEach((it) => {
        const n = nowOf(it, mv);
        const pop = mv ? 0 : fresh.has(it) && it.met && flash < POPMS ? flashT : it.met && t >= it.cross && !fresh.size ? tent(POP.at(t - it.cross)) : 0;
        n.down = it.down;
        if (n.met) cnt++;
        drawRow(it.r, n, pop, !mv && fresh.has(it) && !it.met ? glowF : glow);
        // 항목이 하나일 때의 큰 숫자: 늘어야 좋은 값은 달성률, 줄어야 좋은 값은 목표와의 차이입니다.
        const dv = Math.abs(rnd(n.act, it.dp) - rnd(n.goal, it.dp));
        const attT = !big ? '' : it.down ? (n.act <= n.goal ? tx(d, '목표보다 %s 낮음', amt(it, dv)) : tx(d, '목표보다 %s 높음', amt(it, dv))) : pct(n.att);
        const actT = show(it.fi, rnd(n.act, it.dp)), glT = ` / ${show(it.fi, rnd(n.goal, it.dp))}`;
        if (it.attT !== attT) { it.attT = attT; it.r.attE.textContent = attT; }
        if (it.actT !== actT) { it.actT = actT; it.r.actE.textContent = actT; }
        if (it.glT !== glT) { it.glT = glT; it.r.glE.textContent = glT; }
        it.now = n;
      });
      setSum(cnt);
      if (!svg.classList.contains('is-drawn')) requestAnimationFrame(() => svg.classList.add('is-drawn'));
      sumEl.style.opacity = mv ? 1 : fx(clamp((t - FULL + 120) / 240));
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 아직 그리기 전이면 받은 장면을 그대로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      return {
        inView,
        items: items.map((it) => {
          const n = it.now || nowOf(it, moving);
          return { key: it.key, name: it.name, down: it.down, f: n.f, fv: moving ? it.sf.v : 0, g: n.g, gv: moving ? it.sg.v : 0, y: n.y, yv: moving ? it.sy.v : 0, act: n.act, goal: n.goal, att: n.att, al: n.al, met: n.met, fresh: fresh.has(it) && (moving || flash < FL), attT: it.attT, actT: it.actT, glT: it.glT };
        }).concat(gone.map((g) => ({ key: `\n${g.p.key}`, name: g.p.name, down: g.p.down, f: g.p.f, fv: 0, g: g.p.g, gv: 0, y: g.p.y, yv: 0, act: g.p.act, goal: g.p.goal, att: g.p.att, al: g.a, met: g.p.met, fresh: false, attT: g.p.attT, actT: g.p.actT, glT: g.p.glT }))),
      };
    });

    // 재생: 화면에 보일 때(inView)만 움직입니다. 재생 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 곧바로 마지막 장면까지 가고, 갤러리의 되풀이만 그동안 쉽니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않습니다
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, rest = 0, last = 0, raf = 0;
    // 옮겨 가기와 그 뒤의 한 번 튐은 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const on = () => card.isConnected && inView && (moving || flash < FL || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      if (moving) step(dt);
      else if (flash < FL) { flash += dt; if (flash >= FL) fresh.clear(); }
      else if (rest > 0) { rest -= dt; if (rest <= 0) t = 0; }
      else {
        t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1));   // 재생 중에 마우스 · 포커스가 들어오면 멈추지 않고 여덟 배 빠르기로 마지막 장면까지 갑니다
        if (t >= TOTAL) { if (loop) rest = M.ms('rest'); else playing = false; if (holds.size) requestAnimationFrame(() => again(plot)); }   // 마우스 · 포커스 아래에서 끝났으면 다 그린 장면에서 다시 짚습니다
      }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function play() { if (moving) settle(); flash = FL; fresh.clear(); t = 0; rest = 0; last = 0; playing = true; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); render(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); render(); } });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 툴팁: 줄을 짚으면 차이(얼마 남았는지 · 얼마 앞섰는지)와 달성률이 어떻게 나왔는지를 적고 그 줄만 진하게 남깁니다.
    // 실적 · 목표 · 달성률의 글자는 숨기지 않고 그대로 두며(숫자가 사라지면 오류처럼 보이므로), 툴팁은 그 숫자를 되풀이하지 않고 모자라거나 앞선 양과 계산을 적습니다.
    interact(plot, N,
      (cx, cy) => Math.max(0, Math.min(N - 1, Math.floor((cy - plot.getBoundingClientRect().top) / slot))),
      (k) => {
        const it = items[k], r = plot.getBoundingClientRect();
        svg.classList.add('is-hover');
        items.forEach((x) => x.r.grp.classList.toggle('is-on', x === it));
        const a = show(it.fi, it.actual), g2 = show(it.fi, it.goal);
        // 줄어야 좋은 값은 달성률(%)이 헷갈리므로 차이만 적습니다.
        const tb = tipBody({ value: gapOf(it), tone: it.met ? 'good' : 'alert', note: it.down ? [] : [tx(d, '실적 %1 ÷ 목표 %2 = %3', a, g2, pct(it.att))] }, it.name);
        return { x: r.left + Math.max(it.a, it.g) * W, y: r.top + k * slot + off - 2, label: it.name, value: tb.node, text: tb.text };
      },
      () => { svg.classList.remove('is-hover'); items.forEach((x) => x.r.grp.classList.remove('is-on')); },
      true, true);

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
        if (!inView && (moving || flash < FL)) { if (moving) settle(); flash = FL; fresh.clear(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
