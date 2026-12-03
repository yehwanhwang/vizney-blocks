  // Sankey Trace: 여러 단계를 지나는 흐름을, 단계(열)마다 쌓은 노드와 노드 사이를 잇는 띠(폭이 값)로 그리는 생키 다이어그램입니다.
  // 데이터는 경로(paths: 지나간 노드의 이름과 값)로 받습니다(예: 앱 → 자사 창고 → 정시 배송 → 배송 완료, 780건). 띠의 값은 카드가 경로를 더해 구합니다.
  // 경로를 알아야 '이 결과에 이른 흐름이 어느 길로 왔는지'를 어림 없이 그릴 수 있기 때문입니다. 띠의 합(links: 출발 → 도착, 값)만 있으면 그것도 받되,
  // 노드에서 흐름이 고르게 섞인다고 보고 경로를 어림합니다(바로 이어진 띠는 정확하고, 두 단계 넘게 떨어진 띠는 어림값입니다).
  // 노드의 열은 가장 긴 경로를 따라 정하고(출발만 있는 노드가 첫 열), 노드의 크기는 들어온 값과 나간 값 가운데 큰 쪽입니다. 같은 열의 노드는 처음 나온 순서대로 위에서 아래로 놓고,
  // 높이는 연결된 노드의 가운데로 끌어당긴 뒤 겹치지 않게 벌립니다. 띠의 폭은 모든 열이 같은 눈금이라 열이 달라도 바로 견줍니다.
  // 머리의 큰 숫자는 전체(모든 경로의 합)이고, 노드나 띠를 짚으면 그곳을 지나는 양과 전체에서의 몫으로 바뀝니다.
  // 움직임 1 · 흐르는 결: 띠 안에 짧은 줄(결)이 왼쪽에서 오른쪽으로 흘러, 흐름의 방향과 양(띠가 넓을수록 결이 많습니다)을 보입니다. 결은 값이 아니라 방향을 알리는 표현이라
  // 띠의 폭 안에서만 흐르고, 화면에 들어올 때 · 짚은 곳이 바뀔 때 · 데이터가 바뀔 때 잠깐 흐른 뒤 잦아듭니다. 멈춘 장면은 보통의 생키 다이어그램입니다. 갤러리(data-vzb-loop)에서만 계속 흐릅니다.
  // 움직임 2 · 따라가기: 노드나 띠를 짚으면 그곳을 지나는 흐름이 앞뒤의 띠에서 각각 얼마인지를 첫째 색으로 겹쳐 그리고(띠의 폭 가운데 그 몫만큼), 경로 위 노드의 값도 그 양으로 바뀝니다.
  // 짚은 곳에서 한 단계씩 차례로 번집니다. 마우스를 올린 곳은 잠깐, 누른 곳(키보드는 Enter)은 머물고, 다시 누르거나 Esc를 누르면 전체 장면으로 돌아갑니다.
  // 처음은 아무 곳도 짚지 않은 전체 장면입니다(focus를 적은 화면만 그 노드에서 시작). 화면에 들어올 때는 띠가 왼쪽에서 오른쪽으로 한 번 그어집니다.
  // 툴팁은 짚은 곳의 값을 되풀이하지 않고 값이 어떻게 이루어졌는지 적습니다: 노드는 들어온 띠와 나간 띠의 값과 몫, 띠는 값과 출발 노드 유출 · 도착 노드 유입의 몫.
  // 위아래 화살표는 노드(열마다 위에서 아래로)에 이어 띠를 차례로 짚고, 좌우 화살표는 노드에서 가장 큰 띠를 따라 이웃 열의 노드로, 띠에서 출발 · 도착 노드로 옮깁니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 긋지 않고, 노드의 자리와 높이, 띠의 자리와 폭이 있던 곳에서 새 값으로 옮겨 갑니다(Move: 넘치지 않음).
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전까지 마지막 열의 노드를 작은 것부터 차례로 따라가 보이고 전체 장면으로 돌아옵니다.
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
    // 경로 목록 P: 경로마다 지나는 노드와 띠, 값. paths는 적힌 그대로이고, links만 있으면 노드에서 고르게 섞인다고 보고 만듭니다
    // (노드에 들어온 양이 나간 양보다 많으면 남는 만큼은 그 노드에서 끝나고, 나간 양이 더 많으면 모자란 만큼은 그 노드에서 시작합니다).
    const P = [];
    if (usePaths) {
      d.paths.forEach((q) => {
        if (!(+q.value > 0)) return;
        const ns = q.path.map((x) => byName.get(String(x)));
        P.push({ nodes: new Set(ns), links: new Set(ns.slice(1).map((n, k) => byKey.get(`${ns[k].name}\u0001${n.name}`))), v: +q.value });
      });
    } else {
      const walk = (n, amt, ns, ls) => {
        if (!(amt > 0)) return;
        const end = !n.outs.length ? amt : n.inV > n.outV && ls.length ? amt * (1 - n.outV / n.inV) : 0;
        if (end > 0) P.push({ nodes: new Set(ns), links: new Set(ls), v: end });
        n.outs.forEach((l) => walk(l.t, ((amt - end) * l.v) / n.outV, ns.concat(l.t), ls.concat(l)));
      };
      nodes.forEach((n) => { if (n.outV > n.inV) walk(n, n.outV - n.inV, [n], []); });
    }
    const TOTALV = P.reduce((a, q) => a + q.v, 0) || 1;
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
    // 머리의 큰 숫자: 전체(모든 경로의 합). 노드나 띠를 짚으면 그곳을 지나는 양과 전체에서의 몫입니다. 다른 대상의 값이므로 세지 않고 바로 적습니다.
    const fig = el('div', 'vzb-fig'), numEl = el('div', 'vzb-num'), numT = document.createTextNode(''), unitEl = el('span', 'vzb-unit'), dl = el('span', 'vzb-delta'), vs = el('span', 'vzb-vs');
    numEl.append(numT, unitEl);
    dl.append(vs);
    fig.append(numEl, dl);
    card.append(fig);
    function setFig(o) {
      const v = o ? o.v : TOTALV, [a, u] = f.parts(whole ? Math.round(v) : v);
      numT.nodeValue = a;
      unitEl.textContent = u;
      unitEl.style.display = u ? '' : 'none';
      vs.textContent = !o ? tx(d, '합계') : o.ins ? tx(d, '%1 · 전체의 %2', o.name, pct1(v / TOTALV)) : tx(d, '%1 → %2 · 전체의 %3', o.s.name, o.t.name, pct1(v / TOTALV));
    }
    setFig(null);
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
    const all = svgEl('g', {}), gBands = svgEl('g', {}), gLit = svgEl('g', {}), gFlow = svgEl('g', { class: 'vzb-sk-flow', opacity: 0 }), gNodes = svgEl('g', {}), gLabs = svgEl('g', {});
    all.append(gBands, gLit, gFlow, gNodes, gLabs);   // 띠 위에 짚은 곳을 지나는 몫(첫째 색)을, 그 위에 흐르는 결을 겹쳐 그립니다
    svg.append(defs, all);
    const hit = new Map();   // 눈에 보이는 요소 → 짚을 대상(노드 또는 띠)
    // 띠마다 짚은 곳을 지나는 몫을 그리는 겹(lit)을 두고, 띠와 노드마다 그 몫의 스프링(0~1: lf · nf), 갈 몫(la · na), 번지기 시작할 때(due)를 둡니다.
    // 노드에는 몫을 겹치지 않습니다. 들어오는 띠와 나가는 띠의 몫이 노드의 서로 다른 높이에 닿아, 노드 막대의 어느 높이에 칠해도 한쪽과는 어긋나기 때문입니다. 노드의 몫은 옆의 값으로 적습니다.
    const makeLink = (l) => {
      l.el = svgEl('path', { class: 'vzb-sk-band' });
      gBands.append(l.el);
      if (l.ghost) return;
      hit.set(l.el, l);
      l.lit = svgEl('path', { class: 'vzb-sk-lit' });
      gLit.append(l.lit);
      l.lf = { x: 0, v: 0 }; l.la = 0; l.due = 0;
      l.lg = svgEl('g', {});   // 이 띠의 결
      gFlow.append(l.lg);
      l.lanes = [];
    };
    // 결: 띠 안을 5px쯤의 간격으로 나눈 줄마다, 띠의 곡선을 따라가는 선에 짧은 줄과 긴 틈을 번갈아 둔 점선입니다. 점선의 시작 자리를 옮겨 흐르게 합니다.
    // 줄의 길이 · 틈 · 빠르기는 띠와 줄의 번호로 정해, 같은 화면을 다시 열어도 같은 결이 나옵니다. 띠가 넓을수록 줄이 많아 결의 수가 값에 비례합니다.
    const rnd = (k) => { let a = (k * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
    const LANE = 5;
    function relane(l) {
      const w = l.w, i = Math.min(1, w * 0.25), hh = Math.max(0, w - 2 * i), K = hh < 2.5 ? 0 : Math.max(1, Math.round(hh / LANE));
      if (l.lanes.length === K) return;
      l.lanes.forEach((z) => z.el.remove());
      l.lanes = Array.from({ length: K }, (_, j) => {
        const r = rnd(l.i * 97 + j * 13 + 5), a = 5 + r() * 11, g1 = 22 + r() * 60, b = 3 + r() * 7, g2 = 30 + r() * 80;
        const z = { el: svgEl('path', { class: `vzb-sk-lane is-a${1 + Math.floor(r() * 3)}`, 'stroke-dasharray': `${a.toFixed(1)} ${g1.toFixed(1)} ${b.toFixed(1)} ${g2.toFixed(1)}` }), q: (j + 0.5) / K, per: a + g1 + b + g2, ph: r() * 400, sp: 0.7 + r() * 0.7, lit: false };
        l.lg.append(z.el);
        return z;
      });
    }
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
      if (n.ghost) return;
      hit.set(n.el, n);
      n.nf = { x: 1, v: 0 }; n.na = 1; n.due = 0; n.on = false;   // 노드는 제 값 가운데 적을 몫(따라가지 않을 때는 1)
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
    let PAD = 18;   // 같은 열의 노드 사이 틈: 그래프 높이의 7%(10~18px). 틈이 넉넉해야 띠가 리본처럼 휘어 갈래가 읽힙니다
    let W = 0, H = 0, ky = 1, NW = 12, csz = 14, rm = 4, xs = [], tight = false;
    function place(h) {
      PAD = Math.max(10, Math.min(18, h * 0.07));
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
    // 닿은 노드의 값을 세는 시간 CNT. 갤러리에서는 HOLD마다 다음 노드를 따라가 보입니다.
    const T0 = motion(card).ms('lead'), FLOW = Math.max(1500, Math.min(2300, 1100 + 200 * C)), CNT = 520, HOLD = motion(card).ms('rest');
    const ACC = 0.2, VK = 1 / (1 - ACC / 2);
    const frontP = (p) => (p < ACC ? (0.5 * VK * p * p) / ACC : VK * (p - ACC / 2));
    const frontAt = (tt) => W * Math.min(1, frontP(clamp((tt - T0) / FLOW)));
    const timeAt = (x) => { const q = clamp(x / (W || 1)), p = q < 0.5 * VK * ACC ? Math.sqrt((2 * ACC * q) / VK) : q / VK + ACC / 2; return T0 + p * FLOW; };
    const TOTAL = T0 + FLOW + CNT + 80;
    let t = 0;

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
      NW = tight ? 6 : 8;
      place(h);
      links.forEach(relane);
      // 이름표: 첫 열은 노드의 왼쪽, 마지막 열은 오른쪽(바깥 여백), 나머지는 노드 오른쪽의 띠 위에 적습니다.
      // 자리에 따라 한 줄(이름 값) → 두 줄(이름 / 값) → 값만 → 적지 않음으로 줄입니다(적지 않은 것은 툴팁과 표에 남습니다). 다음 열의 노드를 넘어가거나 '…'만 남는 이름표는 적지 않습니다.
      const nmW = (n) => textW(n.name, 500, fam, csz), vlW = (n) => textW(valTxt(n.v), 700, fam, csz);
      const wide = (c) => Math.max(0, ...cols[c].map((n) => (tight ? Math.max(nmW(n), vlW(n)) : nmW(n) + 5 + vlW(n))));
      const Lm = Math.min(wide(0) + 10, w * 0.26), Rm = C > 1 ? Math.min(wide(C - 1) + 10, w * 0.32) : 0;
      const gap = C > 1 ? (w - Lm - Rm - NW) / (C - 1) : 0;
      xs = Array.from({ length: C }, (_, c) => Lm + c * gap);
      nodes.forEach((n) => {
        const edge = n.col === 0 || n.col === C - 1, cap = n.col === 0 ? Lm - 8 : n.col === C - 1 ? Rm - 8 : gap - NW - 9, nw = nmW(n), vw = vlW(n);
        n.cap = cap;
        n.mode = nw + 5 + vw <= cap ? 'one' : vw <= cap && (edge || nw <= cap) ? 'two' : vw <= cap ? 'val' : 'none';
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
        if (fin(q.nf)) { n.nf.x = q.nf; tracing = true; }
        if (near(n.sp.y, n.y, H) || near(n.sp.h, n.h, H) || near(n.sp.n, n.v, Math.max(1, n.v))) any = true;
      });
      links.forEach((l) => {
        const q = pl.get(l.key);
        pl.delete(l.key);
        l.o0 = q ? q.o : 0;
        if (l.o0 < 1) any = true;
        if (!q) return;
        l.sp = { sy: { x: q.sy, v: q.syv }, ty: { x: q.ty, v: q.tyv }, w: { x: q.w, v: q.wv } };
        if (fin(q.lf)) { l.lf.x = q.lf; tracing = true; }   // 켜져 있던 몫에서 새 몫으로 갑니다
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
      t = TOTAL;
      flowUntil = Math.max(flowUntil, m0 + 2200);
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
      links.forEach(relane);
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
          const tin = timeAt(xs[n.col]), o = moving && n.o0 < 1 ? oOf(n, k) : done ? 1 : clamp((t - tin + 40) / 200);
          return { name: n.name, col: n.col, o, nf: n.nf.x, y: nY(n), yv: n.sp ? n.sp.y.v : 0, h: nH(n), hv: n.sp ? n.sp.h.v : 0, n: n.sp ? n.sp.n.x : done ? n.v : part(n.v, easeOut(clamp((t - tin) / CNT))), nv: n.sp ? n.sp.n.v : 0 };
        }),
        links: links.map((l) => {
          const x0 = xs[l.s.col] + NW, x1 = xs[l.t.col], o = moving && l.o0 < 1 ? oOf(l, k) : done ? 1 : clamp((F - x0) / Math.max(1, x1 - x0));
          return { key: l.key, sc: l.s.col, tc: l.t.col, o, lf: l.lf.x, sy: lSY(l), syv: l.sp ? l.sp.sy.v : 0, ty: lTY(l), tyv: l.sp ? l.sp.ty.v : 0, w: lW(l), wv: l.sp ? l.sp.w.v : 0 };
        }),
      };
    });

    // 그리기: 띠(S자 곡선으로 두 노드를 잇는 띠, 위아래를 1px씩 줄여 이웃한 띠 사이에 카드 바탕색 틈을 둠) · 노드 · 이름과 값
    function drawLink(l) {
      const x0 = gx(l.s.col) + NW, x1 = gx(l.t.col), w = lW(l), i = Math.min(1, w * 0.25), a = lSY(l) + i, b = lTY(l) + i, hh = Math.max(0, w - 2 * i), xm = (x0 + x1) / 2;
      const band = (t2) => `M${fx(x0)},${fx(a)}C${fx(xm)},${fx(a)} ${fx(xm)},${fx(b)} ${fx(x1)},${fx(b)}L${fx(x1)},${fx(b + t2)}C${fx(xm)},${fx(b + t2)} ${fx(xm)},${fx(a + t2)} ${fx(x0)},${fx(a + t2)}Z`;
      l.el.setAttribute('d', band(hh));
      // 짚은 곳을 지나는 몫: 띠의 위쪽 가장자리부터 그 몫의 폭만큼 첫째 색을 겹칩니다.
      if (l.lit) { const lit = l.lf.x * w; l.lit.setAttribute('d', lit < 0.4 ? '' : band(Math.max(0.8, Math.min(hh, lit - i)))); }
      // 결: 줄마다 띠의 곡선을 따라가는 선. 첫째 색이 겹친 몫 안의 줄은 그 색 위에서 보이게 색을 바꿉니다.
      if (l.lanes) l.lanes.forEach((z) => {
        const oy = z.q * hh, lit = z.q < l.lf.x - 0.02;
        z.el.setAttribute('d', `M${fx(x0)},${fx(a + oy)}C${fx(xm)},${fx(a + oy)} ${fx(xm)},${fx(b + oy)} ${fx(x1)},${fx(b + oy)}`);
        if (lit !== z.lit) { z.lit = lit; z.el.classList.toggle('is-lit', lit); }
      });
    }
    let revealing = false;
    function render() {
      if (!W) return;
      const F = frontAt(t), shown = F < W;
      clipR.setAttribute('width', fx(F));
      clipR.setAttribute('height', H + 16);
      if (shown !== revealing) { revealing = shown; [gBands, gLit, gFlow].forEach((g) => { if (shown) g.setAttribute('clip-path', `url(#${cid})`); else g.removeAttribute('clip-path'); }); }
      links.concat(ghosts.links).forEach(drawLink);
      // 이름표 높이: 노드의 가운데에 맞추되, 열 안에서 위아래 이름표가 겹치면 아래쪽을 밀어 내립니다(그래프 바닥을 넘으면 위로 올립니다). 두 줄 이름표는 두 줄의 높이로 셉니다.
      const lh = csz + 3, labY = new Map(), modeOf = (n) => (n.ghost ? 'one' : n.mode || 'one'), lhOf = (n) => (modeOf(n) === 'two' ? 2 : modeOf(n) === 'none' ? 0 : 1) * lh;
      cols.forEach((c, ci) => {
        const group = c.concat(ghosts.nodes.filter((g) => g.col === ci)).map((n) => ({ n, y: nY(n) + nH(n) / 2, h: lhOf(n) })).sort((a, b) => a.y - b.y);
        group.forEach((g, k) => { if (k) { const lim = group[k - 1].y + (group[k - 1].h + g.h) / 2; if (g.y < lim) g.y = lim; } });
        for (let k = group.length - 1; k >= 0; k--) { const lim = k === group.length - 1 ? H - group[k].h / 2 : group[k + 1].y - (group[k + 1].h + group[k].h) / 2; if (group[k].y > lim) group[k].y = lim; }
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
        // 값: 경로를 따라가는 동안, 경로 위의 노드는 그 노드를 지나는 양(제 값 가운데 짚은 곳을 지나는 몫)을 적습니다.
        // 보이던 값에서 그 양으로 띠의 겹과 같은 스프링 · 같은 때에 옮겨 가고(0으로 떨어졌다 다시 세지 않습니다), 전체 장면으로 돌아갈 때는 제 값으로 돌아갑니다.
        const base = n.ghost ? n.v : n.sp ? n.sp.n.x : part(n.v, easeOut(e)), val = n.ghost ? base : base * n.nf.x, vt = valTxt(whole ? Math.round(val) : val);
        const first = n.col === 0, mode = modeOf(n), two = mode === 'two', cap = n.cap == null ? 80 : n.cap;
        const nmt = mode === 'one' ? n.name : two ? fit(n.name, csz, cap) : '', vtt = mode === 'none' ? '' : vt;
        if (n.nmT !== nmt) { n.nmT = nmt; n.nm.textContent = nmt; }
        if (n.vlT !== vtt) { n.vlT = vtt; n.vl.textContent = vtt; }
        const lx = fx(first ? x - 6 : x + NW + 6), by = labY.get(n) + (csz === 14 ? 5 : 4);
        n.tx.setAttribute('x', lx);
        n.tx.setAttribute('y', fx(two ? by - lh / 2 : by));
        if (two) { n.vl.setAttribute('x', lx); n.vl.setAttribute('dy', lh); n.vl.removeAttribute('dx'); }
        else { n.vl.removeAttribute('x'); n.vl.removeAttribute('dy'); n.vl.setAttribute('dx', nmt ? 5 : 0); }
        if (!moving) { n.el.setAttribute('opacity', op); n.lg.setAttribute('opacity', op); }
      });
    }

    // 따라가기: 노드나 띠를 짚으면, 그곳을 지나는 경로만 모아 띠마다 · 노드마다 더합니다. 그 양이 그 띠와 노드에서 '짚은 곳을 지나는 몫'입니다.
    function amounts(o) {
      const la = new Map(), na = new Map(), hop = new Map(), c0 = o.ins ? o.col : o.s.col, c1 = o.ins ? o.col : o.t.col;
      const far = (c) => (c < c0 ? c0 - c : c > c1 ? c - c1 : 0);
      P.forEach((q) => {
        if (!(o.ins ? q.nodes.has(o) : q.links.has(o))) return;
        q.links.forEach((l) => { la.set(l, (la.get(l) || 0) + q.v); hop.set(l, Math.min(far(l.s.col), far(l.t.col)) + (l === o || l.s === o || l.t === o ? 0 : 1)); });
        q.nodes.forEach((n) => { na.set(n, (na.get(n) || 0) + q.v); hop.set(n, far(n.col)); });
      });
      return { la, na, hop };
    }
    // 겹의 몫은 값이라 Move로 갑니다(넘치지 않음). 짚은 곳에서 한 단계 멀어질 때마다 STEP만큼 늦게 번져, 경로를 따라 퍼져 나가는 것으로 보입니다.
    const STEP = 70;
    let atO = null, pinO = null, tracing = false, quiet = 0;
    const touch = () => { quiet = performance.now() + 6000; };
    function snapTrace() {
      links.forEach((l) => { l.lf.x = l.la; l.lf.v = 0; });
      nodes.forEach((n) => { n.nf.x = n.na; n.nf.v = 0; });
    }
    function setTrace(o) {
      o = o || null;
      if (o === atO) return;
      atO = o;
      const now = performance.now(), A = atO ? amounts(atO) : null;
      links.forEach((l) => { const a = A ? A.la.get(l) || 0 : 0; l.la = Math.min(1, a / l.v); l.due = a > 0 ? now + (A.hop.get(l) || 0) * STEP : 0; });
      nodes.forEach((n) => { const a = A ? A.na.get(n) || 0 : 0; n.on = a > 0; n.na = n.on && n.v > 0 ? Math.min(1, a / n.v) : 1; n.due = n.on ? now + (A.hop.get(n) || 0) * STEP : 0; });
      svg.classList.toggle('is-trace', !!atO);
      setFig(atO);
      pulse(2600);
      nodes.forEach((n) => { n.el.classList.toggle('is-lit', n.on); n.lg.classList.toggle('is-lit', n.on); n.lg.classList.toggle('is-on', n === atO); n.el.classList.toggle('is-on', n === atO); });
      if (!inView || !W) snapTrace();   // 화면 밖에서는 번지지 않고 바로 그립니다
      tracing = true;
      if (W) render();
      kick();
    }
    function stepTrace(dt) {
      const now = performance.now();
      let more = false;
      const go = (sp, to, due) => {
        if (now < due) { more = true; return; }
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > 0.00008 || Math.abs(sp.v) > 0.002) more = true; else { sp.x = to; sp.v = 0; }
      };
      links.forEach((l) => go(l.lf, l.la, l.due));
      nodes.forEach((n) => go(n.nf, n.na, n.due));
      return more;
    }
    // 머무는 곳(pin): 마우스를 올린 곳은 잠깐 따라가는 것이라 벗어나면 머물던 곳으로(없으면 전체 장면으로) 돌아가고, 누른 곳만 머뭅니다. 카드 요소에 적어 두어, 데이터가 바뀌어 다시 그려도 이어 갑니다.
    const keyOf = (o) => (!o ? null : o.ins ? o.name : [o.s.name, o.t.name]);
    const findO = (k) => (k == null ? null : Array.isArray(k) ? byKey.get(`${k[0]}\u0001${k[1]}`) || null : byName.get(String(k)) || null);
    const setPin = (o) => { pinO = o || null; card.setAttribute('data-vzb-focus', JSON.stringify(keyOf(pinO))); };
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
      t = Math.min(TOTAL, t + dt);
      if (t >= TOTAL) playing = false;
    }
    // 흐르는 결: 잠깐 흐르고 잦아듭니다(pulse). 갤러리에서는 마우스 · 포커스로 멈춰 둔 동안이 아니면 계속 흐릅니다. 나타나고 사라지는 것은 Fade의 두 배 시간이고, 빠르기도 함께 줄어듭니다.
    const SPEED = 0.115;   // 결의 빠르기(px/ms)
    let flowUntil = 0, flowA = 0, flowX = 0;
    const flowWant = () => inView && (performance.now() < flowUntil || (loop && !holds.size));
    function pulse(ms) { flowUntil = Math.max(flowUntil, performance.now() + ms); kick(); }
    function stepFlow(dt) {
      const want = flowWant() ? 1 : 0, k = dt / (FADE * 2);
      flowA = want > flowA ? Math.min(1, flowA + k) : Math.max(0, flowA - k);
      flowX += dt * SPEED * (0.25 + 0.75 * flowA);
      gFlow.setAttribute('opacity', flowA.toFixed(3));
      if (flowA <= 0) return;
      links.forEach((l) => l.lanes.forEach((z) => { const off = (z.ph + flowX * z.sp) % z.per; z.el.setAttribute('stroke-dashoffset', (z.per - off).toFixed(1)); }));
    }
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { lastStamp = 0; return; }
      const dt = lastStamp ? Math.min(64, stamp - lastStamp) : 16;
      lastStamp = stamp;
      if (moving) stepMove(dt);   // 옮겨 가기는 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다
      else if (busy()) advance(dt);
      const draw = moving || busy() || tracing;
      if (tracing) tracing = stepTrace(dt);   // 따라가기는 조작에 대한 답이라, 재생이 멈춰 있어도 갑니다
      if (draw) render();   // 결만 흐르는 동안에는 띠와 노드를 다시 그리지 않습니다
      stepFlow(dt);
      if (moving || busy() || tracing || flowA > 0 || flowWant()) raf = requestAnimationFrame(tick); else lastStamp = 0;
    }
    function kick() { if (!raf && inView && card.isConnected && (moving || busy() || tracing || flowA > 0 || flowWant())) raf = requestAnimationFrame(tick); }
    function restart() { if (moving) settle(); t = 0; }
    function play() { restart(); playing = true; lastStamp = 0; pulse(TOTAL + 2600); render(); kick(); }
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
    // 툴팁은 그래프 안에서(머리의 제목 · 부제를 덮지 않게), 이름표(경로 위의 이름표를 더 무겁게)를 가장 덜 덮는 자리에 둡니다.
    const tipPlace = () => { const r = plot.getBoundingClientRect(); return { rects: labRects(), within: { left: r.left - 8, right: r.right + 8, top: r.top - 8, bottom: r.bottom + 8 } }; };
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
        touch();
        setTrace(o);
        if (o.ins) {
          const rows = [];
          o.ins.slice().sort((a, b) => a.s.y - b.s.y).forEach((l) => rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `← ${l.s.name} · ${pct1(l.v / inn(o))}` }));
          o.outs.slice().sort((a, b) => a.t.y - b.t.y).forEach((l) => rows.push({ tone: 'f1', box: true, value: show(f, l.v), name: `→ ${l.t.name} · ${pct1(l.v / out(o))}` }));
          const tb = tipBody({ rows, note: tx(d, o.ins.length && o.outs.length ? '유입 · 유출의 몫' : o.ins.length ? '유입의 몫' : '유출의 몫') }, o.name);
          const first = o.col === 0, x = gx(o.col) + (first ? NW : 0);
          return { x: r.left + x * k2, y: r.top + (nY(o) + nH(o) / 2) * k2, side: first ? 'right' : 'left', label: o.name, value: tb.node, text: tb.text, avoid: tipPlace };
        }
        const rows = [{ tone: 'f1', box: true, value: pct1(o.v / out(o.s)), name: tx(d, '%s 유출 중', o.s.name) }];
        if (o.t.ins.length > 1) rows.push({ tone: 'f1', box: true, value: pct1(o.v / inn(o.t)), name: tx(d, '%s 유입 중', o.t.name) });
        const tb = tipBody({ value: show(f, o.v), big: true, rows }, `${o.s.name} → ${o.t.name}`);
        const mx = (gx(o.s.col) + NW + gx(o.t.col)) / 2;
        return { x: r.left + mx * k2, y: r.top + ((lSY(o) + lTY(o)) / 2 + lW(o) / 2) * k2, side: mx < W / 2 ? 'right' : 'left', label: `${o.s.name} → ${o.t.name}`, value: tb.node, text: tb.text, avoid: tipPlace };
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
    order();
    if (live) t = TOTAL;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    // 처음부터 따라갈 곳: 보는 사람이 머물던 곳(카드 요소의 data-vzb-focus)이 있으면 그것, 없으면 focus(노드의 이름). 둘 다 없으면 전체 장면입니다.
    {
      const saved = card.getAttribute('data-vzb-focus');
      let o = null;
      if (saved != null) { try { o = findO(JSON.parse(saved)); } catch (e) { o = null; } } else o = findO(d.focus);
      if (o) { pinO = o; setTrace(o); snapTrace(); }   // 처음에는 번지지 않고 그 장면으로 시작합니다(앞 장면을 받았으면 begin이 거기서 이어 갑니다)
    }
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
    // 갤러리(data-vzb-loop): 다 그어진 뒤, 손을 대기 전과 손을 뗀 지 6초 뒤부터 전체 장면에서 시작해 마지막 열의 노드를 작은 것부터 차례로 따라가 보이고 전체로 돌아옵니다.
    if (loop) {
      let k = 0;
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        if (!inView || playing || moving || holds.size || t < TOTAL || performance.now() < quiet) return;
        const tour = [null, ...cols[C - 1].slice().sort((a, b) => a.v - b.v)];
        k = (k + 1) % tour.length;
        pinO = tour[k];   // 갤러리의 둘러보기는 카드 요소에 적지 않습니다
        setTrace(pinO);
      }, HOLD);
    }
  });
