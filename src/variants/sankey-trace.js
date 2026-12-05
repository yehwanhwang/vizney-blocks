  // Sankey Trace: 여러 단계를 지나는 흐름을, 단계(열)마다 쌓은 노드와 노드 사이를 잇는 리본(폭이 값)으로 그리는 생키 다이어그램입니다
  // (예: 유입 채널 → 첫 구매 카테고리 → 석 달 뒤). 생키는 노드에서 흐름이 섞이면 누가 누구인지 잃습니다. 이 카드는 그것을 색으로 풉니다:
  // 리본은 출발(첫 열의 노드)의 색을 끝까지 갖고, 모든 노드에서 출발의 차례대로 쌓습니다. 그래서 한 출발의 리본은 노드를 같은 높이로 지나며 갈라지기만 하고 끊기지 않으며,
  // 노드에 닿은 색의 비율이 곧 그 노드의 구성입니다. 짚지 않아도 '각 출발이 어디로 가는지'와 '각 도착이 무엇으로 이루어졌는지'가 보입니다.
  // 색은 데이터 색 셋(첫 열의 위에서부터 첫째 · 둘째 · 셋째 색)이고, 넷째 출발부터는 회색입니다.
  // 데이터는 경로(paths: 지나간 노드의 이름과 값)나 띠(links: 출발 → 도착, 값)로 받습니다. 경로를 받으면 그대로 그리고,
  // 띠만 받으면 노드에서 흐름이 고르게 섞인다고 보고 경로를 만듭니다(바로 이어진 띠는 정확하고, 두 단계 넘게 떨어진 흐름은 어림값입니다).
  // 노드의 열은 가장 긴 경로를 따라 정하고(출발만 있는 노드가 첫 열), 같은 열의 노드는 처음 나온 순서대로 위에서 아래로 놓습니다. 폭은 모든 열이 같은 눈금입니다.
  // 움직임(Trace): 화면에 들어올 때 출발 하나씩 차례로 처음부터 끝까지 그어집니다. 리본이 엇갈리기 전에 색 하나를 눈으로 따라가게 하기 위해서입니다.
  // 노드나 리본을 짚으면 그곳을 지나는 흐름만 제 색을 지키고 나머지는 회색으로 물러나며, 짚은 흐름이 왼쪽에서 오른쪽으로 다시 그어집니다. 경로 위 노드의 값은 그 노드를 지나는 양으로 바뀝니다.
  // 처음은 아무 곳도 짚지 않은 전체 장면입니다(focus를 적은 화면만 그 노드에서 시작). 마우스를 올린 곳은 잠깐, 누른 곳(키보드는 Enter)은 머물고,
  // 다시 누르거나 Esc를 누르면 전체 장면으로 돌아갑니다. 다시 보기 단추로 처음부터 다시 긋습니다.
  // 툴팁은 짚은 곳의 값을 되풀이하지 않고 값이 어떻게 이루어졌는지 적습니다: 전체에서의 몫, 첫 열의 노드는 어디로 갔는지, 그 밖의 노드는 출발별 구성, 리본은 출발 노드 유출 · 도착 노드 유입의 몫.
  // 위아래 화살표는 노드(열마다 위에서 아래로)에 이어 리본을 차례로 짚고, 좌우 화살표는 노드에서 가장 큰 띠를 따라 이웃 열의 노드로, 리본에서 출발 · 도착 노드로 옮깁니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 긋지 않고, 노드와 리본이 있던 자리와 폭에서 새 값으로 옮겨 가며(Move) 짚은 곳은 이어 갑니다.
  // 같은 이름의 노드, 같은 경로의 리본이 같은 그림이고, 새 것은 제자리에서 나타나며 빠진 것은 흐려집니다. 열의 수나 카드 크기가 달라지면 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전까지 마지막 열의 노드에 이어 첫 열의 노드를 차례로 따라가 보이고 전체 장면으로 돌아옵니다.
  mount('sankey-trace', (card, d, f) => {
    // 걸러서 남은 흐름이 없을 때(links가 빈 배열이거나 값이 모두 0)는 오류가 아니라 빈 화면입니다.
    const none = () => {
      head(card, d, f, null);
      card.append(el('p', 'vzb-sk-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, nodes: [], ribs: [] }));   // 빈 화면에서 다시 채워지면 새 노드와 띠가 제자리에서 나타납니다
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
    // 실(경로 하나)이 노드 안에서 놓이는 차례: 바로 앞 노드가 제 열에서 몇째인지, 그 앞 노드는 몇째인지…를 출발까지 거슬러 견주고, 같으면 다음 노드 · 그다음 노드의 차례로 견줍니다.
    // 노드가 양쪽에서 이 한 가지 차례로 쌓으므로 실은 노드를 같은 높이로 지나가고, 들어오는 쪽은 앞 노드별로 묶이며(보통의 생키 띠) 그 안이 출발의 차례로 나뉩니다.
    // 색은 출발의 차례입니다(첫 열의 위에서부터 f1 · f2 · f3, 그 밖에는 fx).
    nodes.forEach((n) => { n.ord = cols[n.col].indexOf(n); n.st = []; n.sv = 0; });
    P.forEach((q, i) => { q.i = i; q.ci = q.ns[0].col === 0 && q.ns[0].ord < 3 ? q.ns[0].ord + 1 : 0; q.pos = []; q.ns.forEach((n, k) => n.st.push({ q, k })); });
    {
      const cmp = (x, y) => x.col - y.col || x.ord - y.ord;
      nodes.forEach((n) => {
        n.st.sort((a, b) => {
          for (let j = 1; ; j++) { const x = a.q.ns[a.k - j], y = b.q.ns[b.k - j]; if (!x || !y) { if (x || y) return x ? 1 : -1; break; } if (x !== y) return cmp(x, y); }
          for (let j = 1; ; j++) { const x = a.q.ns[a.k + j], y = b.q.ns[b.k + j]; if (!x || !y) return x ? -1 : y ? 1 : a.q.i - b.q.i; if (x !== y) return cmp(x, y); }
        });
        n.st.forEach((e) => { e.q.pos[e.k] = n.sv; n.sv += e.q.v; });
        n.st = n.st.map((e) => e.q);
      });
    }
    // 리본: 두 노드 사이에서 양쪽 끝이 맞닿고 색이 같은 실을 하나로 묶습니다(같은 경로로 와서 같은 노드로 가는 실들입니다).
    const ribs = [];
    {
      const by = new Map();
      P.forEach((q) => q.ls.forEach((l, k) => { if (!by.has(l)) by.set(l, []); by.get(l).push({ q, k }); }));
      links.forEach((l) => {
        let r = null;
        (by.get(l) || []).sort((a, b) => a.q.pos[a.k] - b.q.pos[b.k]).forEach(({ q, k }) => {
          const so = q.pos[k], to = q.pos[k + 1], near = (x, y) => Math.abs(x - y) < 1e-6;
          if (!r || r.ci !== q.ci || !near(r.so + r.v, so) || !near(r.to + r.v, to)) {
            r = { rib: true, l, s: l.s, t: l.t, ci: q.ci, so, to, v: 0, qs: [], off: new Map(), key: q.ns.slice(0, k + 2).map((n) => n.name).join('\u0001'), names: q.ns.slice(0, k + 2).map((n) => n.name), i: ribs.length };
            ribs.push(r);
          }
          r.off.set(q, r.v); r.qs.push(q); r.v += q.v;
        });
      });
    }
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

    // 그림(아래부터): 리본(색마다 한 묶음) · 짚은 흐름 · 노드 · 이름표. 리본은 드러나는 동안 색 묶음마다 왼쪽에서 오른쪽으로 열리는 창(clipPath)으로 가립니다.
    const cid = `vzb-sk${Math.random().toString(36).slice(2, 8)}`;
    const CIS = [1, 2, 3, 0].filter((ci) => ribs.some((r) => r.ci === ci));   // 그어지는 차례: 첫째 · 둘째 · 셋째 색, 마지막에 회색
    const defs = svgEl('defs', {}), all = svgEl('g', {}), gRest = svgEl('g', {}), gTrace = svgEl('g', { class: 'vzb-sk-trace', 'clip-path': `url(#${cid}t)` }), gNodes = svgEl('g', {}), gLabs = svgEl('g', {});
    const clipS = svgEl('rect', { x: -2, y: -8 }), clipT = svgEl('clipPath', { id: `${cid}t` });
    clipT.append(clipS);
    defs.append(clipT);
    const grp = new Map(CIS.map((ci, j) => {
      const c = svgEl('clipPath', { id: `${cid}${j}` }), r = svgEl('rect', { x: -2, y: -8 }), g = svgEl('g', {});
      c.append(r);
      defs.append(c);
      gRest.append(g);
      return [ci, { g, r, j, on: false }];
    }));
    all.append(gRest, gTrace, gNodes, gLabs);
    svg.append(defs, all);
    const hit = new Map();   // 눈에 보이는 요소 → 짚을 대상(노드 또는 리본)
    const SP = (x) => ({ x, v: 0 }), tone = (ci) => (ci ? `vzb-f${ci}` : 'vzb-fx');
    const makeRib = (r) => {
      r.el = svgEl('path', {});
      r.cls = '';
      (grp.get(r.ci) || { g: gRest }).g.append(r.el);
      if (r.ghost) return;
      hit.set(r.el, r);
      r.segs = [];
    };
    const makeNode = (n) => {
      n.el = svgEl('rect', { class: 'vzb-sk-node' });
      n.lg = svgEl('g', { class: 'vzb-sk-lg' });
      n.tx = svgText(0, 0, '', 'vzb-sk-lab', n.col === 0 ? 'end' : 'start');
      n.nm = svgEl('tspan', { class: 'vzb-sk-nm' });
      n.vl = svgEl('tspan', { class: 'vzb-sk-val' });
      n.tx.append(n.nm, n.vl);
      n.lg.append(n.tx);
      gNodes.append(n.el);
      gLabs.append(n.lg);
      if (n.ghost) return;
      hit.set(n.el, n);
      n.a = 0;
    };
    ribs.forEach(makeRib);
    nodes.forEach(makeNode);
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    const fit = (s, size, maxW) => {
      if (maxW <= 0) return '';
      if (textW(s, 400, fam, size) <= maxW) return s;
      let lo = 0, hi = s.length;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (textW(`${s.slice(0, m)}…`, 400, fam, size) <= maxW) lo = m; else hi = m - 1; }
      return lo ? `${s.slice(0, lo)}…` : '';
    };

    // 자리 잡기. 노드 사이의 틈(PAD)은 그래프 높이의 12%(가운데 열의 이름표가 들어갈 만큼은 늘 둡니다), 리본이 차지하는 높이는 가장 큰 열이라도 그래프의 72%까지입니다.
    // 리본이 높이를 다 채우면 휘는 모양이 보이지 않고 벽처럼 읽히기 때문입니다. 열마다 가운데에 쌓은 뒤 연결된 노드의 가운데로 끌어당기며 겹치지 않게 벌립니다.
    const FILL = 0.72, sum = (c) => c.reduce((a, n) => a + n.v, 0);
    let W = 0, H = 0, ky = 1, NW = 6, PAD = 28, TOP = 0, csz = 14, lh = 17, rm = 3, xs = [], tight = false;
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
    }
    // 갈 자리(g…): 노드의 자리와 높이, 리본의 출발 · 도착 높이와 폭.
    function goals() {
      nodes.forEach((n) => { n.gy = n.y; n.gh = n.v * ky; });
      ribs.forEach((r) => { r.gys = r.s.y + r.so * ky; r.gyt = r.t.y + r.to * ky; r.gw = r.v * ky; });
    }
    // 스프링(데이터가 바뀌어 옮겨 갈 때): 노드는 자리 · 높이(y · h), 리본은 출발 · 도착 높이와 폭(ys · yt · w), 열은 가로 자리.
    const NK = ['y', 'h'], LK = ['ys', 'yt', 'w'];
    const [MK, MC] = motion(card).pair('move'), FADE = motion(card).ms('fade');
    let from = before(card), moving = false, ghosts = [], cxs = [], m0 = 0;
    function snap() {
      nodes.forEach((n) => { n.q = {}; NK.forEach((k) => { n.q[k] = SP(n[`g${k}`]); }); });
      ribs.forEach((r) => { r.q = {}; LK.forEach((k) => { r.q[k] = SP(r[`g${k}`]); }); });
      cxs = xs.map(SP);
    }
    const gx = (c) => (cxs[c] ? cxs[c].x : xs[c]);

    // 시간표(밀리초): 첫 색이 그어지기 시작하는 때 T0, 색 하나의 앞머리가 왼쪽 끝에서 오른쪽 끝까지 가는 시간 FLOW(처음 20%는 빨라지고 그다음은 같은 빠르기),
    // 다음 색이 뒤따라 시작하는 간격 STAG, 짚은 흐름이 그래프 폭을 다 지나는 데 걸리는 시간 SWEEP(짚은 흐름이 시작하는 열부터 긋습니다).
    const T0 = motion(card).ms('lead'), FLOW = Math.max(620, Math.min(900, 380 + 110 * C)), STAG = Math.round(FLOW * 0.62), SWEEP = 460, HOLD = motion(card).ms('rest');
    const ACC = 0.2, VK = 1 / (1 - ACC / 2);
    const frontP = (p) => (p < ACC ? (0.5 * VK * p * p) / ACC : VK * (p - ACC / 2));
    const frontAt = (tt) => (W + 4) * Math.min(1, frontP(clamp((tt - T0) / FLOW)));
    const timeAt = (x) => { const q = clamp(x / (W || 1)), p = q < 0.5 * VK * ACC ? Math.sqrt((2 * ACC * q) / VK) : q / VK + ACC / 2; return T0 + p * FLOW; };
    const TOTAL = T0 + STAG * (CIS.length - 1) + FLOW + 200;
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
      NW = tight ? 4 : 6;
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
      if (from) { begin(from); from = null; } else if (moving) settle(); else snap();
      order();
      render();
      kick();
    }
    // 앞 장면에서 시작합니다(데이터가 바뀌어 다시 그린 카드). 같은 이름의 노드, 같은 경로의 리본이 같은 그림입니다.
    function begin(prev) {
      snap();
      if (!prev || !prev.inView || prev.W !== W || prev.H !== H || prev.C !== C || !Array.isArray(prev.nodes) || !Array.isArray(prev.ribs)) return;
      const pn = new Map(prev.nodes.map((q) => [q.name, q])), pl = new Map(prev.ribs.map((q) => [q.key, q]));
      if (nodes.some((n) => { const q = pn.get(n.name); return q && q.col !== n.col; })) return;
      nodes.forEach((n) => {
        const q = pn.get(n.name);
        pn.delete(n.name);
        n.o0 = q ? q.o : 0;
        if (q) NK.forEach((k) => { n.q[k] = { x: q[k], v: q[`${k}v`] || 0 }; });
      });
      ribs.forEach((r) => {
        const q = pl.get(r.key);
        pl.delete(r.key);
        r.o0 = q ? q.o : 0;
        if (q) LK.forEach((k) => { r.q[k] = { x: q[k], v: q[`${k}v`] || 0 }; });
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
        const g = { ghost: true, rib: true, s0: q.sc, t0: q.tc, ci: q.ci, o0: q.o, q: {} };
        LK.forEach((k) => { g.q[k] = SP(q[k]); });
        makeRib(g);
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
      ribs.forEach((r) => LK.forEach((k) => go(r.q[k], r[`g${k}`])));
      cxs.forEach((sp, c) => go(sp, xs[c]));
      if (fadeK() < 1) more = true;
      if (!more) settle();
    }
    // 다 옮겨 갔습니다: 갈 자리에 그대로 놓고, 사라지던 것을 걷어 내 처음부터 그린 장면과 같게 합니다.
    function settle() {
      moving = false;
      snap();
      nodes.forEach((n) => { n.o0 = 1; });
      ribs.forEach((r) => { r.o0 = 1; });
      ghosts.forEach((g) => { if (g.rib) g.el.remove(); else { g.el.remove(); g.lg.remove(); } });
      ghosts = [];
    }

    // 지금 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 그리는 중이면 앞머리가 닿은 만큼만 나타난 것으로 넘깁니다.
    const frontOf = (ci) => frontAt(t - STAG * (grp.get(ci) ? grp.get(ci).j : 0));
    keep(card, () => {
      if (!W) return from;
      const k = moving ? fadeK() : 1, done = t >= TOTAL || moving;
      const pack = (o, keys) => { const q = {}; keys.forEach((key) => { q[key] = o.q[key].x; q[`${key}v`] = o.q[key].v; }); return q; };
      return {
        inView, W, H, C, xs: xs.map((_, c) => gx(c)), xv: xs.map((_, c) => (cxs[c] ? cxs[c].v : 0)),
        nodes: nodes.map((n) => Object.assign(pack(n, NK), { name: n.name, col: n.col, label: n.tx.textContent, o: moving && n.o0 < 1 ? oOf(n, k) : done ? 1 : clamp((t - timeAt(xs[n.col]) + 40) / 200) })),
        ribs: ribs.map((r) => Object.assign(pack(r, LK), { key: r.key, ci: r.ci, sc: r.s.col, tc: r.t.col, o: moving && r.o0 < 1 ? oOf(r, k) : done ? 1 : clamp((frontOf(r.ci) - xs[r.s.col] - NW) / Math.max(1, xs[r.t.col] - xs[r.s.col] - NW)) })),
      };
    });

    // 그리기. 리본은 두 노드를 S자로 잇는 면이고, 위아래를 0.5px씩 줄여 이웃한 리본 사이에 바탕색 틈을 둡니다.
    // 4px보다 가는 리본은 면이 아니라 가운데 선(굵기가 값)으로 그어, 가파르게 휘는 자리에서도 굵기가 그대로입니다.
    const curve = (x0, x1, a, b) => { const xm = (x0 + x1) / 2; return `M${fx(x0)},${fx(a)}C${fx(xm)},${fx(a)} ${fx(xm)},${fx(b)} ${fx(x1)},${fx(b)}`; };
    function shape(o, base, x0, x1, a, b, w) {
      const line = w < 4, cls = `${base} ${tone(o.ci)}${line ? ' is-line' : ''}`;
      if (o.cls !== cls) { o.cls = cls; o.el.setAttribute('class', cls); }
      if (!(w > 0.2)) { o.el.setAttribute('d', ''); return; }
      if (line) { o.el.setAttribute('d', curve(x0, x1, a + w / 2, b + w / 2)); o.el.setAttribute('stroke-width', fx(Math.max(1.25, w))); return; }
      const xm = (x0 + x1) / 2;
      o.el.setAttribute('d', `${curve(x0, x1, a, b)}L${fx(x1)},${fx(b + w)}C${fx(xm)},${fx(b + w)} ${fx(xm)},${fx(a + w)} ${fx(x0)},${fx(a + w)}Z`);
      o.el.removeAttribute('stroke-width');
    }
    function drawRib(r) {
      const sp = r.q, x0 = gx(r.ghost ? r.s0 : r.s.col) + NW, x1 = gx(r.ghost ? r.t0 : r.t.col);
      const w = sp.w.x, i = w > 2.5 ? 0.5 : 0, hh = w - 2 * i;
      shape(r, 'vzb-sk-band', x0, x1, sp.ys.x + i, sp.yt.x + i, hh);
      if (r.ghost) return;
      const k = hh / r.v;   // 값 1이 이 리본 안에서 차지하는 px
      r.segs.forEach((g) => shape(g, 'vzb-sk-seg', x0, x1, sp.ys.x + i + g.off * k, sp.yt.x + i + g.off * k, g.v * k));
    }
    function render() {
      if (!W) return;
      const k = moving ? fadeK() : 1, F0 = frontAt(t);
      grp.forEach((G, ci) => {
        const F = frontOf(ci), shown = F < W + 4;
        G.r.setAttribute('width', fx(F));
        G.r.setAttribute('height', H + 16);
        if (shown !== G.on) { G.on = shown; if (shown) G.g.setAttribute('clip-path', `url(#${cid}${G.j})`); else G.g.removeAttribute('clip-path'); }
      });
      clipS.setAttribute('width', fx(Math.min(F0, sweepAt())));
      clipS.setAttribute('height', H + 16);
      ribs.concat(ghosts.filter((g) => g.rib)).forEach((r) => {
        drawRib(r);
        if (moving && (r.ghost || r.o0 < 1)) r.el.setAttribute('opacity', fx(oOf(r, k))); else r.el.removeAttribute('opacity');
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
      nodes.concat(ghosts.filter((g) => !g.rib)).forEach((n) => {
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

    // 따라가기: 짚은 곳(노드나 리본)을 지나는 실만 리본마다 모읍니다. 리본 안에서 맞닿은 실은 하나로 이어 붙이고, 제 출발의 색으로 그립니다.
    let atO = null, shownO = null, pinO = null, quiet = 0;
    const touch = () => { quiet = performance.now() + 6000; };
    const through = (o, q) => (o.rib ? o.off.has(q) : q.ns.includes(o));
    function segs() {
      const o = shownO;
      while (gTrace.firstChild) gTrace.firstChild.remove();
      ribs.forEach((r) => {
        r.segs = [];
        if (!o) return;
        r.qs.forEach((q) => {
          if (!through(o, q)) return;
          const p = r.segs[r.segs.length - 1], off = r.off.get(q);
          if (p && Math.abs(p.off + p.v - off) < 1e-6) p.v += q.v;
          else r.segs.push({ ci: r.ci, off, v: q.v, el: svgEl('path', {}), cls: '' });
        });
        r.segs.forEach((g) => gTrace.append(g.el));
      });
    }
    function setTrace(o, quick) {
      o = o || null;
      if (o === atO) return;
      atO = o;
      nodes.forEach((n) => { n.a = 0; });
      if (o) P.forEach((q) => { if (through(o, q)) q.ns.forEach((n) => { n.a += q.v; }); });
      nodes.forEach((n) => { n.on = n.a > 0; n.lg.classList.toggle('is-lit', n.on); n.lg.classList.toggle('is-on', n === o); });
      svg.classList.toggle('is-trace', !!o);
      // 전체 장면으로 돌아갈 때는 켜져 있던 흐름을 그대로 두고 흐려지게 합니다(Fade). 새로 짚으면 그 흐름으로 바꿔, 시작하는 열부터 오른쪽으로 긋습니다.
      if (o) { shownO = o; segs(); }
      sw = o && W && inView && !quick ? { t0: performance.now(), xa: Math.min(...ribs.filter((r) => r.segs.length).map((r) => xs[r.s.col])), dur: 0 } : null;
      if (sw) sw.dur = Math.max(240, (SWEEP * (W - sw.xa)) / W);
      if (!W) return;
      render();
      kick();
    }
    const keyOf = (o) => (!o ? null : o.rib ? o.names : o.name);
    const findO = (k) => (k == null ? null : Array.isArray(k) ? ribs.find((r) => r.key === k.join('\u0001')) || null : byName.get(String(k)) || null);
    const setPin = (o) => { pinO = o || null; card.setAttribute('data-vzb-focus', JSON.stringify(keyOf(pinO))); };

    // 짚을 수 있는 곳의 순서: 노드(열마다 위에서 아래로), 그다음 리본(출발 열, 출발 높이 순서).
    let stops = [];
    function order() {
      const ns = nodes.slice().sort((a, b) => a.col - b.col || a.y - b.y), ls = ribs.slice().sort((a, b) => a.s.col - b.s.col || (a.gys ?? 0) - (b.gys ?? 0) || a.i - b.i);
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
      if (busy()) { t = Math.min(TOTAL, t + dt); if (t >= TOTAL) { playing = false; quiet = Math.max(quiet, performance.now() + HOLD); } }   // 다 그어진 전체 장면을 먼저 쉬어 보입니다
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
        if (!o.rib) {
          // 첫 열의 노드는 어디로 갔는지(다음 노드와 몫), 그 밖의 노드는 무엇으로 이루어졌는지(출발별 양과 몫)를 적습니다.
          const first = o.col === 0, rows = [], title = tx(d, '%1 · 전체의 %2', o.name, pct1(o.v / TOTALV));
          if (first) o.outs.slice().sort((a, b) => a.t.y - b.t.y).forEach((l) => rows.push({ tone: o.ord < 3 ? `f${o.ord + 1}` : 'fx', box: true, value: show(f, l.v), name: `→ ${l.t.name} · ${pct1(l.v / out(o))}` }));
          else {
            const by = new Map();
            o.st.forEach((q) => by.set(q.ns[0], (by.get(q.ns[0]) || 0) + q.v));
            by.forEach((v, n) => rows.push({ tone: n.col === 0 && n.ord < 3 ? `f${n.ord + 1}` : 'fx', box: true, value: show(f, v), name: `${n.name} · ${pct1(v / o.sv)}` }));
          }
          const tb = tipBody({ rows, note: tx(d, first ? '유출의 몫' : '출발별 몫') }, title);
          return { x: r.left + (gx(o.col) + (first ? NW : 0)) * k2, y: r.top + (o.y + o.v * ky / 2) * k2, side: first ? 'right' : 'left', label: title, value: tb.node, text: tb.text, avoid: tipPlace };
        }
        const rows = [{ tone: tone(o.ci).slice(4), box: true, value: pct1(o.v / out(o.s)), name: tx(d, '%s 유출 중', o.s.name) }, { tone: tone(o.ci).slice(4), box: true, value: pct1(o.v / inn(o.t)), name: tx(d, '%s 유입 중', o.t.name) }];
        const title = tx(d, '%1 · 전체의 %2', o.names.join(' → '), pct1(o.v / TOTALV));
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
      if (!o.rib) {
        const list = right ? o.outs : o.ins;
        if (list.length) { const big = list.reduce((a, b) => (b.v > a.v ? b : a)); to = right ? big.t : big.s; }
      } else to = right ? o.t : o.s;
      if (to) ctl.show(to.si);
    });
    // 누른 노드나 리본에 머뭅니다. 머물던 곳을 다시 누르거나 Esc를 누르면 전체 장면으로 돌아갑니다. 키보드는 화살표로 옮긴 곳에서 Enter나 스페이스로 머뭅니다.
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
    // 갤러리(data-vzb-loop): 다 그어진 뒤, 손을 대기 전과 손을 뗀 지 6초 뒤부터 전체 장면에서 시작해 마지막 열의 노드(무엇으로 이루어졌는지)에 이어 첫 열의 노드(어디로 갔는지)를 위에서부터 차례로 따라가 보이고 전체로 돌아옵니다.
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
