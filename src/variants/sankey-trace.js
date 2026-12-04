  // Sankey Trace: 여러 단계를 지나는 흐름을, 단계(열)마다 쌓은 노드와 노드 사이를 잇는 띠(폭이 값)로 그리는 생키 다이어그램입니다
  // (예: 신규 주문 → 결제 완료 → 자사 창고 → 배송 완료). 노드와 열은 카드가 데이터에서 정합니다. 노드의 열은 가장 긴 경로를 따라 정하고
  // (출발만 있는 노드가 첫 열), 노드의 크기는 들어온 값과 나간 값 가운데 큰 쪽입니다. 같은 열의 노드는 처음 나온 순서대로 위에서 아래로 놓고,
  // 높이는 연결된 노드의 가운데로 끌어당긴 뒤 겹치지 않게 벌립니다. 띠의 폭은 모든 열이 같은 눈금이라 열이 달라도 바로 견줍니다.
  // 데이터는 경로(paths: 지나간 노드의 이름과 값)나 띠(links: 출발 → 도착, 값)로 받습니다. 경로를 받으면 짚은 흐름을 그대로 따라가고,
  // 띠만 받으면 노드에서 흐름이 고르게 섞인다고 보고 따라갑니다(바로 이어진 띠는 정확하고, 두 단계 넘게 떨어진 띠는 어림값입니다).
  // 생김새: 머리에는 제목과 부제만 두고 그 아래를 그래프가 모두 씁니다. 띠는 글자색을 옅게 비친 면이라 겹친 자리가 한 겹 진해져 갈래가 읽히고,
  // 노드는 가는 막대입니다. 노드 사이를 넉넉히 띄우고 띠가 그래프 높이를 다 채우지 않게 두어, 띠가 휘어 가는 모양이 보이게 합니다.
  // 이름표는 첫 열은 노드 왼쪽, 마지막 열은 오른쪽, 가운데 열은 노드 위에 적어 띠를 덮지 않습니다.
  // 따라가기: 띠 하나는 그 띠를 지나는 경로들의 실(strand)을 나란히 묶은 것입니다. 실은 노드를 지날 때 들어온 높이 그대로 나가도록 차례를 정해 두므로
  // (들어오는 띠나 나가는 띠가 하나뿐인 노드에서. 둘 다 여럿인 노드에서는 그 노드 안에서 높이가 바뀝니다), 노드나 띠를 짚으면 그곳을 지나는 실만
  // 제자리에서 첫째 색으로 켜져 처음부터 끝까지 끊기지 않는 줄로 이어집니다. 띠와 노드는 움직이지 않고, 노드는 늘 그 위에 그대로 보입니다.
  // 켜지는 움직임은 흐름의 방향대로 왼쪽에서 오른쪽으로 한 번 그어지는 것입니다(짚은 흐름이 어디서 와서 어디로 가는지). 경로 위 노드의 값은 그 노드를 지나는 양으로 바뀝니다.
  // 처음은 아무 곳도 짚지 않은 전체 장면입니다(focus를 적은 화면만 그 노드에서 시작). 마우스를 올린 곳은 잠깐, 누른 곳(키보드는 Enter)은 머물고,
  // 다시 누르거나 Esc를 누르면 전체 장면으로 돌아갑니다. 화면에 들어올 때는 띠가 왼쪽에서 오른쪽으로 한 번 그어집니다. 다시 보기 단추로 되풀이합니다.
  // 툴팁은 짚은 곳의 값을 되풀이하지 않고 값이 어떻게 이루어졌는지 적습니다: 전체에서의 몫, 노드는 들어온 띠와 나간 띠의 값과 몫, 띠는 출발 노드 유출 · 도착 노드 유입의 몫.
  // 위아래 화살표는 노드(열마다 위에서 아래로)에 이어 띠를 차례로 짚고, 좌우 화살표는 노드에서 가장 큰 띠를 따라 이웃 열의 노드로, 띠에서 출발 · 도착 노드로 옮깁니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 긋지 않고, 노드와 띠가 있던 자리와 폭에서 새 값으로 옮겨 가며(Move) 짚은 곳은 이어 갑니다.
  // 같은 이름의 노드, 같은 출발 · 도착의 띠가 같은 그림이고, 새 것은 제자리에서 나타나며 빠진 것은 흐려집니다. 열의 수나 카드 크기가 달라지면 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전까지 마지막 열의 노드에 이어 첫 열의 노드를 차례로 따라가 보이고 전체 장면으로 돌아옵니다.
  mount('sankey-trace', (card, d, f) => {
    // 걸러서 남은 흐름이 없을 때(links가 빈 배열이거나 값이 모두 0)는 오류가 아니라 빈 화면입니다.
    const none = () => {
      head(card, d, f, null);
      card.append(el('p', 'vzb-sk-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, nodes: [], links: [] }));   // 빈 화면에서 다시 채워지면 새 노드와 띠가 제자리에서 나타납니다
    };
    // 경로(paths)가 있으면 경로에서 띠를 만들고, 없으면 띠(links)를 그대로 씁니다.
    const usePaths = Array.isArray(d.paths);
    if ((usePaths && !d.paths.length) || (!usePaths && Array.isArray(d.links) && !d.links.length)) { none(); return; }
    let rows;
    if (usePaths) {
      if (d.paths.some((q) => !q || !Array.isArray(q.path) || q.path.length < 2 || q.path.some((x) => x == null || x === '') || !fin(q.value) || +q.value < 0)) throw new Error(tx(d, 'paths에 path(노드 이름 2개 이상)와 value(0 이상)를 적으세요.'));
      rows = [];
      d.paths.forEach((q) => { for (let k = 1; k < q.path.length; k++) rows.push({ source: q.path[k - 1], target: q.path[k], value: q.value }); });
    } else {
      rows = Array.isArray(d.links) ? d.links : [];
      if (!rows.length || rows.some((l) => !l || l.source == null || l.source === '' || l.target == null || l.target === '' || !fin(l.value) || +l.value < 0)) throw new Error(tx(d, 'links에 source · target · value(0 이상)를 적으세요.'));
    }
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
    // 경로 목록 P: 경로마다 지나는 노드(ns)와 띠(ls)를 차례대로, 그리고 값. paths는 적힌 그대로이고, links만 있으면 노드에서 고르게 섞인다고 보고 만듭니다
    // (노드에 들어온 양이 나간 양보다 많으면 남는 만큼은 그 노드에서 끝나고, 나간 양이 더 많으면 모자란 만큼은 그 노드에서 시작합니다).
    const P = [];
    if (usePaths) {
      d.paths.forEach((q) => {
        if (!(+q.value > 0)) return;
        const ns = q.path.map((x) => byName.get(String(x)));
        P.push({ ns, ls: ns.slice(1).map((n, k) => byKey.get(`${ns[k].name}\u0001${n.name}`)), v: +q.value });
      });
    } else {
      const walk = (n, amt, ns, ls) => {
        if (!(amt > 0)) return;
        const end = !n.outs.length ? amt : n.inV > n.outV && ls.length ? amt * (1 - n.outV / n.inV) : 0;
        if (end > 0) P.push({ ns, ls, v: end });
        n.outs.forEach((l) => walk(l.t, ((amt - end) * l.v) / n.outV, ns.concat(l.t), ls.concat(l)));
      };
      nodes.forEach((n) => { if (n.outV > n.inV) walk(n, n.outV - n.inV, [n], []); });
    }
    const TOTALV = P.reduce((a, q) => a + q.v, 0) || 1;
    // 띠마다 그 띠를 지나는 실의 목록(st): 경로 q의 k번째 띠라는 뜻입니다. 띠 안에서의 자리(so: 출발 쪽, to: 도착 쪽)는 자리를 잡을 때 정합니다.
    links.forEach((l) => { l.st = []; });
    P.forEach((q, i) => { q.i = i; q.es = q.ls.map((l, k) => { const e = { q, k, so: 0, to: 0 }; l.st.push(e); return e; }); });
    const whole = links.every((l) => Number.isInteger(l.v));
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

    // 그림(아래부터): 띠 · 짚은 흐름의 실 · 노드 · 이름표. 띠와 실은 드러나는 동안 왼쪽에서 오른쪽으로 열리는 창(clipPath)으로 가립니다.
    const cid = `vzb-sk${Math.random().toString(36).slice(2, 8)}`;
    const defs = svgEl('defs', {}), clip = svgEl('clipPath', { id: cid }), clipR = svgEl('rect', { x: -2, y: -8 }), clipT = svgEl('clipPath', { id: `${cid}t` }), clipS = svgEl('rect', { x: -2, y: -8 });
    clip.append(clipR);
    clipT.append(clipS);
    defs.append(clip, clipT);
    const all = svgEl('g', {}), gRest = svgEl('g', {}), gTrace = svgEl('g', { class: 'vzb-sk-trace', 'clip-path': `url(#${cid}t)` }), gNodes = svgEl('g', {}), gEdges = svgEl('g', {}), gLabs = svgEl('g', {});
    all.append(gRest, gNodes, gTrace, gEdges, gLabs);   // 노드의 판 위로 짚은 흐름이 지나가고, 노드의 두 모서리 선은 그 위에 늘 보입니다
    svg.append(defs, all);
    const hit = new Map();   // 눈에 보이는 요소 → 짚을 대상(노드 또는 띠)
    const SP = (x) => ({ x, v: 0 });
    const makeLink = (l) => {
      l.r = svgEl('path', { class: 'vzb-sk-band' });
      gRest.append(l.r);
      if (l.ghost) return;
      hit.set(l.r, l);
      l.segs = [];
    };
    const makeNode = (n) => {
      n.el = svgEl('rect', { class: 'vzb-sk-node' });
      n.ed = svgEl('path', { class: 'vzb-sk-edge' });
      n.lg = svgEl('g', { class: 'vzb-sk-lg' });
      n.tx = svgText(0, 0, '', 'vzb-sk-lab', n.col === 0 ? 'end' : 'start');
      n.nm = svgEl('tspan', { class: 'vzb-sk-nm' });
      n.vl = svgEl('tspan', { class: 'vzb-sk-val' });
      n.tx.append(n.nm, n.vl);
      n.lg.append(n.tx);
      gNodes.append(n.el);
      gEdges.append(n.ed);
      gLabs.append(n.lg);
      if (n.ghost) return;
      hit.set(n.el, n);
      n.a = 0;
      n.segs = [];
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
    // 띠가 높이를 다 채우면 휘는 모양이 보이지 않고 회색 벽처럼 읽히기 때문입니다. 열마다 가운데에 쌓은 뒤 연결된 노드의 가운데로 끌어당기며 겹치지 않게 벌립니다.
    const FILL = 0.72, sum = (c) => c.reduce((a, n) => a + n.v, 0);
    let W = 0, H = 0, ky = 1, NW = 18, PAD = 28, TOP = 0, csz = 14, lh = 17, rm = 3, xs = [], tight = false;
    function place(h) {
      TOP = C > 2 ? lh + 6 : 0;   // 가운데 열의 맨 위 노드는 그 위에 이름표를 적습니다
      const avail = Math.max(1, h - TOP);
      PAD = Math.max(C > 2 ? lh + 12 : 12, Math.min(48, avail * 0.12));
      let k = Infinity;
      cols.forEach((c) => { k = Math.min(k, (avail - PAD * (c.length - 1)) / sum(c)); });
      ky = Math.max(0.0001, Math.min(k, (avail * FILL) / Math.max(...cols.map(sum))));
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
      // 노드 안에서 띠를 쌓는 차례: 맞은편 노드의 높이 순서(띠끼리 엇갈리지 않습니다).
      nodes.forEach((n) => {
        n.outO = n.outs.slice().sort((a, b) => a.t.y - b.t.y || a.i - b.i);
        n.inO = n.ins.slice().sort((a, b) => a.s.y - b.s.y || a.i - b.i);
      });
      // 띠 안에서 실을 놓는 차례. 실이 노드를 같은 높이로 지나가게 정합니다:
      // 들어오는 띠가 하나인 노드는 그 띠의 도착 쪽을 '이 노드에서 어느 띠로 나가는지, 그다음 노드에서는 어디로 가는지…'의 차례로 놓고(나가는 띠들의 출발 쪽도 같은 차례),
      // 들어오는 띠가 여럿이고 나가는 띠가 하나인 노드는 거꾸로 '어느 띠로 들어왔는지, 그 앞에서는 어디서 왔는지…'의 차례로 놓습니다.
      // 둘 다 여럿인 노드는 양쪽을 맞출 수 없어, 도착 쪽은 나갈 차례로 · 출발 쪽은 들어온 차례로 놓습니다(그 노드 안에서 실의 높이가 바뀝니다).
      P.forEach((q) => { q.dn = q.ls.map((l) => l.s.outO.indexOf(l)); q.up = q.ls.map((l) => l.t.inO.indexOf(l)); });
      const INF = Infinity;
      const down = (a, b) => { for (let j = 1; ; j++) { const x = a.q.dn[a.k + j] ?? INF, y = b.q.dn[b.k + j] ?? INF; if (x !== y) return x - y; if (x === INF) return a.q.i - b.q.i; } };
      const up = (a, b) => { for (let j = 1; ; j++) { const x = a.k - j >= 0 ? a.q.up[a.k - j] : INF, y = b.k - j >= 0 ? b.q.up[b.k - j] : INF; if (x !== y) return x - y; if (x === INF) return a.q.i - b.q.i; } };
      links.forEach((l) => {
        let o = 0;
        l.st.slice().sort(l.s.ins.length <= 1 ? down : up).forEach((e) => { e.so = o; o += e.q.v; });
        o = 0;
        l.st.slice().sort(l.t.ins.length > 1 && l.t.outs.length === 1 ? up : down).forEach((e) => { e.to = o; o += e.q.v; });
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

    // 시간표(밀리초): 띠가 그어지기 시작하는 때 T0, 앞머리가 왼쪽 끝에서 오른쪽 끝까지 가는 시간 FLOW(처음 20%는 빨라지고 그다음은 같은 빠르기),
    // 짚은 흐름이 그래프 폭을 다 지나는 데 걸리는 시간 SWEEP(짚은 흐름이 시작하는 열부터 긋습니다).
    const T0 = motion(card).ms('lead'), FLOW = Math.max(900, Math.min(1500, 500 + 150 * C)), SWEEP = 460, HOLD = motion(card).ms('rest');
    const ACC = 0.2, VK = 1 / (1 - ACC / 2);
    const frontP = (p) => (p < ACC ? (0.5 * VK * p * p) / ACC : VK * (p - ACC / 2));
    const frontAt = (tt) => (W + 4) * Math.min(1, frontP(clamp((tt - T0) / FLOW)));
    const timeAt = (x) => { const q = clamp(x / (W || 1)), p = q < 0.5 * VK * ACC ? Math.sqrt((2 * ACC * q) / VK) : q / VK + ACC / 2; return T0 + p * FLOW; };
    const TOTAL = T0 + FLOW + 240;
    let t = 0, sw = null;   // sw: 짚은 흐름을 긋는 중이면 { t0, xa, dur }
    const sweepAt = () => { if (!sw) return W + 4; const u = clamp((performance.now() - sw.t0) / sw.dur); return sw.xa + (W + 4 - sw.xa) * (1 - (1 - u) * (1 - u)); };

    // 이름표의 자리와 글: 첫 열은 노드 왼쪽, 마지막 열은 노드 오른쪽에 노드 가운데 높이로, 가운데 열은 노드 바로 위에 적습니다.
    // 자리가 모자라면 한 줄(이름 값) → 두 줄(이름 / 값, 첫 열과 마지막 열만) → 값만 → 적지 않음으로 줄입니다(적지 않은 것은 툴팁과 표에 남습니다).
    const nmW = (n) => textW(n.name, 400, fam, csz), vlW = (n) => textW(valTxt(n.v), 700, fam, csz);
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
      NW = tight ? 10 : 18;
      place(h);
      const wide = (c) => Math.max(0, ...cols[c].map((n) => (tight ? Math.max(nmW(n), vlW(n)) : nmW(n) + 5 + vlW(n))));
      const Lm = Math.min(wide(0) + 12, w * 0.24), Rm = C > 1 ? Math.min(wide(C - 1) + 12, w * 0.28) : 0;
      const gap = C > 1 ? (w - Lm - Rm - NW) / (C - 1) : 0;
      xs = Array.from({ length: C }, (_, c) => Lm + c * gap);
      nodes.forEach((n) => {
        const edge = n.col === 0 || n.col === C - 1, cap = n.col === 0 ? Lm - 10 : n.col === C - 1 ? Rm - 10 : gap - 14, nw = nmW(n), vw = vlW(n);
        n.cap = cap;
        n.mode = nw + 5 + vw <= cap ? 'one' : edge && vw <= cap ? 'two' : vw <= cap ? 'val' : 'none';
      });
      goals();
      segs();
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
      ghosts.forEach((g) => { if (g.link) g.r.remove(); else { g.el.remove(); g.ed.remove(); g.lg.remove(); } });
      ghosts = [];
    }

    // 지금 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 그리는 중이면 앞머리가 닿은 만큼만 나타난 것으로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const k = moving ? fadeK() : 1, done = t >= TOTAL || moving, F = frontAt(t);
      const pack = (o, keys) => { const q = {}; keys.forEach((key) => { q[key] = o.q[key].x; q[`${key}v`] = o.q[key].v; }); return q; };
      return {
        inView, W, H, C, xs: xs.map((_, c) => gx(c)), xv: xs.map((_, c) => (cxs[c] ? cxs[c].v : 0)),
        nodes: nodes.map((n) => Object.assign(pack(n, NK), { name: n.name, col: n.col, label: n.tx.textContent, o: moving && n.o0 < 1 ? oOf(n, k) : done ? 1 : clamp((t - timeAt(xs[n.col]) + 40) / 200) })),
        links: links.map((l) => Object.assign(pack(l, LK), { key: l.key, sc: l.s.col, tc: l.t.col, o: moving && l.o0 < 1 ? oOf(l, k) : done ? 1 : clamp((F - xs[l.s.col] - NW) / Math.max(1, xs[l.t.col] - xs[l.s.col] - NW)) })),
      };
    });

    // 그리기. 띠는 두 노드를 S자로 잇는 면이고, 위아래를 0.75px씩 줄여 이웃한 띠 사이에 바탕색 틈을 둡니다.
    // 실은 띠 안의 제자리에 그립니다. 5px보다 가는 실은 면이 아니라 가운데 선(굵기가 값)으로 그어, 가파르게 휘는 자리에서도 굵기가 그대로입니다.
    const curve = (x0, x1, a, b) => { const xm = (x0 + x1) / 2; return `M${fx(x0)},${fx(a)}C${fx(xm)},${fx(a)} ${fx(xm)},${fx(b)} ${fx(x1)},${fx(b)}`; };
    const ribbon = (x0, x1, a, b, w) => { const xm = (x0 + x1) / 2; return `${curve(x0, x1, a, b)}L${fx(x1)},${fx(b + w)}C${fx(xm)},${fx(b + w)} ${fx(xm)},${fx(a + w)} ${fx(x0)},${fx(a + w)}Z`; };
    function drawLink(l) {
      const sp = l.q, sc = l.ghost ? l.s0 : l.s.col, tc = l.ghost ? l.t0 : l.t.col, x0 = gx(sc) + NW, x1 = gx(tc);
      const w = sp.w.x, i = w > 2.5 ? 0.75 : 0, hh = w - 2 * i;
      l.r.setAttribute('d', w > 0.3 ? ribbon(x0, x1, sp.ys.x + i, sp.yt.x + i, hh) : '');
      if (l.ghost) return;
      const k = hh / l.v;   // 실의 값 1이 띠 안에서 차지하는 px
      l.segs.forEach((g) => {
        const a = sp.ys.x + i + g.so * k, b = sp.yt.x + i + g.to * k, tw = g.v * k, thick = tw >= 5;
        if (thick !== g.thick) { g.thick = thick; g.el.setAttribute('class', thick ? 'vzb-sk-tr' : 'vzb-sk-tl'); }
        if (thick) { g.el.setAttribute('d', ribbon(x0, x1, a, b, tw)); g.el.removeAttribute('stroke-width'); }
        else { g.el.setAttribute('d', curve(x0, x1, a + tw / 2, b + tw / 2)); g.el.setAttribute('stroke-width', fx(Math.max(1.25, tw))); }
      });
    }
    // 노드 안: 짚은 흐름의 실이 들어온 높이에서 나갈 높이로 건너갑니다. 노드는 흐름을 다시 묶는 자리라, 들어오는 띠는 출발 노드별로 · 나가는 띠는 도착 노드별로 쌓여
    // 같은 실도 양쪽에서 높이가 다릅니다. 그 건너가는 길을 노드의 폭 안에 그려, 짚은 흐름이 노드를 지나서도 끊기지 않게 합니다. 노드에서 시작하거나 끝나는 실은 그 높이로 노드를 채웁니다.
    const endOf = (l, off, v, key) => { const w = l.q.w.x, i = w > 2.5 ? 0.75 : 0, k = (w - 2 * i) / l.v; return [l.q[key].x + i + off * k, v * k]; };
    function drawNode(n, x0) {
      const x1 = x0 + NW, xm = (x0 + x1) / 2;
      n.segs.forEach((g) => {
        let [a, ta] = g.li ? endOf(g.li, g.to, g.v, 'yt') : [0, 0];
        const [b, tb] = g.lo ? endOf(g.lo, g.so, g.v, 'ys') : [a, ta];
        if (!g.li) { a = b; ta = tb; }
        const thick = Math.max(ta, tb) >= 4;
        if (thick !== g.thick) { g.thick = thick; g.el.setAttribute('class', thick ? 'vzb-sk-tr' : 'vzb-sk-tl'); }
        if (thick) { g.el.setAttribute('d', `M${fx(x0)},${fx(a)}C${fx(xm)},${fx(a)} ${fx(xm)},${fx(b)} ${fx(x1)},${fx(b)}L${fx(x1)},${fx(b + tb)}C${fx(xm)},${fx(b + tb)} ${fx(xm)},${fx(a + ta)} ${fx(x0)},${fx(a + ta)}Z`); g.el.removeAttribute('stroke-width'); }
        else { g.el.setAttribute('d', curve(x0, x1, a + ta / 2, b + tb / 2)); g.el.setAttribute('stroke-width', fx(Math.max(1.25, (ta + tb) / 2))); }
      });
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
        if (moving && (l.ghost || l.o0 < 1)) l.r.setAttribute('opacity', fx(oOf(l, k))); else l.r.removeAttribute('opacity');
      });
      // 첫 열과 마지막 열의 이름표: 노드의 가운데에 맞추되, 위아래 이름표가 겹치면 아래쪽을 밀어 내립니다(그래프 바닥을 넘으면 위로 올립니다).
      const labY = new Map(), lines = (n) => (n.mode === 'two' ? 2 : n.mode === 'none' ? 0 : 1);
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
        n.ed.setAttribute('d', `M${fx(x + 0.75)},${fx(y0)}V${fx(y0 + hh)}M${fx(x + NW - 0.75)},${fx(y0)}V${fx(y0 + hh)}`);
        n.ed.setAttribute('opacity', n.ghost ? fx(oOf(n, k)) : moving && n.o0 < 1 ? fx(oOf(n, k)) : fx(clamp((t - timeAt(x) + 40) / 200)));
        if (!n.ghost) drawNode(n, x);
        const op = n.ghost ? fx(oOf(n, k)) : moving && n.o0 < 1 ? fx(oOf(n, k)) : fx(clamp((t - timeAt(x) + 40) / 200));
        n.el.setAttribute('opacity', op);
        n.lg.setAttribute('opacity', op);
        if (n.ghost) {
          if (n.tx.textContent !== (n.label || '')) { n.nm.textContent = n.label || ''; n.vl.textContent = ''; }
          n.tx.setAttribute('x', fx(n.col === 0 ? x - 8 : x + NW + 8));
          n.tx.setAttribute('y', fx(y + n.q.h.x / 2 + base));
          return;
        }
        // 값: 짚은 흐름이 지나는 노드는 그 노드를 지나는 양을, 그 밖에는 노드의 값을 적습니다. 다른 대상의 값이라 세지 않고 바로 적습니다.
        const v = atO && n.on ? n.a : n.v, vt = valTxt(whole ? Math.round(v) : v), mode = n.mode || 'one', two = mode === 'two';
        const nmt = mode === 'one' ? n.name : two ? fit(n.name, csz, n.cap) : '', vtt = mode === 'none' ? '' : vt;
        if (n.nmT !== nmt) { n.nmT = nmt; n.nm.textContent = nmt; }
        if (n.vlT !== vtt) { n.vlT = vtt; n.vl.textContent = vtt; }
        const edge = n.col === 0 || n.col === C - 1, lx = fx(n.col === 0 ? x - 8 : edge ? x + NW + 8 : x);
        const ly = edge ? labY.get(n) + base - (two ? lh / 2 : 0) : y0 - 7;
        n.tx.setAttribute('x', lx);
        n.tx.setAttribute('y', fx(ly));
        if (two) { n.vl.setAttribute('x', lx); n.vl.setAttribute('dy', lh); n.vl.removeAttribute('dx'); }
        else { n.vl.removeAttribute('x'); n.vl.removeAttribute('dy'); n.vl.setAttribute('dx', nmt ? 5 : 0); }
      });
    }

    // 따라가기: 짚은 곳(노드나 띠)을 지나는 실만 띠마다 모읍니다. 띠 안에서 맞닿은 실은 하나로 이어 붙입니다.
    let atO = null, shownO = null, pinO = null, quiet = 0;
    const touch = () => { quiet = performance.now() + 6000; };
    function segs() {
      const o = shownO, on = (q) => (o.ins ? q.ns.includes(o) : q.ls.includes(o));
      while (gTrace.firstChild) gTrace.firstChild.remove();
      links.forEach((l) => {
        l.segs = [];
        if (!o) return;
        l.st.filter((e) => on(e.q)).sort((a, b) => a.so - b.so).forEach((e) => {
          const p = l.segs[l.segs.length - 1];
          if (p && Math.abs(p.so + p.v - e.so) < 1e-6 && Math.abs(p.to + p.v - e.to) < 1e-6) p.v += e.q.v;
          else l.segs.push({ so: e.so, to: e.to, v: e.q.v, el: null, thick: null });
        });
        l.segs.forEach((g) => { g.el = svgEl('path', {}); gTrace.append(g.el); });
      });
      // 노드 안의 길: 짚은 실마다 들어온 띠 안의 자리(to)와 나가는 띠 안의 자리(so). 같은 띠에서 같은 띠로 가며 양쪽에서 맞닿은 실은 하나로 이어 붙입니다.
      nodes.forEach((n) => { n.segs = []; });
      if (!o) return;
      const raw = new Map(nodes.map((n) => [n, []])), ix = (l) => (l ? l.i : -1), near = (x, y) => Math.abs(x - y) < 1e-6;
      P.forEach((q) => {
        if (!on(q)) return;
        q.ns.forEach((n, k) => { const ei = k > 0 ? q.es[k - 1] : null, eo = k < q.ls.length ? q.es[k] : null; raw.get(n).push({ li: ei ? q.ls[k - 1] : null, to: ei ? ei.to : 0, lo: eo ? q.ls[k] : null, so: eo ? eo.so : 0, v: q.v }); });
      });
      nodes.forEach((n) => {
        if (n === o) return;   // 짚은 노드는 지나는 것이 모두 짚은 흐름이라, 판 전체를 첫째 색으로 칠합니다
        raw.get(n).sort((a, b) => ix(a.li) - ix(b.li) || a.to - b.to || ix(a.lo) - ix(b.lo) || a.so - b.so).forEach((e) => {
          const p = n.segs[n.segs.length - 1];
          if (p && p.li === e.li && p.lo === e.lo && (!e.li || near(p.to + p.v, e.to)) && (!e.lo || near(p.so + p.v, e.so))) p.v += e.v;
          else n.segs.push(Object.assign(e, { el: null, thick: null }));
        });
        n.segs.forEach((g) => { g.el = svgEl('path', {}); gTrace.append(g.el); });
      });
    }
    function setTrace(o, quick) {
      o = o || null;
      if (o === atO) return;
      atO = o;
      nodes.forEach((n) => { n.a = 0; });
      if (o) P.forEach((q) => { if (o.ins ? q.ns.includes(o) : q.ls.includes(o)) q.ns.forEach((n) => { n.a += q.v; }); });
      nodes.forEach((n) => { n.on = n.a > 0; n.lg.classList.toggle('is-lit', n.on); n.lg.classList.toggle('is-on', n === o); n.el.classList.toggle('is-on', n === o); });
      svg.classList.toggle('is-trace', !!o);
      // 전체 장면으로 돌아갈 때는 켜져 있던 실을 그대로 두고 흐려지게 합니다(Fade). 새로 짚으면 그 실로 바꿔, 시작하는 열부터 오른쪽으로 긋습니다.
      if (o) { shownO = o; segs(); }
      sw = o && W && inView && !quick ? { t0: performance.now(), xa: Math.min(...links.filter((l) => l.segs.length).map((l) => xs[l.s.col])), dur: 0 } : null;
      if (sw) sw.dur = Math.max(240, (SWEEP * (W - sw.xa)) / W);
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

    // 재생: 화면에 보이고(inView) 마우스 · 포커스로 잠시 멈추지 않았을 때(holds)만 그어집니다. 카드가 페이지에서 빠지면 멈춥니다.
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, raf = 0, lastStamp = 0;
    const busy = () => playing && !holds.size;
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { lastStamp = 0; return; }
      const dt = lastStamp ? Math.min(64, stamp - lastStamp) : 16;
      lastStamp = stamp;
      if (moving) stepMove(dt);   // 옮겨 가기와 따라가기는 데이터 · 조작에 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다
      if (busy()) { t = Math.min(TOTAL, t + dt); if (t >= TOTAL) playing = false; }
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

    // 툴팁은 그래프 안에서, 이름표(짚은 흐름 위의 이름표를 더 무겁게)를 가장 덜 덮는 자리에 둡니다.
    const labRects = () => nodes.filter((n) => n.tx.textContent).map((n) => {
      const r = n.tx.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, weight: n.on || !atO ? 1 : 0.15 };
    });
    const tipPlace = () => { const r = plot.getBoundingClientRect(); return { rects: labRects(), within: { left: r.left - 8, right: r.right + 8, top: r.top - 8, bottom: r.bottom + 8 } }; };
    const ctl = interact(plot,
      () => stops.length,
      (cx, cy) => {
        let n = document.elementFromPoint(cx, cy);
        while (n && n !== svg) { if (hit.has(n)) return hit.get(n).si; n = n.parentNode; }
        return -1;
      },
      (i) => {
        const o = stops[i], r = plot.getBoundingClientRect(), k2 = r.width / (W || 1);
        touch();
        setTrace(o);
        if (o.ins) {
          const rows = [];
          o.ins.slice().sort((a, b) => a.s.y - b.s.y).forEach((l) => rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `← ${l.s.name} · ${pct1(l.v / inn(o))}` }));
          o.outs.slice().sort((a, b) => a.t.y - b.t.y).forEach((l) => rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `→ ${l.t.name} · ${pct1(l.v / out(o))}` }));
          const title = tx(d, '%1 · 전체의 %2', o.name, pct1(o.v / TOTALV));
          const tb = tipBody({ rows, note: tx(d, o.ins.length && o.outs.length ? '유입 · 유출의 몫' : o.ins.length ? '유입의 몫' : '유출의 몫') }, title);
          const first = o.col === 0, x = gx(o.col) + (first ? NW : 0);
          return { x: r.left + x * k2, y: r.top + (o.y + o.v * ky / 2) * k2, side: first ? 'right' : 'left', label: title, value: tb.node, text: tb.text, avoid: tipPlace };
        }
        const rows = [{ tone: 'f1', box: true, value: pct1(o.v / out(o.s)), name: tx(d, '%s 유출 중', o.s.name) }];
        if (o.t.ins.length > 1) rows.push({ tone: 'f1', box: true, value: pct1(o.v / inn(o.t)), name: tx(d, '%s 유입 중', o.t.name) });
        const title = tx(d, '%1 → %2 · 전체의 %3', o.s.name, o.t.name, pct1(o.v / TOTALV));
        const tb = tipBody({ value: show(f, o.v), big: true, rows }, title);
        const mx = (gx(o.s.col) + NW + gx(o.t.col)) / 2;
        return { x: r.left + mx * k2, y: r.top + ((o.gys + o.gyt) / 2 + o.gw / 2) * k2, side: mx < W / 2 ? 'right' : 'left', label: title, value: tb.node, text: tb.text, avoid: tipPlace };
      },
      () => setTrace(pinO), true);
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

    place(1);   // 크기를 알기 전에도 노드의 순서와 짚을 곳은 정해 둡니다
    goals();
    order();
    if (live) t = TOTAL;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    // 처음부터 따라갈 곳: 보는 사람이 머물던 곳(카드 요소의 data-vzb-focus)이 있으면 그것, 없으면 focus(노드의 이름). 둘 다 없으면 전체 장면입니다.
    // 처음에는 따로 긋지 않습니다(띠가 드러나는 창을 실도 함께 씁니다).
    {
      const saved = card.getAttribute('data-vzb-focus');
      let o = null;
      if (saved != null) { try { o = findO(JSON.parse(saved)); } catch (e) { o = null; } } else o = findO(d.focus);
      if (o) { pinO = o; setTrace(o, true); }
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
    // 갤러리(data-vzb-loop): 다 그어진 뒤, 손을 대기 전과 손을 뗀 지 6초 뒤부터 전체 장면에서 시작해 마지막 열의 노드(어디서 왔는지)에 이어 첫 열의 노드(어디로 갔는지)를 위에서부터 차례로 따라가 보이고 전체로 돌아옵니다.
    if (loop) {
      let j = 0;
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        if (!inView || playing || holds.size || t < TOTAL || performance.now() < quiet) return;
        const byY = (a, b) => a.y - b.y, tour = [null, ...cols[C - 1].slice().sort(byY), ...(C > 1 ? cols[0].slice().sort(byY) : [])];
        j = (j + 1) % tour.length;
        pinO = tour[j];   // 갤러리의 둘러보기는 카드 요소에 적지 않습니다
        setTrace(pinO);
      }, HOLD);
    }
  });
