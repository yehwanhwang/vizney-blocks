  // Sankey Trace: 여러 단계를 지나는 흐름을, 단계(열)마다 쌓은 노드와 노드 사이를 잇는 띠(폭이 값)로 그리는 생키 다이어그램입니다
  // (예: 판매 채널 → 카테고리 → 쓰임). 이 카드의 주인공은 짚은 요소입니다: 짚은 노드의 왼쪽은 그 노드로 들어온 것(무엇으로 이루어졌는지), 오른쪽은 그 노드에서 나간 것(어디로 갔는지)입니다.
  // 짚은 노드와 바로 이어진 띠만 첫째 색으로 켜고, 이어진 노드의 이름표는 그 띠의 값과 몫으로 바꿉니다(왼쪽은 짚은 노드에 들어온 것 가운데 몫, 오른쪽은 나간 것 가운데 몫).
  // 값과 몫을 그림에 바로 적으므로 툴팁을 열지 않아도 읽힙니다. 두 단계 건너의 흐름은 켜지 않습니다. 띠의 합만으로는 알 수 없는 값을 어림해서 그리지 않기 위해서입니다.
  // 움직임(Trace): 짚으면 띠가 왼쪽에서 짚은 노드로 흘러들어오고, 노드에서 잠깐 멎은 뒤 오른쪽으로 흘러 나갑니다. '들어와서 나간다'는 순서 그대로입니다.
  // 데이터는 띠(links: 출발 → 도착, 값)로 받습니다. 노드와 열은 카드가 정합니다: 열은 가장 긴 경로를 따라 정하고(출발만 있는 노드가 첫 열), 노드의 크기는 들어온 값과 나간 값 가운데 큰 쪽입니다.
  // 같은 열의 노드는 처음 나온 순서대로 위에서 아래로 놓고, 높이는 연결된 노드의 가운데로 끌어당긴 뒤 겹치지 않게 벌립니다. 띠의 폭은 모든 열이 같은 눈금입니다.
  // 고르기 전에는 들어오는 띠와 나가는 띠가 모두 있는 노드를 차례로(열마다 위에서 아래로) 짚어 보입니다. 전체 장면은 색 없이 회색 띠뿐이라, 이 카드가 무엇을 보여 주는지가 짚어야 보이기 때문입니다. 그런 노드가 없으면 모든 노드를 돕니다.
  // 마우스를 올리거나 키보드로 들어오면 멈추고, 보는 사람이 누른 곳이 있으면 돌지 않습니다. 머물던 곳을 풀면(다시 누르기 · Esc) 전체 장면으로 돌아갔다가 6초 뒤부터 다시 돕니다. 화면 밖에서는 멈춥니다.
  // tour를 false로 적으면 돌지 않고 전체 장면에 멈춥니다. focus(노드의 이름)를 적으면 그 노드를 짚은 장면에서 시작하고 돌지 않습니다.
  // 노드 · 이름표 · 띠에 마우스를 올린 곳은 잠깐, 누른 곳(키보드는 Enter)은 머물고, 머물던 곳을 다시 누르거나 Esc를 누르면 전체 장면으로 돌아갑니다. 띠를 짚으면 그 띠 하나와 양 끝 노드에서의 몫을 보입니다.
  // 화면에 들어올 때는 띠가 왼쪽에서 오른쪽으로 한 번 그어집니다. 그어지는 동안 마우스를 올리거나 키보드로 들어오면 멈추지 않고 곧바로 다 그어집니다(덜 그어진 장면에서는 짚어도 읽을 것이 없습니다). 다시 보기 단추로 되풀이합니다.
  // 값과 몫은 이름표에 적으므로 툴팁은 띄우지 않습니다. 자리가 좁아 이름표를 줄이거나 적지 못한 노드가 있을 때만, 그 이름 · 값 · 몫을 그래프 아래(자리가 없으면 위)에 적어 그림을 덮지 않습니다.
  // 위아래 화살표는 노드(열마다 위에서 아래로)에 이어 띠를 차례로 짚고, 좌우 화살표는 노드에서 가장 큰 띠를 따라 이웃 열의 노드로, 띠에서 출발 · 도착 노드로 옮깁니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 긋지 않고, 노드와 띠가 있던 자리와 폭에서 새 값으로 옮겨 가며(Move) 짚은 곳은 이어 갑니다.
  // 같은 이름의 노드, 같은 출발 · 도착의 띠가 같은 그림이고, 새 것은 제자리에서 나타나며 빠진 것은 흐려집니다. 열의 수나 카드 크기가 달라지면 바로 그립니다.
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
    const TOTALV = cols[0].reduce((a, n) => a + n.v, 0) || 1;
    const whole = links.every((l) => Number.isInteger(l.v));
    const pct1 = (r) => `${num(r * 100, 1)}%`;
    const pct0 = (r) => (r > 0 && r < 0.005 ? '<1%' : `${Math.round(r * 100)}%`);   // 이름표의 몫은 정수로 짧게 적습니다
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

    // 그림(아래부터): 띠(회색) · 짚은 띠(첫째 색) · 노드 · 이름표. 띠는 드러나는 동안 왼쪽에서 오른쪽으로 열리는 창(clipPath)으로 가립니다.
    const cid = `vzb-sk${Math.random().toString(36).slice(2, 8)}`;
    const defs = svgEl('defs', {}), clip = svgEl('clipPath', { id: cid }), clipR = svgEl('rect', { x: -2, y: -8 }), clipT = svgEl('clipPath', { id: `${cid}t` }), clipS = svgEl('rect', { x: -2, y: -8 });
    clip.append(clipR);
    clipT.append(clipS);
    defs.append(clip, clipT);
    const all = svgEl('g', {}), gRest = svgEl('g', {}), gLit = svgEl('g', { class: 'vzb-sk-trace', 'clip-path': `url(#${cid}t)` }), gNodes = svgEl('g', {}), gLabs = svgEl('g', {});
    all.append(gRest, gLit, gNodes, gLabs);
    svg.append(defs, all);
    const hit = new Map();   // 눈에 보이는 요소 → 짚을 대상(노드 또는 띠)
    const SP = (x) => ({ x, v: 0 });
    const makeLink = (l) => {
      l.el = svgEl('path', {});
      l.cls = '';
      gRest.append(l.el);
      if (l.ghost) return;
      hit.set(l.el, l);
      l.lit = { el: svgEl('path', {}), cls: '' };   // 짚었을 때 그 위에 켜는 겹
      gLit.append(l.lit.el);
      l.on = false;
    };
    const makeNode = (n) => {
      n.el = svgEl('rect', { class: 'vzb-sk-node' });
      n.lg = svgEl('g', { class: 'vzb-sk-lg' });
      n.tx = svgText(0, 0, '', 'vzb-sk-lab', n.col === 0 ? 'end' : 'start');
      n.nm = svgEl('tspan', { class: 'vzb-sk-nm' });
      n.vl = svgEl('tspan', { class: 'vzb-sk-val' });
      n.sh = svgEl('tspan', { class: 'vzb-sk-sh' });
      n.hr = svgEl('rect', { class: 'vzb-sk-hit' });   // 이름표의 손 닿는 자리: 글자 사이의 틈에서도 짚이게 글 뒤에 깝니다
      n.tx.append(n.nm, n.vl, n.sh);
      n.lg.append(n.hr, n.tx);
      gNodes.append(n.el);
      gLabs.append(n.lg);
      if (n.ghost) return;
      hit.set(n.el, n);
      hit.set(n.lg, n);
      n.lab = null;
    };
    links.forEach(makeLink);
    nodes.forEach(makeNode);
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    const fit = (s, size, maxW) => {
      if (maxW <= 0) return '';
      if (textW(s, 400, fam, size) <= maxW) return s;
      let lo = 0, hi = s.length;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (textW(`${s.slice(0, m)}…`, 400, fam, size) <= maxW) lo = m; else hi = m - 1; }
      return lo ? `${s.slice(0, lo)}…` : '';
    };

    // 자리 잡기. 노드 사이의 틈(PAD)은 그래프 높이의 12%(가운데 열의 이름표가 들어갈 만큼은 늘 둡니다), 띠가 차지하는 높이는 가장 큰 열이라도 그래프의 72%까지입니다.
    // 띠가 높이를 다 채우면 휘는 모양이 보이지 않고 벽처럼 읽히기 때문입니다. 열마다 가운데에 쌓은 뒤 연결된 노드의 가운데로 끌어당기며 겹치지 않게 벌립니다.
    const FILL = 0.72, sum = (c) => c.reduce((a, n) => a + n.v, 0);
    let W = 0, H = 0, ky = 1, NW = 6, PAD = 28, TOP = 0, csz = 14, lh = 17, rm = 3, xs = [], tight = false;
    function place(h) {
      TOP = C > 2 ? lh + 6 : 0;   // 가운데 열의 맨 위 노드는 그 위에 이름표를 적습니다
      const avail = Math.max(1, h - TOP);
      PAD = Math.max(C > 2 ? lh + 12 : 12, Math.min(48, avail * 0.12));
      let k = Infinity;
      cols.forEach((c) => { k = Math.min(k, (avail - PAD * (c.length - 1)) / sum(c)); });
      ky = Math.max(1e-12, Math.min(k, (avail * FILL) / Math.max(...cols.map(sum))));
      cols.forEach((c) => {
        let y = TOP + (avail - sum(c) * ky - PAD * (c.length - 1)) / 2;
        c.forEach((n) => { n.h = n.v * ky; n.y = y; y += n.h + PAD; });
      });
      const spread = (c) => {
        let y = TOP;
        c.forEach((n) => { if (n.y < y) n.y = y; y = n.y + n.h + PAD; });
        let b = h;
        for (let i = c.length - 1; i >= 0; i--) { const n = c[i]; if (n.y + n.h > b) n.y = b - n.h; b = n.y - PAD; }
      };
      const pull = (c, side) => {
        c.forEach((n) => {
          const list = n[side];
          if (!list.length) return;
          let sw2 = 0, s = 0;
          list.forEach((l) => { const o = side === 'ins' ? l.s : l.t; s += (o.y + o.h / 2) * l.v; sw2 += l.v; });
          n.y += (s / sw2 - (n.y + n.h / 2)) * 0.7;
        });
        spread(c);
      };
      for (let it = 0; it < 6; it++) {
        for (let c = 1; c < C; c++) pull(cols[c], 'ins');
        for (let c = C - 2; c >= 0; c--) pull(cols[c], 'outs');
      }
      // 노드 안에서 띠를 쌓는 차례: 맞은편 노드의 높이 순서(띠끼리 덜 엇갈립니다).
      nodes.forEach((n) => {
        n.outO = n.outs.slice().sort((a, b) => a.t.y - b.t.y || a.i - b.i);
        n.inO = n.ins.slice().sort((a, b) => a.s.y - b.s.y || a.i - b.i);
      });
    }
    // 갈 자리(g…): 노드의 자리와 높이, 띠의 출발 · 도착 높이와 폭.
    function goals() {
      nodes.forEach((n) => {
        n.gy = n.y; n.gh = n.v * ky;
        let y = n.y;
        n.outO.forEach((l) => { l.gys = y; y += l.v * ky; });
        y = n.y;
        n.inO.forEach((l) => { l.gyt = y; y += l.v * ky; });
      });
      links.forEach((l) => { l.gw = l.v * ky; });
    }
    // 스프링(데이터가 바뀌어 옮겨 갈 때): 노드는 자리 · 높이(y · h), 띠는 출발 · 도착 높이와 폭(ys · yt · w), 열은 가로 자리.
    const NK = ['y', 'h'], LK = ['ys', 'yt', 'w'];
    const [MK, MC] = motion(card).pair('move'), FADE = motion(card).ms('fade');
    let from = before(card), moving = false, ghosts = [], cxs = [], m0 = 0;
    function snap() {
      nodes.forEach((n) => { n.q = {}; NK.forEach((k) => { n.q[k] = SP(n[`g${k}`]); }); });
      links.forEach((l) => { l.q = {}; LK.forEach((k) => { l.q[k] = SP(l[`g${k}`]); }); });
      cxs = xs.map(SP);
    }
    const gx = (c) => (cxs[c] ? cxs[c].x : xs[c]);

    // 시간표(밀리초): 띠가 그어지기 시작하는 때 T0, 앞머리가 왼쪽 끝에서 오른쪽 끝까지 가는 시간 FLOW(처음 20%는 빨라지고 그다음은 같은 빠르기).
    // 짚었을 때: 띠가 열 하나의 간격을 건너는 시간 GAP, 짚은 노드에서 멎는 시간 STAY(들어온 것과 나간 것을 끊어 보입니다).
    const T0 = motion(card).ms('lead'), FLOW = Math.max(900, Math.min(1500, 500 + 150 * C)), GAP = 360, STAY = 140, HOLD = motion(card).ms('rest');
    const ACC = 0.2, VK = 1 / (1 - ACC / 2);
    const frontP = (p) => (p < ACC ? (0.5 * VK * p * p) / ACC : VK * (p - ACC / 2));
    const frontAt = (tt) => (W + 4) * Math.min(1, frontP(clamp((tt - T0) / FLOW)));
    const timeAt = (x) => { const q = clamp(x / (W || 1)), p = q < 0.5 * VK * ACC ? Math.sqrt((2 * ACC * q) / VK) : q / VK + ACC / 2; return T0 + p * FLOW; };
    const TOTAL = T0 + FLOW + 240;
    let t = 0, sw = null;   // sw: 짚은 띠를 긋는 중이면 { t0, pts: [[때, 앞머리의 x]…] }
    const ease = (u) => 1 - (1 - u) * (1 - u);
    function sweepAt() {
      if (!sw) return W + 4;
      const now = performance.now() - sw.t0, p = sw.pts;
      for (let i = 1; i < p.length; i++) if (now < p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * ease((now - p[i - 1][0]) / Math.max(1, p[i][0] - p[i - 1][0]));
      return W + 4;
    }

    // 이름표의 자리와 글: 첫 열은 노드 왼쪽, 마지막 열은 노드 오른쪽에 노드 가운데 높이로, 가운데 열은 노드 바로 위에 적습니다. 글은 '이름 값'이고, 짚은 노드와 이어진 노드는 '이름 값 · 몫'입니다.
    // 자리가 모자라면 한 줄 → 두 줄(이름 / 값 · 몫, 첫 열과 마지막 열만) → 값과 몫만 → 적지 않음으로 줄입니다(줄이거나 적지 않은 것은 툴팁과 표에 남습니다). 자리는 몫까지 적을 때의 폭으로 잡습니다.
    // 이름표의 자리는 그 노드가 적을 수 있는 가장 넓은 값(노드의 값과, 이어진 띠의 값)에 맞춰 잡습니다. 짚었을 때 띠의 값이 더 길어 몫이 잘리지 않게 하기 위해서입니다.
    const nmW = (n) => textW(n.name, 700, fam, csz), vW = (v) => textW(valTxt(whole ? Math.round(v) : v), 700, fam, csz), vlW = (n) => Math.max(vW(n.v), ...n.ins.map((l) => vW(l.v)), ...n.outs.map((l) => vW(l.v)));
    // 노드마다 지금 적을 글(L)을 정합니다: 자리에 드는 가장 넉넉한 꼴을 고릅니다.
    // 한 줄(이름 값 · 몫) → 두 줄(이름 / 값 · 몫) → 두 줄(이름 / 값) → 값 · 몫 → 값 → 적지 않음. 두 줄은 첫 열과 마지막 열만 씁니다. 이름이나 몫을 적지 못한 노드(cut)는 툴팁이 대신 적습니다.
    function relabel() {
      nodes.forEach((n) => {
        const lab = atO ? n.lab : null, v = lab ? lab.v : n.v, vt = valTxt(whole ? Math.round(v) : v), st = lab ? ` · ${pct0(lab.share)}` : '';
        const cap = n.cap == null ? 1e9 : n.cap, edge = n.col === 0 || n.col === C - 1, wN = nmW(n), wV = textW(vt, 700, fam, csz), wS = st ? textW(st, 400, fam, csz) : 0;
        const L = wN + 5 + wV + wS <= cap ? { nm: n.name, vl: vt, sh: st } : edge && wV + wS <= cap ? { nm: fit(n.name, csz, cap), vl: vt, sh: st, two: true } : edge && wV <= cap ? { nm: fit(n.name, csz, cap), vl: vt, sh: '', two: true }
          : wV + wS <= cap ? { nm: '', vl: vt, sh: st } : wV <= cap ? { nm: '', vl: vt, sh: '' } : { nm: '', vl: '', sh: '' };
        L.cut = !L.nm || (!!st && !L.sh);
        const wSh = L.sh ? wS : 0, wNm = L.nm ? textW(L.nm, n === atO ? 700 : 400, fam, csz) : 0;
        L.w = !L.vl ? 0 : L.two ? Math.max(wNm, wV + wSh) : (wNm ? wNm + 5 : 0) + wV + wSh;
        n.L = L;
      });
    }
    function layout(w, h) {
      W = w; H = h;
      rm = Math.min(len(card, 'radius-mark', 3), 3);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      tight = w < 560;
      svg.classList.toggle('is-tight', tight);
      csz = tight ? 12 : 14;
      lh = csz + 3;
      NW = tight ? 4 : 6;
      place(h);
      const shW = textW(' · 100%', 400, fam, csz);
      const wide = (c) => Math.max(0, ...cols[c].map((n) => (tight ? Math.max(nmW(n), vlW(n) + shW) : nmW(n) + 5 + vlW(n) + shW)));
      const Lm = Math.min(wide(0) + 12, w * 0.3), Rm = C > 1 ? Math.min(wide(C - 1) + 12, w * 0.3) : 0;
      const gap = C > 1 ? (w - Lm - Rm - NW) / (C - 1) : 0;
      xs = Array.from({ length: C }, (_, c) => Lm + c * gap);
      nodes.forEach((n) => { n.cap = n.col === 0 ? Lm - 10 : n.col === C - 1 ? Rm - 10 : gap - 14; });
      relabel();
      goals();
      if (from) { begin(from); from = null; } else if (moving) settle(); else snap();
      order();
      render();
      kick();
    }
    // 앞 장면에서 시작합니다(데이터가 바뀌어 다시 그린 카드). 같은 이름의 노드, 같은 출발 · 도착의 띠가 같은 그림입니다.
    function begin(prev) {
      snap();
      if (!prev || !prev.inView || prev.W !== W || prev.H !== H || prev.C !== C || !Array.isArray(prev.nodes) || !Array.isArray(prev.links)) return;
      const pn = new Map(prev.nodes.map((q) => [q.name, q])), pl = new Map(prev.links.map((q) => [q.key, q]));
      if (nodes.some((n) => { const q = pn.get(n.name); return q && q.col !== n.col; })) return;
      nodes.forEach((n) => {
        const q = pn.get(n.name);
        pn.delete(n.name);
        n.o0 = q ? q.o : 0;
        if (q) NK.forEach((k) => { n.q[k] = { x: q[k], v: q[`${k}v`] || 0 }; });
      });
      links.forEach((l) => {
        const q = pl.get(l.key);
        pl.delete(l.key);
        l.o0 = q ? q.o : 0;
        if (q) LK.forEach((k) => { l.q[k] = { x: q[k], v: q[`${k}v`] || 0 }; });
      });
      // 빠진 것은 있던 자리에 그대로 그려 두고 흐려지게 합니다.
      pn.forEach((q) => {
        if (!(q.o > 0.01)) return;
        const g = { ghost: true, name: q.name, col: q.col, o0: q.o, label: q.label, q: {} };
        NK.forEach((k) => { g.q[k] = SP(q[k]); });
        makeNode(g);
        ghosts.push(g);
      });
      pl.forEach((q) => {
        if (!(q.o > 0.01)) return;
        const g = { ghost: true, link: true, s0: q.sc, t0: q.tc, o0: q.o, q: {} };
        LK.forEach((k) => { g.q[k] = SP(q[k]); });
        makeLink(g);
        ghosts.push(g);
      });
      if (Array.isArray(prev.xs) && prev.xs.length === C) cxs = prev.xs.map((x, c) => ({ x, v: (prev.xv || [])[c] || 0 }));
      moving = true;
      m0 = performance.now();
      playing = false;
      t = TOTAL;
    }
    const fadeK = () => clamp((performance.now() - m0) / FADE);
    const oOf = (o, k) => (o.ghost ? o.o0 * (1 - k) : o.o0 + (1 - o.o0) * k);
    // 스프링을 dt만큼 옮기고, 모두 제자리에 닿고 다 나타나거나 사라졌으면 끝냅니다.
    function stepMove(dt) {
      let more = false;
      const go = (sp, to) => { springTo(sp, to, MK, MC, dt); if (Math.abs(sp.x - to) > 0.1 || Math.abs(sp.v) > 2) more = true; else { sp.x = to; sp.v = 0; } };
      nodes.forEach((n) => NK.forEach((k) => go(n.q[k], n[`g${k}`])));
      links.forEach((l) => LK.forEach((k) => go(l.q[k], l[`g${k}`])));
      cxs.forEach((sp, c) => go(sp, xs[c]));
      if (fadeK() < 1) more = true;
      if (!more) settle();
    }
    // 다 옮겨 갔습니다: 갈 자리에 그대로 놓고, 사라지던 것을 걷어 내 처음부터 그린 장면과 같게 합니다.
    function settle() {
      moving = false;
      snap();
      nodes.forEach((n) => { n.o0 = 1; });
      links.forEach((l) => { l.o0 = 1; });
      ghosts.forEach((g) => { if (g.link) g.el.remove(); else { g.el.remove(); g.lg.remove(); } });
      ghosts = [];
    }

    // 지금 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 그리는 중이면 앞머리가 닿은 만큼만 나타난 것으로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const k = moving ? fadeK() : 1, done = t >= TOTAL || moving, F = frontAt(t);
      const pack = (o, keys) => { const q = {}; keys.forEach((key) => { q[key] = o.q[key].x; q[`${key}v`] = o.q[key].v; }); return q; };
      return {
        inView, W, H, C, tour: tourO ? tourO.name : null, xs: xs.map((_, c) => gx(c)), xv: xs.map((_, c) => (cxs[c] ? cxs[c].v : 0)),
        nodes: nodes.map((n) => Object.assign(pack(n, NK), { name: n.name, col: n.col, label: n.tx.textContent, o: moving && n.o0 < 1 ? oOf(n, k) : done ? 1 : clamp((t - timeAt(xs[n.col]) + 40) / 200) })),
        links: links.map((l) => Object.assign(pack(l, LK), { key: l.key, sc: l.s.col, tc: l.t.col, o: moving && l.o0 < 1 ? oOf(l, k) : done ? 1 : clamp((F - xs[l.s.col] - NW) / Math.max(1, xs[l.t.col] - xs[l.s.col] - NW)) })),
      };
    });

    // 그리기. 띠는 두 노드를 S자로 잇는 면이고, 위아래를 0.75px씩 줄여 이웃한 띠 사이에 바탕색 틈을 둡니다.
    // 4px보다 가는 띠는 면이 아니라 가운데 선(굵기가 값)으로 그어, 가파르게 휘는 자리에서도 굵기가 그대로입니다.
    const curve = (x0, x1, a, b) => { const xm = (x0 + x1) / 2; return `M${fx(x0)},${fx(a)}C${fx(xm)},${fx(a)} ${fx(xm)},${fx(b)} ${fx(x1)},${fx(b)}`; };
    function shape(o, base, x0, x1, a, b, w) {
      const line = w < 4, cls = `${base}${line ? ' is-line' : ''}`;
      if (o.cls !== cls) { o.cls = cls; o.el.setAttribute('class', cls); }
      if (!(w > 0.2)) { o.el.setAttribute('d', ''); return; }
      if (line) { o.el.setAttribute('d', curve(x0, x1, a + w / 2, b + w / 2)); o.el.setAttribute('stroke-width', fx(Math.max(1.25, w))); return; }
      const xm = (x0 + x1) / 2;
      o.el.setAttribute('d', `${curve(x0, x1, a, b)}L${fx(x1)},${fx(b + w)}C${fx(xm)},${fx(b + w)} ${fx(xm)},${fx(a + w)} ${fx(x0)},${fx(a + w)}Z`);
      o.el.removeAttribute('stroke-width');
    }
    function drawLink(l) {
      const sp = l.q, x0 = gx(l.ghost ? l.s0 : l.s.col) + NW, x1 = gx(l.ghost ? l.t0 : l.t.col);
      const w = sp.w.x, i = w > 2.5 ? 0.75 : 0, hh = w - 2 * i;
      shape(l, 'vzb-sk-band', x0, x1, sp.ys.x + i, sp.yt.x + i, hh);
      if (l.ghost) return;
      if (l.on) shape(l.lit, 'vzb-sk-lit', x0, x1, sp.ys.x + i, sp.yt.x + i, hh);
      else if (l.lit.cls !== '-') { l.lit.cls = '-'; l.lit.el.setAttribute('d', ''); }
    }
    let revealing = false;
    function render() {
      if (!W) return;
      const F = frontAt(t), shown = F < W + 4, k = moving ? fadeK() : 1;
      clipR.setAttribute('width', fx(F));
      clipR.setAttribute('height', H + 16);
      clipS.setAttribute('width', fx(Math.min(F, sweepAt())));
      clipS.setAttribute('height', H + 16);
      if (shown !== revealing) { revealing = shown; if (shown) gRest.setAttribute('clip-path', `url(#${cid})`); else gRest.removeAttribute('clip-path'); }
      links.concat(ghosts.filter((g) => g.link)).forEach((l) => {
        drawLink(l);
        if (moving && (l.ghost || l.o0 < 1)) l.el.setAttribute('opacity', fx(oOf(l, k))); else l.el.removeAttribute('opacity');
      });
      // 첫 열과 마지막 열의 이름표: 노드의 가운데에 맞추되, 위아래 이름표가 겹치면 아래쪽을 밀어 내립니다(그래프 바닥을 넘으면 위로 올립니다).
      const labY = new Map(), lines = (n) => (n.L.two ? 2 : n.L.vl ? 1 : 0);
      (C > 1 ? [0, C - 1] : [0]).forEach((ci) => {
        const group = cols[ci].map((n) => ({ n, y: n.q.y.x + n.q.h.x / 2, h: lines(n) * lh })).sort((a, b) => a.y - b.y);
        group.forEach((g, j) => { if (j) { const lim = group[j - 1].y + (group[j - 1].h + g.h) / 2; if (g.y < lim) g.y = lim; } });
        for (let j = group.length - 1; j >= 0; j--) { const lim = j === group.length - 1 ? H - group[j].h / 2 : group[j + 1].y - (group[j + 1].h + group[j].h) / 2; if (group[j].y > lim) group[j].y = lim; }
        group.forEach((g) => labY.set(g.n, g.y));
      });
      const base = csz === 14 ? 5 : 4;
      nodes.concat(ghosts.filter((g) => !g.link)).forEach((n) => {
        const x = gx(n.col), y = n.q.y.x, hh = Math.max(2, n.q.h.x), y0 = n.q.h.x < 2 ? y + n.q.h.x / 2 - 1 : y;
        n.el.setAttribute('x', fx(x));
        n.el.setAttribute('y', fx(y0));
        n.el.setAttribute('width', NW);
        n.el.setAttribute('height', fx(hh));
        n.el.setAttribute('rx', fx(Math.min(rm, NW / 2, hh / 2)));
        const op = n.ghost ? fx(oOf(n, k)) : moving && n.o0 < 1 ? fx(oOf(n, k)) : fx(clamp((t - timeAt(x) + 40) / 200));
        n.el.setAttribute('opacity', op);
        n.lg.setAttribute('opacity', op);
        if (n.ghost) {
          if (n.tx.textContent !== (n.label || '')) { n.nm.textContent = n.label || ''; n.vl.textContent = ''; n.sh.textContent = ''; }
          n.tx.setAttribute('x', fx(n.col === 0 ? x - 8 : x + NW + 8));
          n.tx.setAttribute('y', fx(y + n.q.h.x / 2 + base));
          return;
        }
        // 글: 짚은 노드와 이어진 노드는 그 띠의 값과 몫을, 그 밖에는 노드의 값을 적습니다(relabel). 다른 대상의 값이라 세지 않고 바로 적습니다.
        const L = n.L, two = !!L.two, nmt = L.nm, vtt = L.vl, sht = L.sh;
        if (n.nmT !== nmt) { n.nmT = nmt; n.nm.textContent = nmt; }
        if (n.vlT !== vtt) { n.vlT = vtt; n.vl.textContent = vtt; }
        if (n.shT !== sht) { n.shT = sht; n.sh.textContent = sht; }
        const edge = n.col === 0 || n.col === C - 1, lx = fx(n.col === 0 ? x - 8 : edge ? x + NW + 8 : x);
        const ly = edge ? labY.get(n) + base - (two ? lh / 2 : 0) : y0 - 7;
        n.tx.setAttribute('x', lx);
        n.tx.setAttribute('y', fx(ly));
        if (two) { n.vl.setAttribute('x', lx); n.vl.setAttribute('dy', lh); n.vl.removeAttribute('dx'); }
        else { n.vl.removeAttribute('x'); n.vl.removeAttribute('dy'); n.vl.setAttribute('dx', nmt ? 5 : 0); }
        n.hr.setAttribute('x', fx((n.col === 0 ? +lx - L.w : +lx) - 4));
        n.hr.setAttribute('y', fx(ly - csz - 1));
        n.hr.setAttribute('width', fx(L.w ? L.w + 8 : 0));
        n.hr.setAttribute('height', fx(L.w ? (two ? 2 : 1) * lh + 4 : 0));
      });
    }

    // 짚기: 노드를 짚으면 그 노드로 들어온 띠와 나간 띠를, 띠를 짚으면 그 띠 하나를 켭니다. 이어진 노드에는 그 띠의 값과 몫을 적습니다
    // (노드를 짚었을 때: 들어온 쪽은 짚은 노드에 들어온 것 가운데 몫, 나간 쪽은 나간 것 가운데 몫. 띠를 짚었을 때: 출발 노드에서 나간 것 가운데 몫, 도착 노드에 들어온 것 가운데 몫).
    // pinO는 보는 사람이 누른 곳, tourO는 고르기 전에 카드가 차례로 짚는 곳입니다. 마우스가 벗어나면 누른 곳으로, 없으면 차례로 짚던 곳으로 돌아갑니다.
    const TOUR = d.tour !== false;
    let atO = null, pinO = null, tourO = null, quiet = 0, nextAt = 0;
    const rest = () => pinO || tourO;
    const touch = () => { tourO = null; quiet = performance.now() + 6000; };
    function setTrace(o, quick) {
      o = o || null;
      if (o === atO) return;
      atO = o;
      nodes.forEach((n) => { n.lab = null; });
      // 전체 장면으로 돌아갈 때는 켜져 있던 띠를 그대로 두고 흐려지게 합니다(Fade). 새로 짚으면 그 띠로 바꿉니다.
      if (o) {
        links.forEach((l) => { l.on = false; });
        if (o.ins) {
          o.ins.forEach((l) => { l.on = true; l.s.lab = { v: l.v, share: l.v / inn(o) }; });
          o.outs.forEach((l) => { l.on = true; l.t.lab = { v: l.v, share: l.v / out(o) }; });
        } else { o.on = true; o.s.lab = { v: o.v, share: o.v / out(o.s) }; o.t.lab = { v: o.v, share: o.v / inn(o.t) }; }
      }
      nodes.forEach((n) => { const lit = !!n.lab, on = n === o; n.el.classList.toggle('is-lit', lit || on); n.lg.classList.toggle('is-lit', lit || on); n.lg.classList.toggle('is-on', on); });
      svg.classList.toggle('is-trace', !!o);
      relabel();
      // 긋기: 들어오는 띠가 짚은 노드에 닿고, 잠깐 멎은 뒤, 나가는 띠가 뻗습니다. 열 하나의 간격을 GAP 동안 건넙니다.
      sw = null;
      if (o && W && inView && !quick) {
        const lit = links.filter((l) => l.on), xa = Math.min(...lit.map((l) => xs[l.s.col])), xb = Math.max(...lit.map((l) => xs[l.t.col])) + NW, per = GAP / Math.max(1, xs[1] - xs[0] || W);
        const pts = [[0, xa]];
        let at = 0;
        if (o.ins && o.ins.length && o.outs.length) { const xn = xs[o.col]; at += (xn - xa) * per; pts.push([at, xn]); at += STAY; pts.push([at, xn + NW]); }
        at += (xb - pts[pts.length - 1][1]) * per;
        pts.push([at, xb]);
        sw = { t0: performance.now(), pts, dur: at };
      }
      if (!W) return;
      render();
      kick();
    }
    const keyOf = (o) => (!o ? null : o.ins ? o.name : [o.s.name, o.t.name]);
    const findO = (k) => (k == null ? null : Array.isArray(k) ? byKey.get(`${k[0]}\u0001${k[1]}`) || null : byName.get(String(k)) || null);
    const setPin = (o) => { pinO = o || null; card.setAttribute('data-vzb-focus', JSON.stringify(keyOf(pinO))); };

    // 짚을 수 있는 곳의 순서: 노드(열마다 위에서 아래로), 그다음 띠(출발 열, 출발 높이 순서).
    let stops = [];
    function order() {
      const ns = nodes.slice().sort((a, b) => a.col - b.col || a.y - b.y), ls = links.slice().sort((a, b) => a.s.col - b.s.col || (a.gys ?? 0) - (b.gys ?? 0) || a.i - b.i);
      stops = ns.concat(ls);
      stops.forEach((o, j) => { o.si = j; });
    }

    // 재생: 화면에 보일 때(inView)만 그어집니다. 그어지는 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 곧바로 다 그어집니다. 카드가 페이지에서 빠지면 멈춥니다.
    const holds = new Set();
    let playing = false, seen = false, inView = false, raf = 0, lastStamp = 0;
    const busy = () => playing;
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { lastStamp = 0; return; }
      const dt = lastStamp ? Math.min(64, stamp - lastStamp) : 16;
      lastStamp = stamp;
      if (moving) stepMove(dt);   // 옮겨 가기와 짚기는 데이터 · 조작에 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다
      if (busy()) { t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1));   // 그어지는 동안 마우스 · 포커스가 들어오면 멈추지 않고 곧바로 다 긋습니다
         if (t >= TOTAL) { playing = false; quiet = Math.max(quiet, performance.now() + 600); if (holds.size) requestAnimationFrame(() => again(plot)); } }
      if (sw && performance.now() - sw.t0 >= sw.dur) sw = null;
      render();
      if (moving || busy() || sw) raf = requestAnimationFrame(tick); else lastStamp = 0;
    }
    function kick() { if (!raf && inView && card.isConnected && (moving || busy() || sw)) raf = requestAnimationFrame(tick); }
    function play() { if (moving) settle(); t = 0; playing = true; lastStamp = 0; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') holds.add('hover'); });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) holds.add('focus'); });   // 키보드로 들어왔을 때만 멈춥니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });

    // 툴팁: 값과 몫은 이름표에 적으므로 띄우지 않습니다. 이름표를 줄였거나 적지 못한 노드가 있을 때만 그 이름 · 값 · 몫을 적고, 그래프 아래(자리가 없으면 위)에 두어 그림을 덮지 않습니다.
    const tipPlace = () => { const r = plot.getBoundingClientRect(); return [{ left: r.left, right: r.right, top: r.top, bottom: r.bottom }]; };
    const short = (n) => n.L.cut;
    const ctl = interact(plot,
      () => stops.length,
      (cx, cy) => {
        let n = document.elementFromPoint(cx, cy);
        while (n && n !== svg) { if (hit.has(n)) return hit.get(n).si; n = n.parentNode; }
        return -1;
      },
      (i) => {
        const o = stops[i], r = plot.getBoundingClientRect(), k2 = r.width / (W || 1), rows = [];
        nextAt = performance.now() + HOLD;   // 잠깐 짚는 동안에는 차례로 짚던 곳을 그대로 둡니다
        setTrace(o);
        if (o.ins) {
          o.ins.slice().sort((a, b) => a.s.y - b.s.y).forEach((l) => { if (short(l.s)) rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `← ${l.s.name} · ${pct0(l.v / inn(o))}` }); });
          o.outs.slice().sort((a, b) => a.t.y - b.t.y).forEach((l) => { if (short(l.t)) rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `→ ${l.t.name} · ${pct0(l.v / out(o))}` }); });
          const title = tx(d, '%1 · 전체의 %2', o.name, pct1(o.v / TOTALV));
          const tb = tipBody({ rows }, title);
          return { tip: rows.length > 0 || short(o), x: r.left + (gx(o.col) + NW / 2) * k2, y: r.bottom + 2, label: title, value: tb.node, text: tb.text, avoid: tipPlace };
        }
        const title = tx(d, '%1 · 전체의 %2', `${o.s.name} → ${o.t.name}`, pct1(o.v / TOTALV));
        if (short(o.s)) rows.push({ tone: 'f1', box: true, value: pct0(o.v / out(o.s)), name: tx(d, '%s 유출 중', o.s.name) });
        if (short(o.t)) rows.push({ tone: 'f1', box: true, value: pct0(o.v / inn(o.t)), name: tx(d, '%s 유입 중', o.t.name) });
        const tb = tipBody(rows.length ? { value: show(f, o.v), rows } : { rows }, title);
        const mx = (gx(o.s.col) + NW + gx(o.t.col)) / 2;
        return { tip: rows.length > 0, x: r.left + mx * k2, y: r.bottom + 2, label: title, value: tb.node, text: tb.text, avoid: tipPlace };
      },
      () => { nextAt = performance.now() + HOLD; setTrace(rest()); }, true);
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
    // 누른 노드나 띠에 머뭅니다. 머물던 곳을 다시 누르거나 Esc를 누르면 전체 장면으로 돌아갑니다. 키보드는 화살표로 옮긴 곳에서 Enter나 스페이스로 머뭅니다.
    plot.addEventListener('click', (e) => {
      let n = e.target, o = null;
      while (n && n !== svg) { if (hit.has(n)) { o = hit.get(n); break; } n = n.parentNode; }
      if (!o) return;
      touch();
      setPin(o === pinO ? null : o);
    });
    plot.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const i = ctl.at();
      if (i < 0) return;
      e.preventDefault();
      touch();
      setPin(stops[i] === pinO ? null : stops[i]);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || (!pinO && !atO)) return;
      e.preventDefault();
      touch();
      setPin(null);
      ctl.end();
      setTrace(null);
    });

    relabel();
    place(1);   // 크기를 알기 전에도 노드의 순서와 짚을 곳은 정해 둡니다
    goals();
    order();
    if (live) t = TOTAL;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    // 처음부터 짚을 곳: 보는 사람이 머물던 곳(카드 요소의 data-vzb-focus)이 있으면 그것, 없으면 focus(노드의 이름). 둘 다 없으면 전체 장면입니다.
    // 처음에는 따로 긋지 않습니다(띠가 드러나는 창을 짚은 띠도 함께 씁니다).
    {
      const saved = card.getAttribute('data-vzb-focus');
      let o = null;
      if (saved != null) { try { o = findO(JSON.parse(saved)); } catch (e) { o = null; } } else o = findO(d.focus);
      if (o) { pinO = o; setTrace(o, true); }
      else if (TOUR && from && from.tour != null) { tourO = byName.get(String(from.tour)) || null; if (tourO) setTrace(tourO, true); }   // 차례로 짚던 곳도 이어 갑니다
    }
    onSize(plot, (w, h) => layout(w, h));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보일 때 그어집니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView) { sw = null; if (moving) settle(); render(); }   // 화면 밖에서는 다 옮겨 간 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
    // 고르기 전의 둘러보기: 다 그어진 뒤, 보는 사람이 누른 곳이 없는 동안 들어오는 띠와 나가는 띠가 모두 있는 노드를 차례로 짚습니다. 카드 요소(data-vzb-focus)에는 적지 않습니다.
    if (TOUR) {
      nextAt = performance.now() + (tourO ? HOLD + 600 : 0);
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        const now = performance.now();
        if (!inView || !W || playing || moving || holds.size || t < TOTAL || pinO || now < quiet || now < nextAt) return;
        const byY = (a, b) => a.col - b.col || a.y - b.y, hubs = nodes.filter((n) => n.ins.length && n.outs.length).sort(byY), tour = hubs.length ? hubs : nodes.slice().sort(byY);
        if (!tour.length) return;
        tourO = tour[(tour.indexOf(tourO) + 1) % tour.length];
        nextAt = now + HOLD + 600;
        setTrace(tourO);
      }, 200);
    }
  });
