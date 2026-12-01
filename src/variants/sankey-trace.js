  // Sankey Trace: 흐름(links: 출발 → 도착, 값)을 단계(열)마다 쌓은 노드와, 노드 사이를 잇는 띠(폭이 값)로 그리는 생키 다이어그램입니다
  // (예: 접수 → 분류 → 셀프 해결 · 상담원 · 에스컬레이션 → 해결 · 재문의 · 미해결 종료).
  // 노드와 열은 카드가 links에서 정합니다. 노드의 열은 가장 긴 경로를 따라 정하고(출발만 있는 노드가 첫 열, 그 뒤는 앞 노드의 열 + 1 가운데 가장 큰 값),
  // 노드의 크기는 들어온 값과 나간 값 가운데 큰 쪽입니다. 같은 열의 노드는 links에 처음 나온 순서대로 위에서 아래로 놓고(카드는 순서를 바꾸지 않습니다),
  // 높이는 연결된 노드의 가운데로 끌어당긴 뒤 겹치지 않게 벌립니다. 띠는 노드마다 도착지(출발지)의 높이 순서대로 쌓아 서로 엇갈리지 않게 합니다.
  // 띠의 폭은 모든 열이 같은 눈금(값 하나가 몇 px인지)이라 열이 달라도 폭을 바로 견줍니다. 띠 사이와 노드 사이는 카드 바탕색으로 끊어 또렷이 나눕니다.
  // 노드 옆에 이름과 값을 적습니다(첫 열은 왼쪽, 나머지는 오른쪽). 띠의 값과 몫은 툴팁과 표에 적습니다.
  // 움직임: 띠가 왼쪽에서 오른쪽으로 한 번 그어지고, 닿은 노드의 값이 0부터 세어집니다. 멈춘 장면이 보통의 생키 다이어그램입니다. 다시 보기 단추로 되풀이합니다.
  // 노드나 띠를 마우스로 짚거나 키보드로 옮기면 그 노드(띠)의 앞쪽 경로와 뒤쪽 경로 전체가 첫째 색으로 켜지고 나머지는 옅어집니다. 짚은 곳이 어디서 와서 어디로 가는지 따라가 보게 하기 위해서입니다.
  // 툴팁은 짚은 곳의 값을 되풀이하지 않고 값이 어떻게 이루어졌는지 적습니다: 노드는 들어온 띠와 나간 띠의 값과 몫(그쪽 합의 몇 %), 띠는 값과 출발 노드 유출 · 도착 노드 유입의 몫.
  // 위아래 화살표는 노드(열마다 위에서 아래로)에 이어 띠를 차례로 짚고, 좌우 화살표는 노드에서 가장 큰 띠를 따라 이웃 열의 노드로, 띠에서 출발 · 도착 노드로 옮깁니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 긋지 않고, 노드의 자리와 높이, 띠의 자리와 폭이 있던 곳에서 새 값으로 옮겨 갑니다(Move: 넘치지 않음). 같은 이름의 노드, 같은 출발 · 도착의 띠가 같은 그림입니다.
  // 새 노드와 띠는 제자리에서 나타나고 빠진 것은 있던 자리에서 흐려집니다. 열의 수나 카드 크기가 달라지거나 노드의 열이 바뀌면 옮겨 가지 않고 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 끝에서 잠시 쉬고, 흐려진 뒤 다시 긋습니다.
  mount('sankey-trace', (card, d, f) => {
    // 걸러서 남은 흐름이 없을 때(links가 빈 배열이거나 값이 모두 0)는 오류가 아니라 빈 화면입니다.
    const none = () => {
      head(card, d, f, null);
      card.append(el('p', 'vzb-sk-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, nodes: [], links: [] }));   // 빈 화면에서 다시 채워지면 새 노드와 띠가 제자리에서 나타납니다
    };
    if (Array.isArray(d.links) && !d.links.length) { none(); return; }
    const rows = Array.isArray(d.links) ? d.links : [];
    if (!rows.length || rows.some((l) => !l || l.source == null || l.source === '' || l.target == null || l.target === '' || !fin(l.value) || +l.value < 0)) throw new Error(tx(d, 'links에 source · target · value(0 이상)를 적으세요.'));
    const pos = rows.filter((l) => +l.value > 0);
    if (!pos.length) { none(); return; }

    // 그래프: 같은 이름은 한 노드, 같은 출발 · 도착의 띠는 값을 합칩니다. 열은 가장 긴 경로로 정합니다(되돌아가는 흐름이 있으면 그릴 수 없습니다).
    const nodes = [], byName = new Map(), links = [], byKey = new Map();
    const nodeOf = (name) => {
      let n = byName.get(name);
      if (!n) { n = { name, i: nodes.length, ins: [], outs: [], col: 0, v: 0 }; byName.set(name, n); nodes.push(n); }
      return n;
    };
    pos.forEach((l) => {
      const s = nodeOf(String(l.source)), t = nodeOf(String(l.target)), key = `${s.name}\u0001${t.name}`;
      if (s === t) throw new Error(tx(d, '되돌아가는 흐름이 있는 links는 그릴 수 없습니다.'));
      let o = byKey.get(key);
      if (!o) { o = { key, s, t, v: 0, i: links.length }; byKey.set(key, o); links.push(o); s.outs.push(o); t.ins.push(o); }
      o.v += +l.value;
    });
    for (let pass = 0; ; pass++) {
      let changed = false;
      links.forEach((l) => { if (l.t.col < l.s.col + 1) { l.t.col = l.s.col + 1; changed = true; } });
      if (!changed) break;
      if (pass > nodes.length) throw new Error(tx(d, '되돌아가는 흐름이 있는 links는 그릴 수 없습니다.'));
    }
    const C = Math.max(...nodes.map((n) => n.col)) + 1, cols = Array.from({ length: C }, () => []);
    nodes.forEach((n) => {
      n.inV = n.ins.reduce((a, l) => a + l.v, 0);
      n.outV = n.outs.reduce((a, l) => a + l.v, 0);
      n.v = Math.max(n.inV, n.outV);
      cols[n.col].push(n);
    });
    const whole = links.every((l) => Number.isInteger(l.v));
    const part = (b, e) => (e >= 1 ? b : whole ? Math.round(b * e) : b * e);
    const pct1 = (r) => `${num(r * 100, 1)}%`;
    const unitOf = (u) => (u && !/^[A-Za-z]{2}/.test(u) ? u : '');   // 노드 옆 값: 단위가 영어 낱말이면 빼고(툴팁과 표에는 남습니다), 기호와 한 글자 단위는 붙입니다
    const valTxt = (v) => { const [a, u] = f.parts(v); return a + unitOf(u); };
    const out = (n) => n.outV, inn = (n) => n.inV;

    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않고 마지막 장면을 그립니다
    head(card, d, f, null);
    const hd = card.querySelector('.vzb-hd');
    const btn = el('button', 'vzb-sk-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-sk-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    hd.append(btn);   // 다시 보기 단추는 머리의 오른쪽 위
    const foot = el('div', 'vzb-foot vzb-fill vzb-sk');
    const plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 노드 %2개가 흐름 %3개로 이어져 %4단계를 지납니다. 위아래 화살표로 노드와 띠를, 좌우 화살표로 흐름을 따라 옮깁니다. 모든 값은 이어지는 표에 있습니다.',
      d.title || '', nodes.length, links.length, C));
    const svg = svgEl('svg', { class: 'vzb-sk-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(plot);
    card.append(foot);
    // 화면 낭독기용 표: 출발 · 도착 · 값 · 출발 노드 유출의 몫 · 도착 노드 유입의 몫
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '출발'), tx(d, '도착'), tx(d, '값'), tx(d, '유출의 몫'), tx(d, '유입의 몫')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    links.forEach((l) => {
      const tr = el('tr');
      tr.append(el('th', null, l.s.name), el('td', null, l.t.name), el('td', null, show(f, l.v)), el('td', null, pct1(l.v / out(l.s))), el('td', null, pct1(l.v / inn(l.t))));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 그림(아래부터): 띠 · 노드 · 이름과 값. 띠는 드러나는 동안 왼쪽에서 오른쪽으로 열리는 창(clipPath)으로 가립니다. 창의 id는 카드마다 새로 만듭니다.
    const cid = `vzb-sk${Math.random().toString(36).slice(2, 8)}`;
    const defs = svgEl('defs', {}), clip = svgEl('clipPath', { id: cid }), clipR = svgEl('rect', { x: 0, y: -8 });
    clip.append(clipR);
    defs.append(clip);
    const all = svgEl('g', {}), gBands = svgEl('g', {}), gNodes = svgEl('g', {}), gLabs = svgEl('g', {});
    all.append(gBands, gNodes, gLabs);
    svg.append(defs, all);
    const hit = new Map();   // 눈에 보이는 요소 → 짚을 대상(노드 또는 띠)
    const makeLink = (l) => { l.el = svgEl('path', { class: 'vzb-sk-band' }); gBands.append(l.el); if (!l.ghost) hit.set(l.el, l); };
    const makeNode = (n) => {
      n.el = svgEl('rect', { class: 'vzb-sk-node' });
      n.lg = svgEl('g', { class: 'vzb-sk-lg' });
      n.tx = svgText(0, 0, '', 'vzb-sk-lab', n.col === 0 ? 'end' : 'start');
      n.nm = svgEl('tspan', { class: 'vzb-sk-nm' });
      n.vl = svgEl('tspan', { class: 'vzb-sk-val', dx: 5 });
      n.tx.append(n.nm, n.vl);
      n.lg.append(n.tx);
      gNodes.append(n.el);
      gLabs.append(n.lg);
      if (!n.ghost) hit.set(n.el, n);
    };
    links.forEach(makeLink);
    nodes.forEach(makeNode);
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    const easeOut = (k) => 1 - (1 - k) ** 3;
    const fit = (s, size, maxW) => {
      if (maxW <= 0) return '…';
      if (textW(s, 500, fam, size) <= maxW) return s;
      let lo = 0, hi = s.length;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (textW(`${s.slice(0, m)}…`, 500, fam, size) <= maxW) lo = m; else hi = m - 1; }
      return `${s.slice(0, Math.max(1, lo))}…`;
    };

    // 자리 잡기: 눈금(ky: 값 하나의 높이)은 가장 빡빡한 열에 맞춰 모든 열이 같게 잡고, 열마다 가운데에 쌓은 뒤 연결된 노드의 가운데로 끌어당기며 겹치지 않게 벌립니다.
    const PAD = 12;
    let W = 0, H = 0, ky = 1, NW = 12, csz = 14, rm = 4, xs = [], tight = false;
    function place(h) {
      let k = Infinity;
      cols.forEach((c) => { k = Math.min(k, (h - PAD * (c.length - 1)) / c.reduce((a, n) => a + n.v, 0)); });
      ky = Math.max(0.0001, k);
      cols.forEach((c) => {
        let y = (h - c.reduce((a, n) => a + n.v * ky, 0) - PAD * (c.length - 1)) / 2;
        c.forEach((n) => { n.h = n.v * ky; n.y = y; y += n.h + PAD; });
      });
      const spread = (c) => {
        let y = 0;
        c.forEach((n) => { if (n.y < y) n.y = y; y = n.y + n.h + PAD; });
        let b = h;
        for (let i = c.length - 1; i >= 0; i--) { const n = c[i]; if (n.y + n.h > b) n.y = b - n.h; b = n.y - PAD; }
      };
      const pull = (c, side) => {
        c.forEach((n) => {
          const list = n[side];
          if (!list.length) return;
          let sw = 0, s = 0;
          list.forEach((l) => { const o = side === 'ins' ? l.s : l.t; s += (o.y + o.h / 2) * l.v; sw += l.v; });
          n.y += (s / sw - (n.y + n.h / 2)) * 0.7;
        });
        spread(c);
      };
      for (let it = 0; it < 6; it++) {
        for (let c = 1; c < C; c++) pull(cols[c], 'ins');
        for (let c = C - 2; c >= 0; c--) pull(cols[c], 'outs');
      }
      // 띠는 노드 안에서 맞은편 노드의 높이 순서로 위에서부터 쌓습니다(엇갈리지 않습니다).
      nodes.forEach((n) => {
        let y = n.y;
        n.outs.slice().sort((a, b) => a.t.y - b.t.y || a.i - b.i).forEach((l) => { l.sy = y; y += l.v * ky; });
        y = n.y;
        n.ins.slice().sort((a, b) => a.s.y - b.s.y || a.i - b.i).forEach((l) => { l.ty = y; y += l.v * ky; });
      });
      links.forEach((l) => { l.w = l.v * ky; });
    }
    // 옮겨 가기(데이터가 바뀌어 다시 그릴 때): 노드는 자리 · 높이 · 값(y · h · n), 띠는 자리 · 폭(sy · ty · w), 열은 가로 자리(cxs)를 스프링(Move)으로 새 값에 보냅니다.
    const [MK, MC] = motion(card).pair('move'), FADE = motion(card).ms('fade');
    let from = before(card), moving = false, ghosts = { nodes: [], links: [] }, cxs = null, m0 = 0;
    const gx = (c) => (cxs ? cxs[c].x : xs[c]);
    const nY = (n) => (n.sp ? n.sp.y.x : n.y), nH = (n) => (n.sp ? n.sp.h.x : n.h);
    const lSY = (l) => (l.sp ? l.sp.sy.x : l.sy), lTY = (l) => (l.sp ? l.sp.ty.x : l.ty), lW = (l) => (l.sp ? l.sp.w.x : l.w);

    // 시간표(밀리초): 띠가 그어지기 시작하는 때 T0, 앞머리가 왼쪽 끝에서 오른쪽 끝까지 가는 시간 FLOW(처음 20%는 빨라지고 그다음은 같은 빠르기),
    // 닿은 노드의 값을 세는 시간 CNT. 되풀이할 때는 끝에서 HOLD만큼 쉬고 DRAIN 동안 흐려집니다.
    const T0 = motion(card).ms('lead'), FLOW = Math.max(1500, Math.min(2300, 1100 + 200 * C)), CNT = 520, HOLD = motion(card).ms('rest'), DRAIN = 520;
    const ACC = 0.2, VK = 1 / (1 - ACC / 2);
    const frontP = (p) => (p < ACC ? (0.5 * VK * p * p) / ACC : VK * (p - ACC / 2));
    const frontAt = (tt) => W * Math.min(1, frontP(clamp((tt - T0) / FLOW)));
    const timeAt = (x) => { const q = clamp(x / (W || 1)), p = q < 0.5 * VK * ACC ? Math.sqrt((2 * ACC * q) / VK) : q / VK + ACC / 2; return T0 + p * FLOW; };
    const TOTAL = T0 + FLOW + CNT + 80;
    let t = 0, dr = 1, idle = 0;

    function layout(w, h) {
      if (moving) settle();   // 옮겨 가는 중에 크기가 바뀌면 새 크기의 마지막 장면으로 둡니다
      W = w; H = h;
      rm = Math.min(len(card, 'radius-mark', 4), 4);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      tight = w < 520;
      svg.classList.toggle('is-tight', tight);
      csz = tight ? 12 : 14;
      NW = tight ? 10 : 12;
      place(h);
      // 이름 열의 폭: 첫 열은 왼쪽, 마지막 열은 오른쪽(바깥 여백), 나머지는 노드 오른쪽 띠 위에 적습니다. 폭이 모자라면 이름을 줄여 적습니다(툴팁과 표에는 온전히 남습니다).
      const wide = (c) => Math.max(0, ...cols[c].map((n) => textW(n.name, 500, fam, csz) + 5 + textW(valTxt(n.v), 700, fam, csz)));
      const Lm = Math.min(wide(0) + 10, w * 0.26), Rm = C > 1 ? Math.min(wide(C - 1) + 10, w * 0.32) : 0;
      const gap = C > 1 ? (w - Lm - Rm - NW) / (C - 1) : 0;
      xs = Array.from({ length: C }, (_, c) => Lm + c * gap);
      nodes.forEach((n) => {
        const cap = n.col === 0 ? Lm - 8 : n.col === C - 1 ? Rm - 8 : Math.max(36, gap - NW - 14);
        n.cap = cap;
      });
      if (from) { begin(from); from = null; }
      render();
      kick();
    }
    // 앞 장면에서 시작합니다. 같은 이름의 노드, 같은 출발 · 도착의 띠가 같은 그림입니다. 열의 수나 카드 크기가 다르거나 노드의 열이 바뀌었으면 옮겨 가지 않습니다.
    function begin(prev) {
      if (!prev || !prev.inView || prev.W !== W || prev.H !== H || !Array.isArray(prev.nodes) || !Array.isArray(prev.links)) return;
      if (prev.nodes.length && prev.C !== C) return;
      const pn = new Map(prev.nodes.map((q) => [q.name, q])), pl = new Map(prev.links.map((q) => [q.key, q]));
      if (nodes.some((n) => { const q = pn.get(n.name); return q && q.col !== n.col; })) return;
      const near = (sp, to, span) => Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01;
      let any = false;
      nodes.forEach((n) => {
        const q = pn.get(n.name);
        pn.delete(n.name);
        n.o0 = q ? q.o : 0;   // 새 노드는 제자리에서 나타납니다
        if (n.o0 < 1) any = true;
        if (!q) return;
        n.sp = { y: { x: q.y, v: q.yv }, h: { x: q.h, v: q.hv }, n: { x: q.n, v: q.nv } };
        if (near(n.sp.y, n.y, H) || near(n.sp.h, n.h, H) || near(n.sp.n, n.v, Math.max(1, n.v))) any = true;
      });
      links.forEach((l) => {
        const q = pl.get(l.key);
        pl.delete(l.key);
        l.o0 = q ? q.o : 0;
        if (l.o0 < 1) any = true;
        if (!q) return;
        l.sp = { sy: { x: q.sy, v: q.syv }, ty: { x: q.ty, v: q.tyv }, w: { x: q.w, v: q.wv } };
        if (near(l.sp.sy, l.sy, H) || near(l.sp.ty, l.ty, H) || near(l.sp.w, l.w, H)) any = true;
      });
      // 빠진 것: 있던 자리에 그대로 그려 두고 흐려지게 합니다.
      pn.forEach((q) => {
        if (!(q.o > 0.01)) return;
        const g = { name: q.name, col: q.col, y: q.y, h: q.h, v: q.n, ghost: true, o0: q.o };
        makeNode(g);
        ghosts.nodes.push(g);
        any = true;
      });
      pl.forEach((q) => {
        if (!(q.o > 0.01)) return;
        const g = { s: { col: q.sc }, t: { col: q.tc }, sy: q.sy, ty: q.ty, w: q.w, ghost: true, o0: q.o };
        makeLink(g);
        ghosts.links.push(g);
        any = true;
      });
      if (Array.isArray(prev.xs) && prev.xs.length === C) {
        cxs = prev.xs.map((x, c) => ({ x, v: (prev.xv || [])[c] || 0 }));
        if (cxs.some((sp, c) => near(sp, xs[c], W))) any = true;
      }
      if (!any) { nodes.forEach((n) => { n.sp = null; }); links.forEach((l) => { l.sp = null; }); cxs = null; return; }
      moving = true;
      m0 = performance.now();
      playing = false;
      idle = 0;
      t = TOTAL;
    }
    // 스프링을 dt만큼 옮기고, 모두 제자리에 닿고 다 나타나거나 사라졌으면 끝냅니다.
    const fadeK = () => clamp((performance.now() - m0) / FADE);
    const oOf = (o, k) => (o.ghost ? o.o0 * (1 - k) : o.o0 + (1 - o.o0) * k);
    function stepMove(dt) {
      let more = false;
      const go = (sp, to, span) => { springTo(sp, to, MK, MC, dt); if (Math.abs(sp.x - to) > span * 0.0006 || Math.abs(sp.v) > span * 0.01) more = true; else { sp.x = to; sp.v = 0; } };
      nodes.forEach((n) => { if (n.sp) { go(n.sp.y, n.y, H); go(n.sp.h, n.h, H); go(n.sp.n, n.v, Math.max(1, n.v, Math.abs(n.sp.n.x))); } });
      links.forEach((l) => { if (l.sp) { go(l.sp.sy, l.sy, H); go(l.sp.ty, l.ty, H); go(l.sp.w, l.w, H); } });
      if (cxs) cxs.forEach((sp, c) => go(sp, xs[c], W));
      const k = fadeK();
      if (k < 1 && (ghosts.nodes.length || ghosts.links.length || nodes.some((n) => n.o0 < 1) || links.some((l) => l.o0 < 1))) more = true;
      const fade = (o, ...els) => { if (o.ghost || o.o0 < 1) els.forEach((e2) => { e2.style.opacity = oOf(o, k).toFixed(3); }); };
      nodes.concat(ghosts.nodes).forEach((n) => fade(n, n.el, n.lg));
      links.concat(ghosts.links).forEach((l) => fade(l, l.el));
      if (!more) settle();
    }
    // 다 옮겨 갔습니다: 옮겨 가는 동안 둔 것(스프링 · 투명도 · 사라지던 것)을 걷어 내, 처음부터 그린 장면과 같게 합니다.
    function settle() {
      moving = false;
      cxs = null;
      const clean = (n2) => { n2.style.removeProperty('opacity'); if (!n2.getAttribute('style')) n2.removeAttribute('style'); };
      nodes.forEach((n) => { n.sp = null; n.o0 = 1; clean(n.el); clean(n.lg); });
      links.forEach((l) => { l.sp = null; l.o0 = 1; clean(l.el); });
      ghosts.nodes.forEach((g) => { g.el.remove(); g.lg.remove(); });
      ghosts.links.forEach((g) => g.el.remove());
      ghosts = { nodes: [], links: [] };
      render();
    }

    // 지금 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 그리는 중이면 앞머리가 닿은 만큼만 나타난 것으로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const F = frontAt(t), k = moving ? fadeK() : 1;
      const done = t >= TOTAL || moving;
      return {
        inView, W, H, C, xs: xs.map((_, c) => gx(c)), xv: xs.map((_, c) => (cxs ? cxs[c].v : 0)),
        nodes: nodes.map((n) => {
          const tin = timeAt(xs[n.col]), o = moving && n.o0 < 1 ? oOf(n, k) : done ? 1 : clamp((t - tin + 40) / 200) * dr;
          return { name: n.name, col: n.col, o, y: nY(n), yv: n.sp ? n.sp.y.v : 0, h: nH(n), hv: n.sp ? n.sp.h.v : 0, n: n.sp ? n.sp.n.x : done ? n.v : part(n.v, easeOut(clamp((t - tin) / CNT))), nv: n.sp ? n.sp.n.v : 0 };
        }),
        links: links.map((l) => {
          const x0 = xs[l.s.col] + NW, x1 = xs[l.t.col], o = moving && l.o0 < 1 ? oOf(l, k) : done ? 1 : clamp((F - x0) / Math.max(1, x1 - x0)) * dr;
          return { key: l.key, sc: l.s.col, tc: l.t.col, o, sy: lSY(l), syv: l.sp ? l.sp.sy.v : 0, ty: lTY(l), tyv: l.sp ? l.sp.ty.v : 0, w: lW(l), wv: l.sp ? l.sp.w.v : 0 };
        }),
      };
    });

    // 그리기: 띠(S자 곡선으로 두 노드를 잇는 띠, 위아래를 1px씩 줄여 이웃한 띠 사이에 카드 바탕색 틈을 둠) · 노드 · 이름과 값
    function drawLink(l) {
      const x0 = gx(l.s.col) + NW, x1 = gx(l.t.col), w = lW(l), i = Math.min(1, w * 0.25), a = lSY(l) + i, b = lTY(l) + i, hh = Math.max(0, w - 2 * i), xm = (x0 + x1) / 2;
      l.el.setAttribute('d', `M${fx(x0)},${fx(a)}C${fx(xm)},${fx(a)} ${fx(xm)},${fx(b)} ${fx(x1)},${fx(b)}L${fx(x1)},${fx(b + hh)}C${fx(xm)},${fx(b + hh)} ${fx(xm)},${fx(a + hh)} ${fx(x0)},${fx(a + hh)}Z`);
    }
    let revealing = false;
    function render() {
      if (!W) return;
      const F = frontAt(t), shown = F < W;
      clipR.setAttribute('width', fx(F));
      clipR.setAttribute('height', H + 16);
      if (shown !== revealing) { revealing = shown; if (shown) gBands.setAttribute('clip-path', `url(#${cid})`); else gBands.removeAttribute('clip-path'); }
      if (dr < 1) all.setAttribute('opacity', fx(dr)); else all.removeAttribute('opacity');
      links.concat(ghosts.links).forEach(drawLink);
      // 이름표 높이: 노드의 가운데에 맞추되, 열 안에서 위아래 이름표가 겹치면 아래쪽을 밀어 내립니다(그래프 바닥을 넘으면 위로 올립니다).
      const lh = csz + 3, labY = new Map();
      cols.forEach((c, ci) => {
        const group = c.concat(ghosts.nodes.filter((g) => g.col === ci)).map((n) => ({ n, y: nY(n) + nH(n) / 2 })).sort((a, b) => a.y - b.y);
        group.forEach((g, k) => { if (k && g.y < group[k - 1].y + lh) g.y = group[k - 1].y + lh; });
        for (let k = group.length - 1; k >= 0; k--) { const lim = k === group.length - 1 ? H - lh / 2 : group[k + 1].y - lh; if (group[k].y > lim) group[k].y = lim; }
        group.forEach((g) => labY.set(g.n, g.y));
      });
      nodes.concat(ghosts.nodes).forEach((n) => {
        const x = gx(n.col), tin = timeAt(x), e = clamp((t - tin) / CNT), op = fx(clamp((t - tin + 40) / 200));
        const h = Math.max(2, nH(n)), y = nH(n) < 2 ? nY(n) + nH(n) / 2 - 1 : nY(n);
        n.el.setAttribute('x', fx(x));
        n.el.setAttribute('y', fx(y));
        n.el.setAttribute('width', NW);
        n.el.setAttribute('height', fx(h));
        n.el.setAttribute('rx', fx(Math.min(rm, NW / 2, h / 2)));
        const val = n.ghost ? n.v : n.sp ? n.sp.n.x : part(n.v, easeOut(e)), vt = valTxt(whole ? Math.round(val) : val);
        const first = n.col === 0, cap = n.cap == null ? Math.max(36, xs.length > 1 ? xs[1] - xs[0] - NW - 14 : 80) : n.cap, vw = textW(valTxt(n.v), 700, fam, csz);
        const nmt = fit(n.name, csz, cap - vw - 5);
        if (n.nmT !== nmt) { n.nmT = nmt; n.nm.textContent = nmt; }
        if (n.vlT !== vt) { n.vlT = vt; n.vl.textContent = vt; }
        n.tx.setAttribute('x', fx(first ? x - 6 : x + NW + 6));
        n.tx.setAttribute('y', fx(labY.get(n) + (csz === 14 ? 5 : 4)));
        if (!moving) { n.el.setAttribute('opacity', op); n.lg.setAttribute('opacity', op); }
      });
    }

    // 짚기: 노드나 띠를 짚으면 그 앞쪽 경로(거슬러 올라가는 모든 노드와 띠)와 뒤쪽 경로(따라 내려가는 모든 노드와 띠)가 켜지고 나머지는 옅어집니다.
    const walk = (n, side, ns, ls) => { if (ns.has(n)) return; ns.add(n); n[side].forEach((l) => { ls.add(l); walk(side === 'ins' ? l.s : l.t, side, ns, ls); }); };
    function trace(o) {
      const ns = new Set(), ls = new Set(), up = new Set(), down = new Set();
      if (o.ins) { walk(o, 'ins', up, ls); walk(o, 'outs', down, ls); } else { walk(o.s, 'ins', up, ls); walk(o.t, 'outs', down, ls); ls.add(o); }
      up.forEach((n) => ns.add(n));
      down.forEach((n) => ns.add(n));
      return { ns, ls };
    }
    function light(o) {
      const { ns, ls } = trace(o);
      svg.classList.add('is-hover');
      nodes.forEach((n) => { n.el.classList.toggle('is-lit', ns.has(n)); n.lg.classList.toggle('is-lit', ns.has(n)); n.el.classList.toggle('is-on', n === o); n.lg.classList.toggle('is-on', n === o); });
      links.forEach((l) => { l.el.classList.toggle('is-lit', ls.has(l)); l.el.classList.toggle('is-on', l === o); });
    }
    function unlight() {
      svg.classList.remove('is-hover');
      nodes.forEach((n) => { ['is-lit', 'is-on'].forEach((c) => { n.el.classList.remove(c); n.lg.classList.remove(c); }); });
      links.forEach((l) => { l.el.classList.remove('is-lit', 'is-on'); });
    }
    // 짚을 수 있는 곳의 순서: 노드(열마다 위에서 아래로)에 이어 띠(출발 노드의 열 · 높이 순서)
    let stops = [];
    function order() {
      const ns = nodes.slice().sort((a, b) => a.col - b.col || a.y - b.y), ls = links.slice().sort((a, b) => a.s.col - b.s.col || a.sy - b.sy || a.i - b.i);
      stops = ns.concat(ls);
      stops.forEach((o, k) => { o.si = k; });
    }

    // 재생: 화면에 보이고(inView) 마우스 · 포커스로 잠시 멈추지 않았을 때(holds)만 그어집니다. 카드가 페이지에서 빠지면 멈춥니다.
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, raf = 0, lastStamp = 0;
    const busy = () => playing && !holds.size;
    function advance(dt) {
      if (idle > 0) {
        idle = Math.max(0, idle - dt);
        const q = clamp(idle / DRAIN);
        dr = q * q * (3 - 2 * q);   // 끝의 DRAIN 동안 흐려집니다
        if (!idle) restart();
        return;
      }
      t = Math.min(TOTAL, t + dt);
      if (t >= TOTAL) { if (loop) idle = HOLD + DRAIN; else playing = false; }
    }
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { lastStamp = 0; return; }
      const dt = lastStamp ? Math.min(64, stamp - lastStamp) : 16;
      lastStamp = stamp;
      if (moving) stepMove(dt);   // 옮겨 가기는 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다
      else if (busy()) advance(dt);
      render();
      if (moving || busy()) raf = requestAnimationFrame(tick); else lastStamp = 0;
    }
    function kick() { if (!raf && inView && card.isConnected && (moving || busy())) raf = requestAnimationFrame(tick); }
    function restart() { if (moving) settle(); t = 0; dr = 1; idle = 0; }
    function play() { restart(); playing = true; lastStamp = 0; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') holds.add('hover'); });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) holds.add('focus'); });   // 키보드로 들어왔을 때만 멈춥니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });

    // 짚는 자리: 노드와 띠. 마우스는 요소 위에서 짚고, 키보드는 위아래로 차례로, 좌우로 흐름을 따라 옮깁니다.
    // 툴팁은 짚은 곳의 값을 되풀이하지 않습니다. 노드는 들어온 띠와 나간 띠를 값 · 상대 노드 · 몫으로, 띠는 값과 두 노드에서 차지하는 몫으로 적습니다.
    // 이름표는 늘 남기므로 툴팁은 노드의 값을 적지 않고, 이름표가 없는 띠의 값만 적습니다. 툴팁은 이름표가 있는 쪽의 반대쪽에 둡니다.
    // 띠의 툴팁은 열 사이에 뜨므로 노드의 이름표를 덮기 쉽습니다. 툴팁은 남겨 둔 이름표를 덮지 않는 자리를 고릅니다.
    // 짚은 경로의 이름표(is-lit)는 꼭 피하고, 흐려진 이름표는 가볍게 셉니다.
    const labRects = () => nodes.filter((n) => n.tx.textContent && n.tx.getAttribute('opacity') !== '0').map((n) => {
      const r = n.tx.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, weight: n.lg.classList.contains('is-lit') ? 1 : 0.15 };
    });
    const ctl = interact(plot,
      () => stops.length,
      (cx, cy) => {
        let n = document.elementFromPoint(cx, cy);
        while (n && n !== svg) { if (hit.has(n)) return hit.get(n).si; n = n.parentNode; }
        return -1;
      },
      (i) => {
        const o = stops[i], r = plot.getBoundingClientRect(), k2 = r.width / (W || 1);
        light(o);
        if (o.ins) {
          const rows = [];
          o.ins.slice().sort((a, b) => a.s.y - b.s.y).forEach((l) => rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `← ${l.s.name} · ${pct1(l.v / inn(o))}` }));
          o.outs.slice().sort((a, b) => a.t.y - b.t.y).forEach((l) => rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `→ ${l.t.name} · ${pct1(l.v / out(o))}` }));
          const tb = tipBody({ rows, note: tx(d, o.ins.length && o.outs.length ? '유입 · 유출의 몫' : o.ins.length ? '유입의 몫' : '유출의 몫') }, o.name);
          const first = o.col === 0, x = gx(o.col) + (first ? NW : 0);
          return { x: r.left + x * k2, y: r.top + (nY(o) + nH(o) / 2) * k2, side: first ? 'right' : 'left', label: o.name, value: tb.node, text: tb.text, avoid: labRects };
        }
        const rows = [{ tone: 'f1', box: true, value: pct1(o.v / out(o.s)), name: tx(d, '%s 유출 중', o.s.name) }];
        if (o.t.ins.length > 1) rows.push({ tone: 'f1', box: true, value: pct1(o.v / inn(o.t)), name: tx(d, '%s 유입 중', o.t.name) });
        const tb = tipBody({ value: show(f, o.v), big: true, rows }, `${o.s.name} → ${o.t.name}`);
        const mx = (gx(o.s.col) + NW + gx(o.t.col)) / 2;
        return { x: r.left + mx * k2, y: r.top + ((lSY(o) + lTY(o)) / 2 + lW(o) / 2) * k2, side: mx < W / 2 ? 'right' : 'left', label: `${o.s.name} → ${o.t.name}`, value: tb.node, text: tb.text, avoid: labRects };
      },
      unlight, true);
    plot.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const i = ctl.at(), right = e.key === 'ArrowRight';
      e.preventDefault();
      if (i < 0) { ctl.show(0); return; }
      const o = stops[i];
      let to = null;
      if (o.ins) {
        const list = right ? o.outs : o.ins;
        if (list.length) { const big = list.reduce((a, b) => (b.v > a.v ? b : a)); to = right ? big.t : big.s; }
      } else to = right ? o.t : o.s;
      if (to) ctl.show(to.si);
    });

    place(1);   // 크기를 알기 전에도 노드의 순서와 짚을 곳은 정해 둡니다
    order();
    if (live) t = TOTAL;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, (w, h) => { layout(w, h); order(); if (live && !moving) { t = TOTAL; render(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보일 때 그어집니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && moving) settle();   // 화면 밖에서는 다 옮겨 간 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
