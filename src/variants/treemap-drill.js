  // Treemap Drill: 한 시점의 전체를 많은 항목(10~30개)으로 나눠 면적으로 그리고, 그룹을 눌러 그 안으로 들어가 보는 트리맵입니다
  // (예: 주제별 문의 건수의 주제 → 세부 주제). 항목(items)은 그룹이고 그룹마다 children(세부 항목)을 둡니다. children이 없으면 그 항목 하나가 칸 하나입니다.
  // 칸의 면적이 값입니다. 그룹은 큰 순서로 정사각형에 가깝게 나눠 놓고(squarified), 그룹 안의 칸도 같은 방식으로 나눕니다. 비중(전체 · 그룹 안)은 카드가 계산합니다.
  // 색: 전체 그룹 화면에서는 짚은 그룹(focus, 비우면 가장 큰 그룹)의 칸만 첫째 데이터 색이고, 나머지 그룹은 글자색을 옅게 깐 회색 단계입니다(큰 그룹부터 진하게).
  // 그룹에 들어가 다 넓어진 뒤에는 누르고 들어간 칸(없으면 가장 큰 칸) 하나만 첫째 색이고, 나머지 칸은 그 그룹 안의 큰 순서로 회색 단계입니다. 색은 서서히 바꾸지 않고 바로 바꿉니다.
  // 칸 사이는 카드 바탕색 2px, 그룹 사이는 4px 선이라 그룹이 또렷이 갈립니다.
  // 글: 전체 그룹 화면은 그룹마다 가장 큰 칸에 그룹 이름(굵게)과 그룹 합계만 적고, 칸마다의 이름과 값은 그룹에 들어간 뒤에 적습니다.
  // 자리가 모자라면 14px을 12px로 줄이고, 그래도 들어가지 않는 이름 · 값은 적지 않고 툴팁에 남깁니다(툴팁이 그 값도 적습니다).
  // 움직임: 화면에 보이면 칸이 제 그룹의 왼쪽 위 모서리에서 차례로 자라 자리를 잡고 멈춥니다(Seq, 값이라 넘치지 않는 Move). 큰 숫자는 보이는 면적을 따라 셉니다.
  // 그룹이나 그 안의 칸을 누르면(키보드는 칸을 짚고 Enter) 그 그룹이 판 전체로 넓어지고(넓이가 값이라 Move, 나머지 그룹은 흐려집니다),
  // 큰 숫자 뒤의 경로(전체 › 그룹)가 지금 단계를 알립니다. 들어간 뒤에는 '전체'가 단추라, 누르거나 Esc를 누르면 전체 그룹으로 돌아옵니다.
  // 칸에 마우스를 올리거나 포커스하면 그 칸에 글자색 테두리를 두르고, 툴팁이 칸이 그룹 안에서 · 전체에서 몇 %인지 적습니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 자라지 않고, 칸이 화면에 있던 자리와 크기에서 새 자리로 옮겨 가며(Move) 보는 사람이 들어간 그룹과 짚은 칸을 이어 갑니다.
  // 같은 이름의 칸(그룹 이름 + 칸 이름)이 같은 칸이고, 새 칸은 제자리에서 자라며 빠진 칸은 흐려집니다. 카드 크기가 달라지면 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전까지 그룹 하나씩 들어갔다 나오기를 되풀이합니다.
  mount('treemap-drill', (card, d, f) => {
    // 걸러서 남은 항목이 없을 때(items가 빈 배열이거나 모든 값이 0)는 오류가 아니라 빈 화면입니다.
    const none = () => { head(card, d, f, null); card.append(el('p', 'vzb-tm-none', tx(d, '표시할 항목이 없습니다.'))); keep(card, () => ({ inView: true, leaves: [] })); };
    if (!Array.isArray(d.items)) throw new Error(tx(d, 'items에 항목을 적으세요.'));
    if (!d.items.length) { none(); return; }
    const named = (x) => x && x.name != null && x.name !== '';
    const groups = [];
    d.items.filter(named).forEach((it) => {
      const kids = Array.isArray(it.children) ? it.children.filter(named) : [];
      const rows = kids.length ? kids : [it];
      if (rows.some((c) => !fin(c.value) || +c.value < 0)) throw new Error(tx(d, 'items의 value에 0 이상의 값을 적으세요.'));
      groups.push({ name: String(it.name), solo: !kids.length, rows: rows.map((c) => ({ name: String(c.name), value: +c.value })) });
    });
    groups.forEach((g) => { g.value = g.rows.reduce((a, c) => a + c.value, 0); g.rows.sort((a, b) => b.value - a.value); });
    const gs = groups.filter((g) => g.value > 0).sort((a, b) => b.value - a.value);
    const total = gs.reduce((a, g) => a + g.value, 0);
    if (!gs.length) { none(); return; }
    // 칸: 그룹 순서(큰 것부터), 그 안에서 큰 것부터. key는 그룹 이름과 칸 이름(같은 이름이 겹치면 번호를 붙입니다).
    const leaves = [], seenKey = {};
    gs.forEach((g, gi) => {
      g.k = gi; g.share = g.value / total; g.leaves = [];
      g.rows.forEach((c) => {
        const base = `${g.name}\n${c.name}`, l = { k: leaves.length, gi, g, name: c.name, v: c.value, pos: c.value > 0, key: `${base}\n${(seenKey[base] = (seenKey[base] || 0) + 1)}` };
        l.sh = l.v / total; l.sp = l.v / g.value;
        g.leaves.push(l.k); leaves.push(l);
      });
      g.on = g.leaves.filter((k) => leaves[k].pos);
      g.first = g.on[0];
      g.solo = g.solo || g.on.length < 2 && g.rows.length < 2;
    });
    const G = gs.length, N = leaves.length, whole = leaves.every((l) => Number.isInteger(l.v));
    const pct1 = (s) => `${num(s * 100, 1)}%`;
    const canZoom = (gi) => G > 1 && gi >= 0 && !gs[gi].solo;
    const nameAt = (n) => gs.findIndex((g) => g.name === String(n));
    // 짚은 그룹(pick)과 들어간 그룹(zoom): 보는 사람이 고른 것은 카드 요소에 적어 두어, 데이터가 바뀌어 다시 그려도 이어 갑니다.
    const savedPick = nameAt(card.getAttribute('data-vzb-pick')), savedZoom = nameAt(card.getAttribute('data-vzb-zoom'));
    let pick = savedPick >= 0 ? savedPick : Math.max(0, nameAt(d.focus)), zoom = canZoom(savedZoom) ? savedZoom : -1;
    if (zoom >= 0) pick = zoom;
    const hot = () => (zoom >= 0 ? zoom : pick);
    // 들어간 그룹 안에서 짚은 칸(tile): 누르고 들어간 칸, 없으면 그 그룹에서 가장 큰 칸. 들어간 그룹이 판을 다 채운 뒤에(narrow) 이 칸만 첫째 색으로 남습니다.
    const leafAt = (gi, n) => (gi >= 0 ? gs[gi].on.find((k) => leaves[k].name === String(n)) : undefined);
    let tile = zoom >= 0 ? (leafAt(zoom, card.getAttribute('data-vzb-tile')) ?? gs[zoom].first) : -1, narrow = zoom >= 0;

    // 머리: 제목 · 부제, 그 아래 보이는 범위의 큰 숫자(전체 또는 들어간 그룹의 값)와 경로 · 설명. 다시 보기 단추는 머리의 오른쪽 위입니다.
    head(card, d, f, null);
    const hd = card.querySelector('.vzb-hd');
    const iconBtn = (cls, label, paths) => {
      const b = el('button', cls);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      const ic = svgEl('svg', { class: 'vzb-tm-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
      paths.forEach((p) => ic.append(svgEl('path', { d: p })));
      b.append(ic);
      hd.append(b);
      return b;
    };
    const btn = iconBtn('vzb-tm-btn', tx(d, '처음부터 다시'), ['M3.7 9a4.4 4.4 0 1 0 1.2-4.2', 'M4.6 2.6v2.6h2.6']);
    const fig = el('div', 'vzb-fig'), numEl = el('div', 'vzb-num vzb-tm-num'), numT = document.createTextNode(''), unitEl = el('span', 'vzb-unit');
    const dl = el('span', 'vzb-delta'), vs = el('span', 'vzb-vs');
    // 경로: 큰 숫자 뒤에 지금 보는 단계를 '전체 › 그룹'으로 적습니다. 그룹에 들어가면 '전체'가 단추가 되어, 누르면 전체 그룹으로 돌아갑니다.
    const nav = el('span', 'vzb-tm-path'), back = el('button', 'vzb-tm-crumb', tx(d, '전체')), sep = el('span', 'vzb-tm-sep', '›'), cur = el('span', 'vzb-tm-cur');
    back.type = 'button';
    sep.setAttribute('aria-hidden', 'true');
    nav.append(back, sep, cur);
    numEl.append(numT, unitEl);
    dl.append(vs);
    fig.append(numEl, nav, dl);
    card.append(fig);
    let figKey = '';
    const scopeValue = () => (zoom >= 0 ? gs[zoom].value : total);
    function setFig(v) {
      const [a, u] = f.parts(whole ? Math.round(v) : v);
      const text = zoom >= 0 ? tx(d, '전체의 %s', pct1(gs[zoom].share)) : `${tx(d, G === 1 ? '%s개 그룹|1' : '%s개 그룹', G)} · ${tx(d, N === 1 ? '%s개 항목|1' : '%s개 항목', N)}`;
      const k = `${a}|${u}|${text}`;
      if (k === figKey) return;
      figKey = k;
      numT.nodeValue = a;
      unitEl.textContent = u;
      unitEl.style.display = u ? '' : 'none';
      vs.textContent = text;
    }

    const foot = el('div', 'vzb-foot vzb-fill vzb-tm');
    const plot = el('div', 'vzb-plot vzb-tm-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    const svg = svgEl('svg', { class: 'vzb-tm-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(plot);
    card.append(foot);
    const say = el('span', 'vzb-sr');   // 들어가고 나온 것을 화면 낭독기에 알립니다
    say.setAttribute('aria-live', 'polite');
    card.append(say);
    const describe = () => plot.setAttribute('aria-label', zoom >= 0
      ? tx(d, '%1. %2: 항목 %3개, 전체의 %4입니다. 좌우 화살표로 항목을 옮기고 Esc로 전체 그룹으로 돌아갑니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', gs[zoom].name, gs[zoom].on.length, pct1(gs[zoom].share))
      : tx(d, '%1. 그룹 %2개, 항목 %3개. 가장 큰 그룹은 %4(%5)입니다. 좌우 화살표로 항목을 옮기고 Enter로 그 그룹에 들어가며 Esc로 돌아옵니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', G, N, gs[0].name, pct1(gs[0].share)));
    // 화면 낭독기용 표: 그룹 · 항목 · 값 · 전체 비중 · 그룹 안 비중
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '그룹'), tx(d, '이름'), tx(d, '값'), tx(d, '전체 비중'), tx(d, '그룹 안 비중')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    leaves.forEach((l) => { const tr = el('tr'); tr.append(el('th', null, l.g.name), el('td', null, l.name), el('td', null, show(f, l.v)), el('td', null, pct1(l.sh)), el('td', null, pct1(l.sp))); table.append(tr); });
    const trT = el('tr');
    trT.append(el('th', null, tx(d, '합계')), el('td', null), el('td', null, show(f, total)), el('td', null, '100%'), el('td', null));
    table.append(trT);
    sr.append(table);
    card.append(sr);

    // 그림(아래부터): 칸 · 그룹 사이를 굵게 끊는 카드 바탕색 선 · 칸의 글(이름 · 값, 전체 그룹 화면은 그룹 이름 · 합계)
    const cellsG = svgEl('g', {}), outsG = svgEl('g', {}), labsG = svgEl('g', {});
    leaves.forEach((l) => {
      l.g$ = svgEl('g', { class: 'vzb-tm-leaf' });
      l.rect = svgEl('rect', { class: `vzb-tm-tile vzb-tm-g${Math.min(l.gi, 7)}` });
      l.tN = svgEl('text', { class: 'vzb-tm-lab vzb-tm-nm' }); l.tN2 = svgEl('text', { class: 'vzb-tm-lab vzb-tm-nm is-sm' }); l.tV = svgEl('text', { class: 'vzb-tm-lab vzb-tm-vl' });
      l.gl = svgEl('g', { class: 'vzb-tm-leaf' });   // 칸의 글은 그룹 사이 선 위에 둡니다(그룹 이름이 그룹의 폭을 쓸 때 옆 칸에 가리지 않게)
      l.g$.append(l.rect);
      l.gl.append(l.tN, l.tN2, l.tV);
      cellsG.append(l.g$);
      labsG.append(l.gl);
      l.cls = (c, on) => { l.g$.classList.toggle(c, on); l.gl.classList.toggle(c, on); };
      l.s = [0, 0, 0, 0].map(() => ({ x: 0, v: 0 }));
      l.t = [0, 0, 0, 0];
      l.go = true;
      l.lab = { nm: 0, l2: '', val: false, ny: 0, vy: 0 };
    });
    gs.forEach((g) => { g.out = svgEl('rect', { class: 'vzb-tm-out' }); outsG.append(g.out); });
    const ring = svgEl('rect', { class: 'vzb-tm-ring' });   // 마우스를 올린 칸의 글자색 테두리: 그룹 사이 선에 가리지 않게 맨 위에, 칸 안쪽으로 그립니다
    labsG.prepend(ring);
    svg.append(cellsG, outsG, labsG);
    let hov = -1;

    // 칸 나누기(squarified): 값(큰 순서)을 x, y, w, h 안에 가로세로 비율이 1에 가까운 칸으로 나눕니다. 값이 0인 항목은 null입니다.
    function squarify(vals, x, y, w, h) {
      const out = vals.map(() => null), idx = vals.map((v, i) => i).filter((i) => vals[i] > 0), sum = idx.reduce((a, i) => a + vals[i], 0);
      if (!sum || w <= 0 || h <= 0) return out;
      const sc = (w * h) / sum;
      const worst = (row, side) => {
        let s = 0, mx = 0, mn = Infinity;
        row.forEach((j) => { const a = vals[j] * sc; s += a; mx = Math.max(mx, a); mn = Math.min(mn, a); });
        return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
      };
      let i = 0;
      while (i < idx.length) {
        const side = Math.min(w, h), row = [idx[i++]];
        while (i < idx.length && worst(row.concat(idx[i]), side) <= worst(row, side)) row.push(idx[i++]);
        const area = row.reduce((a, j) => a + vals[j] * sc, 0);
        if (w >= h) {
          const cw = area / h; let cy = y;
          row.forEach((j) => { const ch = (vals[j] * sc) / cw; out[j] = [x, cy, cw, ch]; cy += ch; });
          x += cw; w -= cw;
        } else {
          const ch = area / w; let cx = x;
          row.forEach((j) => { const cw = (vals[j] * sc) / ch; out[j] = [cx, y, cw, ch]; cx += cw; });
          y += ch; h -= ch;
        }
      }
      return out;
    }
    const fx = (v) => v.toFixed(1);
    const M = motion(card), MOVE = M.pair('move');
    let PW = 0, PH = 0, RM = 3, fam = '', R0 = null, RZ = {}, kind = MOVE;
    const centre = (r) => [r[0] + r[2] / 2, r[1] + r[3] / 2, 0, 0];
    // 한 화면의 칸 자리: 전체 그룹(R0)과, 그룹 하나가 판 전체를 쓸 때(RZ). 값이 0인 칸은 그룹(판)의 가운데에 넓이 없이 둡니다.
    function place(vals, rect, ids) {
      const r = squarify(vals, ...rect), out = {};
      ids.forEach((k, j) => { out[k] = r[j] || centre(rect); });
      return out;
    }
    function build() {
      const GR = squarify(gs.map((g) => g.value), 0, 0, PW, PH), L = {};
      gs.forEach((g, gi) => Object.assign(L, place(g.leaves.map((k) => leaves[k].v), GR[gi], g.leaves)));
      R0 = { G: GR, L };
      RZ = {};
    }
    const zr = (gi) => RZ[gi] || (RZ[gi] = place(gs[gi].leaves.map((k) => leaves[k].v), [0, 0, PW, PH], gs[gi].leaves));
    const rectOf = (l) => (zoom >= 0 && l.gi === zoom ? zr(zoom)[l.k] : R0.L[l.k]);
    // 칸 안의 글: 이름(14px, 안 들어가면 12px, 그래도 안 들어가면 12px 두 줄)과 값(12px). 이름이 들어가지 않으면 아무것도 적지 않고 툴팁이 값을 적습니다.
    // 전체 그룹 화면은 그룹을 읽는 화면이라, 그룹마다 가장 큰 칸(그룹의 왼쪽 위)에 그룹 이름(굵게)과 그룹 합계만 적습니다. 그 칸에 들어가지 않으면 그룹의 폭으로 잽니다.
    // 칸마다의 이름과 값은 그룹에 들어가 칸이 커진 뒤에 적습니다. 작은 칸에 이름이 들쭉날쭉 들어가 빈 칸이 섞이는 것을 막기 위해서입니다.
    const NONE = { nm: 0, l2: '', val: false, ny: 0, vy: 0 };
    function plan(name, vt, wt, rs) {
      const w12 = (t) => textW(t, wt, fam, 12);
      const lay = (r) => {
        const aw = r[2] - 2 - 14, ah = r[3] - 2;
        let c = 8;
        const o = { nm: 0, l2: '', val: false, ny: 0, vy: 0 };
        const z = [14, 12].find((t) => textW(name, wt, fam, t) <= aw && c + (t === 14 ? 20 : 16) + 5 <= ah);
        const words = name.split(' ');
        let cut = 0;
        if (!z && c + 32 + 5 <= ah) for (let i = 1; i < words.length && !cut; i++) if (w12(words.slice(0, i).join(' ')) <= aw && w12(words.slice(i).join(' ')) <= aw) cut = i;
        if (!z && !cut) return null;
        o.nm = z || 12; o.ny = c + Math.round(o.nm * 0.82);
        if (cut) { o.l2 = words.slice(cut).join(' '); o.first = words.slice(0, cut).join(' '); c += 16; }
        c += o.nm === 14 ? 20 : 16;
        if (c + 16 + 5 <= ah && textW(vt, 400, fam, 12) <= aw) { o.val = true; o.vy = c + 10; }
        return o;
      };
      for (const r of rs) { const o = lay(r); if (o) return o; }
      return NONE;
    }
    // 자리 잡기: 지금 화면(zoom)에 맞는 칸의 목표 자리 · 글 · 흐림. 움직이는 동안 글은 숨고, 자리를 잡으면 나타납니다.
    function retarget() {
      leaves.forEach((l) => { l.t = rectOf(l); });
      leaves.forEach((l) => {
        l.cls('is-off', zoom >= 0 && l.gi !== zoom);
        if (zoom >= 0 && l.gi !== zoom) return;   // 흐려지는 그룹은 적혀 있던 글 그대로 흐려집니다
        if (!settled(l)) l.cls('is-moving', true);   // 옮겨 갈 칸의 글은 바로 숨깁니다(옛 자리에 새 글이 비치지 않게)
        const grp = zoom < 0, lead = grp && l.k === l.g.first, nm = grp ? l.g.name : l.name;
        l.vt = grp ? show(f, l.g.value) : show(f, l.v);
        l.lab = grp && !lead ? NONE : plan(nm, l.vt, grp ? 700 : 400, grp ? [l.t, R0.G[l.gi]] : [l.t]);
        l.tN.textContent = l.lab.nm ? (l.lab.l2 ? l.lab.first : nm) : '';
        l.tN2.textContent = l.lab.l2;
        l.tN.classList.toggle('is-sm', l.lab.nm === 12);
        l.tN.classList.toggle('is-g', grp); l.tN2.classList.toggle('is-g', grp);
        l.tV.textContent = l.lab.val ? l.vt : '';
      });
      gs.forEach((g) => g.out.classList.toggle('is-off', zoom >= 0 && g.k !== zoom));
    }    // 색: 전체 그룹 화면과 그룹이 넓어지는 동안은 짚은 그룹의 칸이 모두 첫째 색입니다(어느 그룹이 넓어지는지 따라가게).
    // 다 넓어진 뒤에는 짚은 칸만 첫째 색으로 남고, 나머지 칸은 그 그룹 안의 큰 순서로 회색 단계가 됩니다(Fade).
    function paint() {
      const h = hot(), one = zoom >= 0 && narrow;
      leaves.forEach((l) => {
        l.cls('is-hot', one ? l.k === tile : l.gi === h);
        l.rect.setAttribute('class', `vzb-tm-tile vzb-tm-g${Math.min(one && l.gi === zoom ? l.g.leaves.indexOf(l.k) : l.gi, 7)}`);
      });
      back.disabled = zoom < 0;   // 전체 그룹 화면에서는 '전체'가 지금 단계라 단추가 아닙니다
      if (zoom < 0) { back.removeAttribute('aria-label'); back.setAttribute('aria-current', 'true'); } else { back.setAttribute('aria-label', tx(d, '전체 그룹으로 돌아가기')); back.removeAttribute('aria-current'); }
      sep.hidden = cur.hidden = zoom < 0;
      cur.textContent = zoom >= 0 ? gs[zoom].name : '';
    }
    const snap = () => leaves.forEach((l) => { l.s.forEach((s, i) => { s.x = l.t[i]; s.v = 0; }); l.go = true; l.rest = true; });
    const origin = () => leaves.forEach((l) => { const g = R0.G[l.gi]; l.s.forEach((s, i) => { s.x = i < 2 ? g[i] : 0; s.v = 0; }); l.go = false; l.rest = false; });

    // 움직임: 칸의 넓이가 값이라 자랄 때도, 그룹에 들어가고 나올 때도 Move(넘치지 않음)입니다. 차례의 간격(Seq)은 칸 수로 나눈 값이고 위아래 한계를 둡니다.
    const STAG = Math.max(24, Math.min(80, M.ms('seq') / N)), LEAD = M.ms('lead'), FADE = M.ms('fade');
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 자라지 않습니다
    const loop = !!card.closest('[data-vzb-loop]');
    const kv = { x: total, v: 0 };
    let from = before(card), placed = false, intro = !live, started = false, introRun = false, clock = 0;
    const near = (s, to, e, ve) => Math.abs(s.x - to) <= e && Math.abs(s.v) <= ve;
    const settled = (l) => l.go && l.s.every((s, i) => near(s, l.t[i], 0.15, 3));
    const pending = () => leaves.some((l) => !l.go);
    const moving = () => leaves.some((l) => l.go && !settled(l)) || !near(kv, scopeValue(), (total || 1) * 0.0006, (total || 1) * 0.01);
    function step(dt) {
      const [K, C] = kind;
      leaves.forEach((l) => {
        if (!l.go) return;
        l.s.forEach((s, i) => { springTo(s, l.t[i], K, C, dt); if (near(s, l.t[i], 0.15, 3)) { s.x = l.t[i]; s.v = 0; } });
      });
      if (!introRun) { springTo(kv, scopeValue(), MOVE[0], MOVE[1], dt); if (near(kv, scopeValue(), (total || 1) * 0.0006, (total || 1) * 0.01)) { kv.x = scopeValue(); kv.v = 0; } }
    }
    function render() {
      if (!PW) return;
      let shown = 0;
      const box = gs.map(() => null);
      leaves.forEach((l) => {
        const [x, y, w, h] = l.s.map((s) => s.x), ww = Math.max(0, w - 2), hh = Math.max(0, h - 2);
        l.rect.setAttribute('x', fx(x + 1)); l.rect.setAttribute('y', fx(y + 1));
        l.rect.setAttribute('width', fx(ww)); l.rect.setAttribute('height', fx(hh));
        l.rect.setAttribute('rx', fx(Math.min(RM, ww / 4, hh / 4)));
        const ar = l.t[2] * l.t[3];
        if (introRun) shown += ar > 0 ? l.v * Math.min(1, (Math.max(0, w) * Math.max(0, h)) / ar) : 0;
        const rest = settled(l);
        l.cls('is-moving', !rest);
        if (rest) {
          const o = l.lab;
          l.tN.setAttribute('x', fx(x + 8)); l.tN.setAttribute('y', fx(y + o.ny)); l.tN2.setAttribute('x', fx(x + 8)); l.tN2.setAttribute('y', fx(y + o.ny + 16));
          l.tV.setAttribute('x', fx(x + 8)); l.tV.setAttribute('y', fx(y + o.vy));
        }
        if (w > 0.5 && h > 0.5 && l.pos) { const b = box[l.gi]; box[l.gi] = b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x + w), Math.max(b[3], y + h)] : [x, y, x + w, y + h]; }
      });
      gs.forEach((g, gi) => {
        const b = box[gi];
        if (!b) { g.out.setAttribute('width', 0); g.out.setAttribute('height', 0); return; }
        g.out.setAttribute('x', fx(b[0])); g.out.setAttribute('y', fx(b[1])); g.out.setAttribute('width', fx(b[2] - b[0])); g.out.setAttribute('height', fx(b[3] - b[1]));
      });
      if (hov >= 0) {
        const [x, y, w, h] = leaves[hov].s.map((q) => q.x);
        ring.setAttribute('x', fx(x + 3)); ring.setAttribute('y', fx(y + 3)); ring.setAttribute('width', fx(Math.max(0, w - 6))); ring.setAttribute('height', fx(Math.max(0, h - 6)));
        ring.setAttribute('rx', fx(Math.max(0, Math.min(RM, (w - 6) / 4, (h - 6) / 4))));
      }
      ring.style.display = hov >= 0 ? '' : 'none';
      if (introRun) { kv.x = shown; kv.v = 0; }
      setFig(kv.x);
    }
    // 앞 장면(데이터가 바뀌어 다시 그릴 때)에서 시작합니다. 카드 크기가 달라졌으면 옮겨 가지 않고 바로 그립니다.
    const ghosts = [];
    function begin(prev) {
      if (!prev || !prev.inView || !Array.isArray(prev.leaves) || (prev.leaves.length && (prev.W !== PW || prev.H !== PH))) return false;
      const was = new Map(prev.leaves.map((p) => [p.key, p]));
      leaves.forEach((l) => {
        const p = was.get(l.key);
        if (p) { l.s.forEach((s, i) => { s.x = p.r[i]; s.v = (p.v && p.v[i]) || 0; }); }
        else { const c = centre(l.t); l.s.forEach((s, i) => { s.x = c[i]; s.v = 0; }); }   // 새 칸은 제자리에서 자랍니다
        l.go = true;
        was.delete(l.key);
      });
      was.forEach((p) => {   // 빠진 칸은 있던 자리에서 흐려집니다
        const gh = svgEl('rect', { class: 'vzb-tm-tile vzb-tm-g3', x: fx(p.r[0] + 1), y: fx(p.r[1] + 1), width: fx(Math.max(0, p.r[2] - 2)), height: fx(Math.max(0, p.r[3] - 2)) });
        gh.setAttribute('rx', fx(Math.min(RM, Math.max(0, p.r[2] - 2) / 4, Math.max(0, p.r[3] - 2) / 4)));
        cellsG.prepend(gh);
        ghosts.push(gh);
        requestAnimationFrame(() => requestAnimationFrame(() => gh.classList.add('is-off')));
        setTimeout(() => gh.remove(), FADE + 80);
      });
      if (prev.kv != null) { kv.x = prev.kv; kv.v = prev.kvv || 0; }
      return true;
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다.
    keep(card, () => (!PW ? from : { inView, W: PW, H: PH, kv: kv.x, kvv: kv.v, leaves: leaves.filter((l) => l.pos).map((l) => ({ key: l.key, r: l.s.map((s) => s.x), v: l.s.map((s) => s.v) })) }));

    // 재생: 화면에 보이면 칸이 하나씩 자라고 멈춥니다. 자라는 중에 마우스 · 포커스가 들어오면 차례를 기다리지 않고 곧바로 다 자랍니다.
    const holds = new Set();
    let inView = false, seen = false, last = 0, raf = 0, idle = 0;
    const on = () => card.isConnected && inView && PW > 0 && (moving() || (intro && started && pending()));
    function tick(stamp) {
      raf = 0;
      if (!on()) { last = 0; return; }
      const dt = last ? Math.min(64, stamp - last) : 16;
      last = stamp;
      if (intro && started) {
        clock += dt * (holds.size ? 8 : 1);   // 재생 중에 마우스 · 포커스가 들어오면 멈추지 않고 여덟 배 빠르기로 마지막 장면까지 갑니다
        leaves.forEach((l) => { if (!l.go && clock >= l.k * STAG) l.go = true; });
        if (!pending()) intro = false;
      }
      step(dt);
      if (zoom >= 0 && !narrow && !moving()) { narrow = true; paint(); }
      if (introRun && !intro && !moving()) { introRun = false; kv.x = scopeValue(); if (holds.size) requestAnimationFrame(() => again(plot)); }
      render();
      if (on()) raf = requestAnimationFrame(tick);
      else last = 0;
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function play() {
      if (zoom >= 0) { zoom = -1; card.removeAttribute('data-vzb-zoom'); card.removeAttribute('data-vzb-tile'); }
      kind = MOVE;
      retarget();
      origin();
      intro = true; started = true; introRun = true; clock = -LEAD;
      kv.x = 0; kv.v = 0;
      paint(); describe(); render(); kick();
    }
    btn.addEventListener('click', play);
    // 그룹에 들어가고 나옵니다. quiet이면 보는 사람의 고른 것으로 적어 두지 않습니다(갤러리의 둘러보기).
    function zoomTo(gi, quiet, k) {
      if (gi === zoom || (gi >= 0 && !canZoom(gi))) return;
      tips.end();
      zoom = gi;
      narrow = false;
      if (gi >= 0) gs[gi].leaves.forEach((k) => cellsG.append(leaves[k].g$));   // 넓어지고 줄어드는 그룹을 맨 위에 그려, 나타나는 다른 그룹에 가리지 않게 합니다
      tile = gi >= 0 ? (k != null && leaves[k].gi === gi && leaves[k].pos ? k : gs[gi].first) : -1;
      kind = MOVE;   // 칸의 넓이가 값이라 들어가고 나올 때도 넘치지 않게 갑니다(Settle로 가면 칸이 판 밖으로 넘쳤다 돌아옵니다)
      intro = false; introRun = false;
      leaves.forEach((l) => { l.go = true; });
      if (!quiet) {
        if (gi >= 0) { pick = gi; card.setAttribute('data-vzb-pick', gs[gi].name); card.setAttribute('data-vzb-zoom', gs[gi].name); card.setAttribute('data-vzb-tile', leaves[tile].name); } else { card.removeAttribute('data-vzb-zoom'); card.removeAttribute('data-vzb-tile'); }
        say.textContent = gi >= 0 ? `${gs[gi].name}: ${show(f, gs[gi].value)}, ${tx(d, '전체의 %s', pct1(gs[gi].share))}` : `${tx(d, '합계')}: ${show(f, total)}`;
      }
      retarget(); paint(); describe(); render(); kick();
    }
    back.addEventListener('click', () => { idle = performance.now() + 6000; zoomTo(-1); plot.focus({ preventScroll: true }); });
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') holds.add('hover'); });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); plot.classList.remove('is-over'); kick(); });
    foot.addEventListener('focusin', () => { if (foot.querySelector(':focus-visible')) holds.add('focus'); });
    foot.addEventListener('focusout', () => { holds.delete('focus'); kick(); });

    // 칸 찾기: 화면에 있는(들어간 그룹이면 그 그룹의) 칸 가운데 좌표가 안에 드는 것의 순번(vis 안의 순번), 없으면 -1
    const vis = () => (zoom >= 0 ? gs[zoom].on : leaves.filter((l) => l.pos).map((l) => l.k));
    const at = (cx, cy) => {
      const b = plot.getBoundingClientRect(), x = cx - b.left, y = cy - b.top, ks = vis();
      return ks.findIndex((k) => { const [px, py, pw, ph] = leaves[k].s.map((s) => s.x); return pw > 1 && ph > 1 && x >= px && x <= px + pw && y >= py && y <= py + ph; });
    };
    // 툴팁: 칸을 짚으면 그 칸만 진하게 남기고, 그 칸이 그룹 안에서 · 전체에서 몇 %인지(소수 한 자리) 적습니다. 값은 칸에 적혀 있으면 되풀이하지 않고, 칸에 못 적었으면 툴팁이 적습니다.
    const tips = interact(plot, () => vis().length, at,
      (i) => {
        const l = leaves[vis()[i]], b = plot.getBoundingClientRect(), [px, py, pw, ph] = l.s.map((s) => s.x);
        svg.classList.add('is-hover');
        hov = l.k; render();
        leaves.forEach((x) => x.cls('is-on', x === l));
        const parent = l.g.solo ? null : tx(d, '%1의 %2', l.g.name, pct1(l.sp)), whole1 = tx(d, '전체의 %s', pct1(l.sh));
        const note = [...(l.lab.val && zoom >= 0 ? [] : [show(f, l.v)]), ...(parent ? [whole1] : [])];
        const tb = tipBody({ value: parent || whole1, note }, l.name);
        // 툴팁은 머리의 큰 숫자 · 경로와, 그 칸에 적힌 이름 · 값(칸의 왼쪽 위)을 덮지 않는 자리에 둡니다.
        const top = { left: b.left + px, right: b.left + px + pw, top: b.top + py, bottom: b.top + py + Math.min(ph, 48) };
        return { x: b.left + px + pw / 2, y: b.top + py + ph / 2, label: l.name, value: tb.node, text: tb.text, avoid: () => [fig.getBoundingClientRect(), top] };
      },
      () => { svg.classList.remove('is-hover'); hov = -1; render(); leaves.forEach((x) => x.cls('is-on', false)); },
      false, true);
    // 누를 수 있는 그룹 위에서만 손 모양입니다. 누르면(터치 포함) 그 칸의 그룹에 들어가고, 키보드는 칸을 짚은 뒤 Enter나 스페이스로 들어가고 Esc로 나옵니다.
    const touch = () => { idle = performance.now() + 6000; };
    // 들어간 그룹 안에서 칸을 누르면(키보드는 Enter) 그 칸이 짚은 칸이 됩니다.
    function pickTile(k) {
      if (k === tile) return;
      tile = k;
      card.setAttribute('data-vzb-tile', leaves[k].name);
      say.textContent = `${leaves[k].name}: ${show(f, leaves[k].v)}, ${tx(d, '%1의 %2', leaves[k].g.name, pct1(leaves[k].sp))}`;
      paint();
    }
    plot.addEventListener('pointermove', (e) => { const i = at(e.clientX, e.clientY); plot.classList.toggle('is-over', i >= 0 && (zoom >= 0 ? vis()[i] !== tile : canZoom(leaves[vis()[i]].gi))); });
    plot.addEventListener('click', (e) => {
      const i = at(e.clientX, e.clientY);
      touch();
      if (i < 0) return;
      if (zoom < 0) zoomTo(leaves[vis()[i]].gi, false, vis()[i]);
      else pickTile(vis()[i]);
    });
    plot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && zoom >= 0) { e.preventDefault(); touch(); zoomTo(-1); return; }
      if ((e.key === 'Enter' || e.key === ' ') && tips.at() >= 0) {
        e.preventDefault();
        touch();
        const k = vis()[tips.at()];
        if (zoom < 0) zoomTo(leaves[k].gi, false, k);
        else pickTile(k);
      }
    });

    onSize(plot, (w, h) => {
      const resized = PW && (w !== PW || h !== PH);
      PW = w; PH = h;
      svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      fam = getComputedStyle(card).fontFamily;
      RM = len(card, 'radius-mark', 3);
      build();
      retarget();
      if (!placed) {
        placed = true;
        if (from && begin(from)) intro = false;
        else if (live || !intro) { snap(); intro = false; }
        else { origin(); introRun = true; kv.x = 0; }
        from = null;
      } else if (resized) { snap(); intro = false; introRun = false; kv.x = scopeValue(); }
      paint(); describe(); render(); kick();
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (PW) { retarget(); render(); } });
    if (from) inView = !!from.inView;
    // 화면에 처음 보이면 뜸(Lead) 뒤에 칸이 자랍니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (intro) { started = true; clock = -LEAD; } } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (inView) start();
        if (!inView && PW && (moving() || pending())) { snap(); intro = false; introRun = false; kv.x = scopeValue(); kv.v = 0; render(); }   // 화면 밖에서는 다 옮겨 간 장면으로 둡니다
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
    // 갤러리(data-vzb-loop): 화면에 보이는 동안, 손을 대기 전과 손을 뗀 지 6초 뒤부터 그룹 하나씩 들어갔다 나오기를 되풀이합니다.
    if (loop && G > 1) {
      const tour = gs.filter((g) => canZoom(g.k)).map((g) => g.k);
      let k = 0;
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        if (!inView || intro || moving() || holds.size || performance.now() < idle || !tour.length) return;
        if (zoom >= 0) zoomTo(-1, true);
        else { zoomTo(tour[k % tour.length], true); k++; }
      }, M.ms('rest') || 2600);
    }
  });
