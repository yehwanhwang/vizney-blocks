  // Bar Unstack: 기간별 값을 계열(series 2~3개)의 조각으로 쌓은 세로 막대입니다. 쌓은 막대는 맨 아래 조각만 같은 바닥에 서 있어, 가운데나 위 조각은
  // 기간끼리 견주기 어렵습니다. 범례에서 계열을 짚으면 그 계열의 조각이 막대의 바닥으로 내려오고 나머지는 그 위로 올라가 회색이 되어, 짚은 계열을
  // 같은 바닥과 같은 눈금에서 견줍니다. 머리의 큰 숫자는 모든 기간의 합계(계열을 짚으면 그 계열만 거른 합계)이고, 배지는 첫 기간에서 마지막 기간까지의 증감입니다. 비율 지표(pct)는 더할 수 없어 마지막 기간의 값을 적습니다.
  // 처음은 아무 계열도 짚지 않은, 모두 쌓은 장면입니다(focus를 적은 화면만 그 계열을 내린 장면에서 시작합니다).
  // 범례에 마우스를 올린 계열은 잠깐 짚은 것이라 벗어나면 머물던 계열로(없으면 쌓은 장면으로) 돌아가고, 누른 계열만 머뭅니다. 막대의 조각을 눌러도 그 계열에 머뭅니다.
  // 머물던 계열을 다시 누르거나 Esc를 누르면 쌓은 장면으로 돌아갑니다.
  // 움직임: 조각의 높이와 놓인 자리는 값이라 Move로 갑니다(넘치지 않음). 색이 회색으로 바뀌는 것은 Fade입니다. 화면에 들어올 때는 막대가 왼쪽부터 바닥에서 한 번 자랍니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 화면에 있던 조각이 그 자리와 높이(px)에서 새 값으로 옮겨 갑니다. 같은 이름의 기간이 같은 막대이고
  // 같은 이름의 계열이 같은 조각입니다. 새 기간은 바닥에서 자라고, 빠진 기간은 흐려집니다. 눈금이 달라지면 눈금 값은 다 옮겨 간 뒤에 다시 나타납니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전까지 쌓은 장면에서 시작해 계열을 차례로 내려 보이고 쌓은 장면으로 돌아옵니다.
  mount('bar-unstack', (card, d, f) => {
    // 걸러서 남은 기간이 없을 때(labels가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if (Array.isArray(d.labels) && !d.labels.length) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-bu-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, items: [] }));   // 빈 화면에서 다시 채워지면 막대가 바닥에서 자랍니다
      return;
    }
    // 계열은 아래부터 쌓는 순서로 2~3개입니다. 값이 null인 칸은 0으로 쌓고, 모든 계열이 null인 기간은 자리를 남기고 막대를 그리지 않습니다.
    const labels = Array.isArray(d.labels) ? d.labels.map(String) : [];
    const series = (Array.isArray(d.series) ? d.series : []).map((s) => ({ name: String((s && s.name) != null ? s.name : ''), values: s && Array.isArray(s.values) ? s.values : null }));
    if (series.length < 2 || series.length > 3) throw new Error(tx(d, 'series에 계열을 2~3개 적으세요.'));
    if (!labels.length || series.some((s) => !s.values || s.values.length !== labels.length)) throw new Error(tx(d, 'labels와 series를 확인하세요.'));
    const S = series.length, N = labels.length, seenName = {};
    const items = labels.map((name, k) => {
      const vals = series.map((s) => (fin(s.values[k]) ? Math.max(0, +s.values[k]) : null)), ok = vals.filter((v) => v != null);
      return { k, name, key: `${name}\n${(seenName[name] = (seenName[name] || 0) + 1)}`, vals, v: ok.length ? ok.reduce((a, b) => a + b, 0) : null, on: false };
    });
    const got = items.filter((it) => it.v != null);
    if (!got.length) throw new Error(tx(d, 'labels와 series를 확인하세요.'));
    const first = got[0], last = got[got.length - 1], vmax = Math.max(...got.map((it) => it.v)) || 1, top = vmax * 1.06;
    // 눈금: 0에서 시작하고(막대의 길이가 값), 가장 큰 합계의 1/4쯤을 1 · 2 · 2.5 · 5로 끊은 간격마다 가로선을 긋습니다.
    const raw = vmax / 4, mag = 10 ** Math.floor(Math.log10(raw)), gapV = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => m >= raw - 1e-9);
    const tickVals = [];
    for (let v = gapV; v <= vmax * 1.001; v += gapV) tickVals.push(v);
    const tickText = (v) => show(f, v).replace(/(\d)\.0(?=\D*$)/, '$1');   // '$20.0K'는 '$20K'로 적습니다
    // 짚은 계열(at): 보는 사람이 짚던 계열(카드 요소의 data-vzb-focus)이 있으면 그것, 없으면 focus. 둘 다 없으면 -1, 모두 쌓은 장면입니다.
    const find = (n) => (n == null ? -1 : series.findIndex((s) => s.name === String(n)));
    const savedAttr = card.getAttribute('data-vzb-focus');
    let at = -1;
    if (savedAttr != null) { try { at = find(JSON.parse(savedAttr)); } catch (e) { at = -1; } } else at = find(d.focus);
    let pin = at;   // 머무는 계열: 범례에 마우스를 올려 잠깐 짚은 계열(at)은 벗어나면 여기로 돌아옵니다(-1이면 쌓은 장면으로)
    const all = series.map((_, j) => j);
    const orderOf = (a) => (a < 0 ? all : [a, ...all.filter((j) => j !== a)]);   // 아래부터 쌓는 순서: 짚은 계열이 맨 아래
    const valOf = (it, a) => (a < 0 ? it.v : it.vals[a] || 0);
    const nameOf = (a) => (a < 0 ? tx(d, '합계') : series[a].name);
    // 머리의 숫자: 화면에 그린 모든 기간을 더한 값입니다. 계열을 짚으면 그 계열만 거릅니다. 비율(pct)은 더할 수 없어 마지막 기간의 값입니다.
    const sums = d.format !== 'pct';
    const figOf = (a) => (sums ? got.reduce((t, it) => t + valOf(it, a), 0) : valOf(last, a));
    const figMax = sums ? got.reduce((t, it) => t + it.v, 0) || 1 : vmax;

    // 머리: 제목 · 부제, 그 아래 모든 기간의 합계(쌓은 장면은 전체, 계열을 짚으면 그 계열)와 첫 기간에서 마지막 기간까지의 증감
    head(card, d, f, null);
    const fig = el('div', 'vzb-fig'), numEl = el('div', 'vzb-num'), numT = document.createTextNode(''), unitEl = el('span', 'vzb-unit');
    const dl = el('span', 'vzb-delta'), vs = el('span', 'vzb-vs');
    let bd = el('span', 'vzb-badge vzb-flat');
    numEl.append(numT, unitEl);
    dl.append(bd, vs);
    fig.append(numEl, dl);
    const whole = got.every((it) => it.vals.every((v) => v == null || Number.isInteger(v))), cmp = first !== last;
    let figKey = '';
    function setFig(v, l, b) {
      const val = whole ? Math.round(v) : v, lastv = whole ? Math.round(l) : l, basev = whole ? Math.round(b) : b, [a, u] = f.parts(val);
      const dt = cmp ? delta(f, lastv, basev, d.better) : null;
      const k = `${a}|${u}|${dt ? `${dt.dir}${dt.tone}${dt.text}` : ''}|${at}`;
      if (k === figKey) return;
      figKey = k;
      numT.nodeValue = a;
      unitEl.textContent = u;
      unitEl.style.display = u ? '' : 'none';
      if (dt) { const nb = badge(f, lastv, basev, d.better); bd.replaceWith(nb); bd = nb; } else bd.style.display = 'none';
      vs.textContent = cmp ? tx(d, '%1 · %2 → %3', nameOf(at), first.name, last.name) : nameOf(at);
    }
    // 범례: 계열마다 단추 하나(견본 · 이름). 누르면 그 계열이 바닥으로 내려옵니다.
    const legend = el('div', 'vzb-bu-legend');
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', tx(d, '바닥에 놓을 계열'));
    const rowsEl = series.map((s, j) => {
      const b = el('button', 'vzb-bu-row');
      b.type = 'button';
      b.append(el('i', `vzb-key is-box vzb-f${j + 1}`), el('span', null, s.name));
      legend.append(b);
      return b;
    });
    // 범례의 자리: 카드가 넓으면 숫자 줄의 오른쪽 끝, 좁으면 막대 아래입니다(layout이 폭을 보고 옮깁니다). 어느 쪽이든 머리의 숫자와 글자가 바뀌어도
    // 범례는 제자리에 있습니다. 글자 폭에 따라 범례가 밀리면, 마우스를 올린 단추가 달아나 짚었다 풀렸다를 되풀이하기 때문입니다.
    const topRow = el('div', 'vzb-bu-top');
    topRow.append(fig, legend);
    card.append(topRow);
    let side = true;

    const foot = el('div', 'vzb-foot vzb-fill vzb-bu');
    const plot = el('div', 'vzb-plot vzb-bu-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 기간 %2개를 계열 %3개로 쌓은 막대입니다. 범례에서 계열을 고르면 그 계열이 바닥으로 내려옵니다. 좌우 화살표로 기간을 옮깁니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', got.length, S));
    const svg = svgEl('svg', { class: 'vzb-bu-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(plot);
    card.append(foot);
    const say = el('span', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    card.append(say);
    // 화면 낭독기용 표: 기간 · 계열별 값 · 합계
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), ...series.map((s) => s.name), tx(d, '합계')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    items.forEach((it) => {
      const tr = el('tr');
      tr.append(el('th', null, it.name), ...it.vals.map((v) => el('td', null, v == null ? tx(d, '데이터 없음') : show(f, v))), el('td', null, it.v == null ? tx(d, '데이터 없음') : show(f, it.v)));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 그림: 눈금선과 눈금 값 · 바닥선 · 막대(조각) · 기간 이름. 마지막 기간의 이름은 굵게 적어 머리의 숫자가 그 기간의 값임을 알립니다.
    const gridG = svgEl('g', {}), base = svgEl('line', { class: 'vzb-bu-base' }), goneG = svgEl('g', {}), barsG = svgEl('g', {});
    const ticks = tickVals.map((v) => {
      const ln = svgEl('line', { class: 'vzb-bu-grid' }), tt = svgText(0, 0, tickText(v), 'vzb-bu-tick', 'end');
      gridG.append(ln, tt);
      return { v, ln, tt };
    });
    items.forEach((it) => {
      it.g = svgEl('g', { class: 'vzb-bu-col' });
      it.segs = series.map((_, j) => svgEl('path', { class: `vzb-bu-seg vzb-f${j + 1}` }));
      it.nm = svgText(0, 0, it.name, `vzb-bu-name${!sums && it === last ? ' is-now' : ''}`, 'middle');
      it.g.append(...it.segs, it.nm);
      barsG.append(it.g);
    });
    svg.append(gridG, base, goneG, barsG);
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1);
    // 세로 막대: round가 참이면 위쪽 끝만 둥글게(맨 위 조각). 모서리는 --vzb-radius-mark(비우면 4px)이고 layout에서 읽습니다.
    let RBAR = 4;
    const col = (x, yTop, w, yBottom, round) => {
      const h = yBottom - yTop;
      if (h < 0.5) return '';
      const r = round ? Math.min(RBAR, w / 2, h) : 0;
      return `M${fx(x)},${fx(yBottom)}V${fx(yTop + r)}A${r},${r} 0 0 1 ${fx(x + r)},${fx(yTop)}H${fx(x + w - r)}A${r},${r} 0 0 1 ${fx(x + w)},${fx(yTop + r)}V${fx(yBottom)}Z`;
    };
    // 움직임 값: 조각의 높이와 자리 · 머리의 숫자는 Move(넘치지 않음), 흐려지는 것은 Fade, 처음의 뜸은 Lead, 막대가 차례로 자라는 전체 시간은 Seq입니다.
    const M = motion(card), [MK, MC] = M.pair('move'), FADE = M.ms('fade') || 1, STAG = Math.max(30, Math.min(90, M.ms('seq') / N)), GAP = 2, NAMEH = 22;
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 자라지 않습니다
    let W = 0, H = 0, GL = 0, PW = 1, y0 = 0, s = 1, bw = 8, slot = 1;
    // 스프링: 조각마다 높이(sh, px)와 바닥에서의 자리(sl, px), 막대의 자리(sx, 막대 칸 폭에 대한 비율), 막대 굵기(sw), 머리의 값(kv)과 견주는 값(kb).
    // 높이와 자리를 화면의 px로 옮기므로, 눈금이 함께 바뀌어도 조각은 있던 자리와 새 자리 사이를 한 방향으로만 움직입니다.
    let from = before(card), gone = [], sw = null, kv = null, kl = null, kb = null, ga = 1, t = 0, wait = 0, entering = false, grown = false, inView = false, seen = false, raf = 0, stamp0 = 0, idle = 0;
    // 조각이 갈 높이와 자리: 아직 자라기 전의 막대(on이 거짓)는 바닥의 0입니다. 짚은 계열이 있으면 그 계열이 맨 아래입니다.
    const goalOf = (it) => {
      const h = it.vals.map((v) => (it.on ? (v || 0) * s : 0)), l = [];
      let lo = 0;
      orderOf(at).forEach((j) => { l[j] = lo; lo += h[j]; });
      return { h, l };
    };
    function layout(w, h) {
      const was = W, resized = W && (w !== W || h !== H), s0 = s;
      const wide = w >= legend.offsetWidth + 320;   // 숫자 · 배지 · 비교 문구 한 줄에 320px쯤
      if (wide !== side) { side = wide; if (side) topRow.append(legend); else foot.append(legend); }
      W = w; H = h;
      RBAR = len(card, 'radius-mark', 4);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      y0 = h - NAMEH;
      s = Math.max(1, y0 - 6) / top;
      // 왼쪽 자리: 눈금 값(12px) 가운데 가장 넓은 것에 선과의 틈 8px. 막대는 그 오른쪽(PW)에 둡니다.
      GL = ticks.length ? Math.ceil(Math.max(...ticks.map((q) => textW(q.tt.textContent, 400, fam, 12)))) + 8 : 0;
      PW = Math.max(1, w - GL);
      slot = PW / N;
      bw = Math.max(4, Math.min(34, slot * 0.64));
      base.setAttribute('x1', GL);
      base.setAttribute('x2', w);
      base.setAttribute('y1', y0 + 0.5);
      base.setAttribute('y2', y0 + 0.5);
      ticks.forEach((q) => {
        const y = Math.round(y0 - q.v * s) + 0.5;
        q.ln.setAttribute('x1', GL);
        q.ln.setAttribute('x2', w);
        q.ln.setAttribute('y1', y);
        q.ln.setAttribute('y2', y);
        q.tt.setAttribute('x', GL - 8);
        q.tt.setAttribute('y', y + 4);
      });
      // 기간 이름: 다 들어가면 모두, 모자라면 몇 칸마다 하나씩(마지막 칸은 늘 적습니다)
      const nameW = Math.max(...items.map((it) => textW(it.name, !sums && it === last ? 700 : 400, fam, 12))) + 6, every = Math.max(1, Math.ceil(nameW / slot));
      items.forEach((it) => {
        it.cx = (it.k + 0.5) / N;
        it.nm.setAttribute('y', fx(y0 + 15));
        it.nm.setAttribute('opacity', (N - 1 - it.k) % every === 0 ? 1 : 0);
      });
      // 카드 크기가 달라지면 옮겨 가지 않고 새 크기로 바로 그립니다: 조각의 px을 새 눈금의 비율로 고쳐, 내려오던 조각은 하던 데서 이어 갑니다
      // (좁은 카드에서 계열을 짚으면 머리의 글자가 두 줄이 되어 그림의 높이가 달라집니다).
      if (!was) init();
      else if (resized && sw) {
        const r = s / s0;
        items.forEach((it) => [...it.sh, ...it.sl].forEach((sp) => { sp.x *= r; sp.v *= r; }));
        gone.forEach((g) => { g.segs0 = g.segs0.map((z) => ({ ...z, h: z.h * r, l: z.l * r })); });
        sw.x = bw; sw.v = 0;
      }
      render();
      kick();
    }
    // 처음 그릴 때: 앞 장면을 받았으면 거기서, 아니면 자라기 전(바닥) 또는 다 자란 장면에서 시작합니다.
    function init() {
      const prev = from;
      from = null;
      items.forEach((it) => { it.on = grown; });
      if (prev && prev.inView && Array.isArray(prev.items)) { begin(prev); return; }
      items.forEach((it) => {
        const g = goalOf(it);
        it.sh = g.h.map((x) => ({ x, v: 0 }));
        it.sl = g.l.map((x) => ({ x, v: 0 }));
        it.sx = { x: it.cx, v: 0 };
      });
      sw = { x: bw, v: 0 };
      kv = { x: figOf(at), v: 0 };
      kl = { x: valOf(last, at), v: 0 };
      kb = { x: valOf(first, at), v: 0 };
    }
    // 앞 장면에서 시작합니다. 같은 이름의 막대와 조각은 그 자리와 높이에서, 새 막대는 제자리의 바닥에서 출발하고, 빠진 막대는 그 자리에 남겨 흐려지게 합니다.
    function begin(prev) {
      const old = new Map(prev.items.map((p) => [p.key, p]));
      items.forEach((it) => {
        const p = it.v == null ? null : old.get(it.key);
        if (p) old.delete(it.key);
        const seg = (sr) => (p && (p.segs || []).find((z) => z.n === sr.name)) || null;
        it.sh = series.map((sr) => { const q = seg(sr); return { x: q ? q.h : 0, v: q ? q.hv || 0 : 0 }; });
        it.sl = series.map((sr) => { const q = seg(sr); return { x: q ? q.l : 0, v: q ? q.lv || 0 : 0 }; });
        it.sx = { x: p ? p.x : it.cx, v: p ? p.xv || 0 : 0 };
      });
      const same = prev.focus === (at < 0 ? null : series[at].name);
      sw = { x: prev.bw > 0 ? prev.bw : bw, v: 0 };
      kv = { x: same && fin(prev.kv) ? prev.kv : figOf(at), v: 0 };
      kl = { x: same && fin(prev.kl) ? prev.kl : valOf(last, at), v: 0 };
      kb = { x: same && fin(prev.kb) ? prev.kb : valOf(first, at), v: 0 };
      if (fin(prev.top) && Math.abs(prev.top - top) > top * 1e-6) ga = 0;   // 눈금이 달라졌으면 눈금 값은 다 옮겨 간 뒤에 다시 나타납니다
      gone = [...old.values()].filter((p) => (p.segs || []).length).map((p) => {
        const g = { x: p.x, a: p.a == null ? 1 : p.a, name: p.name, nameOn: !!p.nameOn, segs0: p.segs, g: svgEl('g', { class: 'vzb-bu-col' }), nm: svgText(0, 0, p.name, 'vzb-bu-name', 'middle') };
        g.segs = p.segs.map((z) => svgEl('path', { class: `vzb-bu-seg vzb-f${z.c || 1}${z.dim ? ' is-dim' : ''}` }));
        g.nm.setAttribute('opacity', p.nameOn ? 1 : 0);
        g.g.append(...g.segs, g.nm);
        goneG.append(g.g);
        return g;
      });
    }
    // 스프링을 모두 갈 자리에 놓습니다(카드 크기가 달라졌을 때, 화면 밖에 있을 때).
    function snap() {
      if (!sw) return;
      items.forEach((it) => {
        const g = goalOf(it);
        it.sh.forEach((sp, j) => { sp.x = g.h[j]; sp.v = 0; });
        it.sl.forEach((sp, j) => { sp.x = g.l[j]; sp.v = 0; });
        it.sx.x = it.cx; it.sx.v = 0;
      });
      sw.x = bw; sw.v = 0;
      kv.x = figOf(at); kv.v = 0;
      kl.x = valOf(last, at); kl.v = 0;
      kb.x = valOf(first, at); kb.v = 0;
      gone.forEach((g) => g.g.remove());
      gone = [];
      ga = 1;
    }
    // 스프링을 dt만큼 옮기고, 아직 가는 중인지 돌려줍니다.
    function step(dt) {
      let busy = false;
      const go = (sp, to, span) => {
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) busy = true; else { sp.x = to; sp.v = 0; }
      };
      const hh = Math.max(1, y0);
      go(sw, bw, 34);
      items.forEach((it) => {
        if (it.v == null) return;
        const g = goalOf(it);
        it.sh.forEach((sp, j) => go(sp, g.h[j], hh));
        it.sl.forEach((sp, j) => go(sp, g.l[j], hh));
        go(it.sx, it.cx, 1);
      });
      go(kv, figOf(at), figMax);
      go(kl, valOf(last, at), vmax);
      go(kb, valOf(first, at), vmax);
      gone.forEach((g) => { g.a = Math.max(0, g.a - dt / FADE); if (g.a > 0) busy = true; });
      if (!busy && gone.length) { gone.forEach((g) => g.g.remove()); gone = []; }
      if (!busy && ga < 1) { ga = Math.min(1, ga + dt / FADE); busy = ga < 1; }
      return busy;
    }
    function render() {
      if (!W || !sw) return;
      const bwC = sw.x;
      gridG.setAttribute('opacity', fx(ga));
      // 막대 하나: 조각마다 바닥에서의 자리(ls)와 높이(hs)로 그립니다. 가장 높이 닿은 조각만 위 끝을 둥글게 하고, 바닥에 닿지 않은 조각은 아래를 카드 바탕색 GAP px만큼 띄웁니다.
      const bar = (segs, cx, hs, ls) => {
        const x = cx - bwC / 2;
        let topJ = -1, topY = 0;
        hs.forEach((hv, j) => { if (hv > 0.5 && ls[j] + hv > topY) { topY = ls[j] + hv; topJ = j; } });
        segs.forEach((p, j) => {
          const hv = hs[j] || 0, yb = y0 - (ls[j] || 0);
          p.setAttribute('d', hv <= 0.5 ? '' : col(x, yb - hv, bwC, ls[j] > 0.5 ? yb - GAP : yb, j === topJ));
        });
      };
      gone.forEach((g) => {
        const cx = GL + g.x * PW;
        bar(g.segs, cx, g.segs0.map((z) => z.h), g.segs0.map((z) => z.l));
        g.nm.setAttribute('x', fx(cx));
        g.nm.setAttribute('y', fx(y0 + 15));
        g.g.setAttribute('opacity', fx(g.a));
      });
      items.forEach((it) => {
        const cx = GL + it.sx.x * PW;
        it.nm.setAttribute('x', fx(cx));
        if (it.v == null) { it.segs.forEach((p) => p.setAttribute('d', '')); return; }
        bar(it.segs, cx, it.sh.map((sp) => Math.max(0, sp.x)), it.sl.map((sp) => Math.max(0, sp.x)));
      });
      setFig(kv.x, kl.x, kb.x);
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 아직 그리기 전이면 받은 장면을 그대로 넘깁니다.
    keep(card, () => {
      if (!W || !sw) return from;
      return {
        inView, top, bw: sw.x, kv: kv.x, kl: kl.x, kb: kb.x, focus: at < 0 ? null : series[at].name,
        items: items.filter((it) => it.v != null).map((it) => ({
          key: it.key, name: it.name, nameOn: it.nm.getAttribute('opacity') === '1', x: it.sx.x, xv: it.sx.v,
          segs: series.map((sr, j) => ({ n: sr.name, c: j + 1, h: Math.max(0, it.sh[j].x), hv: it.sh[j].v, l: Math.max(0, it.sl[j].x), lv: it.sl[j].v, dim: at >= 0 && j !== at })),
        })).concat(gone.map((g) => ({ key: `\n${g.x}`, name: g.name, nameOn: g.nameOn, x: g.x, xv: 0, a: g.a, segs: g.segs0 }))),
      };
    });

    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { stamp0 = 0; return; }
      const dt = stamp0 ? Math.min(100, stamp - stamp0) : 16;
      stamp0 = stamp;
      // 처음: 뜸(Lead)을 들인 뒤 막대가 왼쪽부터 차례로 자랍니다.
      if (wait > 0) { wait -= dt; if (wait <= 0) { entering = true; t = 0; } }
      else if (entering) {
        t += dt;
        items.forEach((it) => { if (!it.on && t >= it.k * STAG) it.on = true; });
        if (items.every((it) => it.on)) { entering = false; grown = true; }
      }
      const busy = step(dt);
      render();
      if (wait > 0 || entering || busy) raf = requestAnimationFrame(tick); else stamp0 = 0;
    }
    function kick() { if (!raf && W && inView) raf = requestAnimationFrame(tick); }
    // 계열 짚기: 그 계열의 조각이 바닥으로 내려오고 나머지는 위로 올라가 회색이 됩니다. i가 -1이면 모두 쌓은 장면으로 돌아갑니다.
    // 짚은 계열은 카드 요소에 적어 두어, 데이터가 바뀌어 다시 그려도 이어 갑니다.
    function marks() {
      rowsEl.forEach((b, j) => { b.classList.toggle('is-on', j === at); b.setAttribute('aria-pressed', j === pin ? 'true' : 'false'); });
      legend.classList.toggle('is-pick', at >= 0);
      items.forEach((it) => {
        it.segs.forEach((p, j) => p.classList.toggle('is-dim', at >= 0 && j !== at));
        if (at >= 0) it.g.append(it.segs[at]);   // 짚은 조각을 맨 위에 그려, 내려오는 동안 다른 조각에 가리지 않게 합니다
      });
    }
    function pick(i, quiet, stay) {
      if (i < -1 || i >= S) return;
      if (stay && i !== pin) { pin = i; card.setAttribute('data-vzb-focus', JSON.stringify(i < 0 ? null : series[i].name)); }
      if (i !== at) {
        at = i;
        if (kv) { kv.x = figOf(at); kv.v = 0; kl.x = valOf(last, at); kl.v = 0; kb.x = valOf(first, at); kb.v = 0; }   // 다른 계열의 값이므로 세지 않고 바로 적습니다
        if (!quiet) say.textContent = at < 0 ? tx(d, '모든 계열을 쌓았습니다.') : tx(d, '%s 계열을 바닥에 내렸습니다.', series[at].name);
        if (W && !inView) snap();   // 화면 밖에서는 옮겨 가지 않고 바로 그립니다
      }
      marks();
      render();
      kick();
    }
    const touch = () => { idle = performance.now() + 6000; };
    let hot = -1;   // 마우스가 올라가 있는 범례 단추
    const unpin = () => { pin = -1; card.setAttribute('data-vzb-focus', 'null'); };
    rowsEl.forEach((b, j) => {
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hot = j; touch(); pick(j, true); } });
      b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hot = -1; pick(pin, true); } });
      // 누른 계열에 머뭅니다. 머물던 계열을 다시 누르면 풀립니다(마우스는 그 단추에 올라가 있으므로 벗어날 때 쌓은 장면으로 돌아갑니다).
      b.addEventListener('click', () => {
        touch();
        if (j !== pin) { pick(j, false, true); return; }
        unpin();
        if (hot === j) marks(); else pick(-1, false);
      });
    });
    card.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || (at < 0 && pin < 0)) return;
      e.preventDefault();
      touch();
      pick(-1, false, true);
    });
    // 막대의 조각을 눌러도 그 계열에 머뭅니다. 조각 위에서만 누를 수 있다는 것을 포인터로 알립니다.
    const segAt = (e) => {
      if (!sw) return -1;
      const r = plot.getBoundingClientRect(), x = e.clientX - r.left - GL, up = y0 - (e.clientY - r.top), k = Math.floor(x / slot);
      if (k < 0 || k >= N || items[k].v == null || Math.abs(x - items[k].sx.x * PW) > Math.max(sw.x / 2, 8)) return -1;
      return items[k].sh.findIndex((sp, j) => sp.x > 0.5 && up >= items[k].sl[j].x && up <= items[k].sl[j].x + sp.x);
    };
    plot.addEventListener('pointermove', (e) => plot.classList.toggle('is-over', segAt(e) >= 0));
    plot.addEventListener('pointerleave', () => plot.classList.remove('is-over'));
    // 툴팁: 막대를 짚으면 그 기간만 진하게 남기고, 쌓은 장면에서는 합계와 조각의 값을, 계열을 짚은 장면에서는 그 계열의 값과 합계에서의 몫을 적습니다.
    const ctl = interact(plot, N,
      (cx) => Math.max(0, Math.min(N - 1, Math.floor((cx - plot.getBoundingClientRect().left - GL) / slot))),
      (k) => {
        const it = items[k], r = plot.getBoundingClientRect();
        svg.classList.add('is-hover');
        items.forEach((x) => x.g.classList.toggle('is-on', x === it));
        const spec = {};
        if (it.v == null) spec.value = tx(d, '데이터 없음');
        else if (at < 0) {
          spec.value = show(f, it.v);
          spec.rows = series.map((sr, j) => (it.vals[j] == null ? null : { tone: `f${j + 1}`, box: true, value: show(f, it.vals[j]), name: sr.name })).filter(Boolean).reverse();   // 위에 쌓인 조각이 먼저
        } else {
          spec.rows = [{ tone: `f${at + 1}`, box: true, value: show(f, it.vals[at] || 0), name: series[at].name }];
          spec.note = tx(d, '합계 %1의 %2%', show(f, it.v), num(it.v > 0 ? ((it.vals[at] || 0) / it.v) * 100 : 0, 0));
        }
        const tb = tipBody(spec, it.name);
        // 툴팁은 막대의 옆에 둡니다. 막대 위에 두면 머리의 숫자와 범례를 덮기 때문입니다.
        const left = k >= N / 2;
        return { x: r.left + GL + it.cx * PW + (left ? -1 : 1) * (sw ? sw.x / 2 : 0), y: r.top + y0 - ((it.v || 0) * s) / 2, side: left ? 'left' : 'right', label: it.name, value: tb.node, text: tb.text };
      },
      () => { svg.classList.remove('is-hover'); items.forEach((x) => x.g.classList.remove('is-on')); });
    plot.addEventListener('click', (e) => {
      const j = segAt(e);
      if (j < 0) return;
      touch();
      if (j !== pin) pick(j, false, true); else { unpin(); pick(-1, false); }
      if (ctl.at() >= 0) ctl.show(ctl.at());   // 툴팁을 바뀐 장면의 내용으로 다시 적습니다
    });
    marks();

    if (live || !('IntersectionObserver' in window)) grown = true;
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보이면 뜸(Lead) 뒤에 막대가 바닥에서 자랍니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (inView && !seen) { seen = true; if (!grown) wait = M.ms('lead') || 1; }
        if (!inView && W && grown) { snap(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; }
    // 갤러리(data-vzb-loop): 화면에 보이는 동안, 손을 대기 전과 손을 뗀 지 6초 뒤부터 쌓은 장면에서 시작해 계열을 차례로 내려 보이고 쌓은 장면으로 돌아옵니다.
    if (card.closest('[data-vzb-loop]')) {
      const tour = [-1, ...all];
      let k = Math.max(0, tour.indexOf(at));
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        if (!inView || !grown || performance.now() < idle) return;
        k = (k + 1) % tour.length;
        pin = tour[k];   // 갤러리의 둘러보기는 카드 요소에 적지 않습니다
        pick(tour[k], true);
      }, M.ms('rest') || 2600);
    }
  });
