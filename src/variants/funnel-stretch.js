  // Funnel Stretch: 단계(items)마다 그 단계까지 온 수를 물의 높이로 그리는 퍼널 차트입니다(예: 리드 → 유효 리드 → 제안 → 협상 → 계약).
  // 단계는 같은 폭의 칸으로 나란히 두고, 칸마다 물의 높이가 기준 단계 대비 비율입니다(바닥에서 재므로 칸끼리 높이를 바로 견줍니다).
  // 처음 기준은 첫 단계라, 물 위의 알약이 처음 100 가운데 얼마가 남았는지를 적습니다(100% → 55% → 26% … → 11%).
  // 단계를 짚으면 그 단계를 100으로 다시 잽니다. 그 단계의 물이 칸 높이를 다 채우도록 늘어나고(Move: 값이라 넘치지 않음), 뒤 단계의 물과 알약이
  // 같은 비율로 늘어나 '짚은 단계까지 온 수 가운데 몇 %가 그 단계까지 오는가'를 적습니다(제안을 짚으면 100% → 66% → 43%).
  // 앞 단계의 물은 칸 위로 넘쳐 잘리고 회색(--vzb-track)으로 물러납니다. 옅게 비치게 하면 어두운 바탕의 노랑이 탁해지기 때문입니다.
  // 기준이 바뀌면 칸의 높이가 모두 함께 바뀌므로, 같은 물이 늘어나고 줄어드는 것을 보여야 데이터가 아니라 잣대가 바뀐 것으로 읽힙니다.
  // 칸 위 왼쪽에는 지금 잣대('제안 = 100%')를 적습니다.
  // 처음은 첫 단계가 기준인 장면입니다(focus를 적은 화면만 그 단계에서 시작합니다). 마우스를 올린 단계는 잠깐이라 벗어나면 머물던 단계로 돌아가고,
  // 누르거나 키보드(좌우 화살표)로 옮긴 단계에 머뭅니다. 머물던 단계를 다시 누르거나 Esc를 누르면 첫 단계로 돌아갑니다.
  // 값을 그림에 다 적으므로 툴팁은 띄우지 않고 화면 낭독기에만 알립니다. 앞 단계에서 넘어온 비율(단계별 전환율)은 화면 낭독기용 표에 적습니다.
  // 화면에 들어오면 뜸(Lead) 뒤에 물이 바닥에서 차오릅니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 칸마다 물이 있던 높이에서 새 높이로 옮겨 가고, 보는 사람이 머문 단계는 이어 갑니다.
  // 같은 자리의 같은 이름이 같은 단계입니다. 알약의 비율은 화면의 물 높이를 따라 함께 바뀝니다. 단계의 수가 달라지면 옮겨 가지 않고 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전과 손을 뗀 지 6초 뒤부터 기준 단계를 차례로 옮겨 보이고 첫 단계로 돌아옵니다.
  mount('funnel-stretch', (card, d, f) => {
    // 걸러서 남은 단계가 없을 때(items가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if (Array.isArray(d.items) && !d.items.length) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-fw-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, items: [] }));   // 빈 화면에서 다시 채워지면 칸마다 물이 바닥에서 차오릅니다
      return;
    }
    const src = Array.isArray(d.items) ? d.items.filter((it) => it && it.name != null && it.name !== '' && fin(it.value)) : [];
    if (src.length < 2) throw new Error(tx(d, 'items에 단계를 두 개 이상 적으세요.'));
    const st = src.map((it, k) => ({ k, name: String(it.name), v: Math.max(0, +it.value) }));
    const N = st.length, v0 = st[0].v;
    if (!(v0 > 0)) throw new Error(tx(d, '첫 단계의 값은 0보다 커야 합니다.'));
    // 톤: 첫째 색을 흰색에 섞는 비율(%). 첫 단계 34%에서 끝 단계 100%까지 고르게 짙어집니다.
    st.forEach((s, k) => {
      s.cum = s.v / v0;                                              // 첫 단계 대비
      s.step = k ? (st[k - 1].v > 0 ? s.v / st[k - 1].v : 0) : 1;    // 앞 단계에서 넘어온 비율(전환율)
      s.tone = Math.round(34 + (66 * k) / (N - 1));
    });
    const pct0 = (r) => `${num(r * 100, r * 100 < 9.95 && r > 0 ? 1 : 0)}%`;   // 알약: 10%보다 작을 때만 소수 한 자리
    const pct1 = (r) => `${num(r * 100, 1)}%`;                                 // 표: 소수 한 자리
    // 기준 단계(at): 보는 사람이 머물던 단계(카드 요소의 data-vzb-focus)가 있으면 그것, 없으면 focus, 둘 다 없으면 첫 단계(0).
    // 값이 0인 단계는 기준이 될 수 없습니다(0을 100으로 잴 수 없음).
    const find = (name) => { const i = name == null ? -1 : st.findIndex((s) => s.name === String(name)); return i > 0 && st[i].v > 0 ? i : 0; };
    const saved = card.getAttribute('data-vzb-focus');
    let at = 0;
    if (saved != null) { try { at = find(JSON.parse(saved)); } catch (e) { at = 0; } } else at = find(d.focus);
    let pin = at;

    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않고 마지막 장면을 그립니다
    head(card, d, f, null);
    const foot = el('div', 'vzb-foot vzb-fill vzb-fw');
    const plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. %2 %3에서 %4 %5까지, 첫 단계 대비 %6. 단계를 짚으면 그 단계를 100으로 다시 잽니다. 좌우 화살표로 단계를 옮기고 Esc로 첫 단계로 돌아갑니다. 모든 값은 이어지는 표에 있습니다.',
      d.title || '', st[0].name, show(f, v0), st[N - 1].name, show(f, st[N - 1].v), pct1(st[N - 1].cum)));
    const svg = svgEl('svg', { class: 'vzb-fw-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(plot);
    card.append(foot);
    const say = el('span', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    // 화면 낭독기용 표: 단계 · 값 · 앞 단계에서 넘어온 비율 · 첫 단계 대비
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '단계'), tx(d, '값'), tx(d, '앞 단계에서'), tx(d, '%s 대비', st[0].name)].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    st.forEach((s) => {
      const tr = el('tr');
      tr.append(el('th', null, s.name), el('td', null, show(f, s.v)), el('td', null, s.k ? pct1(s.step) : '—'), el('td', null, pct1(s.cum)));
      table.append(tr);
    });
    sr.append(table);
    card.append(say, sr);

    // 그림(아래부터): 물(칸마다 톤이 다름) · 물 표면 선 · 칸 사이 구분선(카드 바탕색) · 100%의 선과 잣대 글 · 알약 · 칸 아래 글자.
    // 물과 표면 선은 100%의 선에서 잘라, 기준보다 앞 단계의 물은 칸 위로 넘쳐 잘린 것으로 보입니다.
    const cid = `vzb-fw-c${Math.random().toString(36).slice(2, 9)}`;
    const defs = svgEl('defs', {}), clip = svgEl('clipPath', { id: cid }), clipR = svgEl('rect', { x: 0 });
    clip.append(clipR);
    defs.append(clip);
    const waterG = svgEl('g', { 'clip-path': `url(#${cid})` }), line = svgEl('path', { class: 'vzb-fw-line' }), divs = svgEl('g', {});
    const ceil = svgEl('line', { class: 'vzb-fw-ceil' }), ruler = svgText(0, 0, '', 'vzb-fw-ruler', 'start');
    const pillsG = svgEl('g', {}), labsG = svgEl('g', {});
    st.forEach((s, k) => {
      s.w = svgEl('path', { class: 'vzb-fw-water' });
      s.w.style.setProperty('--vzb-fw-p', `${s.tone}%`);
      waterG.append(s.w);
      s.lab = svgEl('g', { class: 'vzb-fw-lab' });
      s.cnt = svgText(0, 0, '', 'vzb-fw-cnt', 'middle');
      s.cv = svgEl('tspan', {});
      s.cu = svgEl('tspan', { class: 'vzb-fw-u', dx: 1 });
      s.cnt.append(s.cv, s.cu);
      const [text, unit] = f.parts(s.v);
      s.cv.textContent = text;
      s.cu.textContent = unit ? (/^[A-Za-z]{2}/.test(unit) ? ` ${unit}` : unit) : '';   // 영어 낱말 단위는 한 칸 띄웁니다
      s.nm = svgText(0, 0, s.name, 'vzb-fw-name', 'middle');
      s.lab.append(s.cnt, s.nm);
      labsG.append(s.lab);
      if (k) { s.div = svgEl('line', { class: 'vzb-fw-div' }); divs.append(s.div); }
      // 알약: 바깥 g는 자리(물 위)를, 안쪽 g는 기준이 되었을 때 살짝 커지는 움직임을 맡습니다.
      s.pill = svgEl('g', { class: 'vzb-fw-pill' });
      const pin2 = svgEl('g', { class: 'vzb-fw-pin' });
      s.pr = svgEl('rect', { height: 24, y: -12 });
      s.pt = svgText(0, 5, '', 'vzb-fw-pt', 'middle');
      pin2.append(s.pr, s.pt);
      s.pill.append(pin2);
      pillsG.append(s.pill);
      s.h = { x: 0, v: 0 };   // 물 높이: 칸 높이(100%의 선)를 1로 잰 값. 다 옮겨 가면 기준 단계 대비 비율입니다
    });
    waterG.append(line);
    svg.append(defs, waterG, divs, ceil, ruler, pillsG, labsG);   // 칸 사이 구분선은 물과 표면 선 위에 그어 칸을 끊습니다
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1);
    const fit = (s, size, maxW) => {
      if (textW(s, 400, fam, size) <= maxW) return s;
      let lo = 0, hi = s.length;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (textW(`${s.slice(0, m)}…`, 400, fam, size) <= maxW) lo = m; else hi = m - 1; }
      return `${s.slice(0, Math.max(1, lo))}…`;
    };
    const M = motion(card), [MK, MC] = M.pair('move');
    const goal = (s) => s.v / st[at].v;   // 기준 단계 대비

    // 물의 쉬는 모양: 칸마다 평평하고, 경계를 가운데로 폭 tw 안에서 앞 칸의 높이에서 다음 칸의 높이까지 코사인 S자로 흘러내립니다.
    const TOP = 30;   // 100%의 선 위: 잣대 글(12px)의 자리
    let W = 0, H = 0, cw = 1, y0 = 0, tw = 1, HM = 1;
    function restAt(x) {
      const k = Math.max(0, Math.min(N - 1, Math.floor(x / cw))), lk = st[k].lv, bl = k * cw, br = bl + cw;
      if (k > 0 && x - bl < tw / 2) { const u = (x - bl + tw / 2) / tw; return st[k - 1].lv + (lk - st[k - 1].lv) * (1 - Math.cos(Math.PI * u)) / 2; }
      if (k < N - 1 && br - x < tw / 2) { const u = (x - br + tw / 2) / tw; return lk + (st[k + 1].lv - lk) * (1 - Math.cos(Math.PI * u)) / 2; }
      return lk;
    }
    function layout(w, h) {
      W = w; H = h;
      const rp = Math.min(len(card, 'radius-mark', 12), 12);   // 비율 알약의 모서리: --vzb-radius-mark(비우면 12px, 높이 24px의 알약)
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      cw = w / N;
      const tight = cw < 84, csz = tight ? 12 : 14, nsz = csz;
      svg.classList.toggle('is-tight', tight);
      y0 = h - (csz + nsz + 14);   // 물의 바닥. 그 아래에 값과 이름 두 줄
      HM = Math.max(24, y0 - TOP);
      tw = Math.min(cw * 0.86, 170);
      clipR.setAttribute('y', fx(TOP - 1));
      clipR.setAttribute('width', w);
      clipR.setAttribute('height', fx(y0 - TOP + 2));
      ceil.setAttribute('x1', 0); ceil.setAttribute('x2', w);
      ceil.setAttribute('y1', fx(TOP - 0.5)); ceil.setAttribute('y2', fx(TOP - 0.5));
      ruler.setAttribute('y', TOP - 9);
      // 값 글자: 칸 폭에 다 들어가지 않으면 단위를 빼고, 그래도 넘치면 12px로 씁니다(표에는 단위까지 남습니다).
      const cntW = (s, size, unitToo) => { const [a, u] = f.parts(s.v); return textW(a, 700, fam, size) + (unitToo && u ? 1 + textW(/^[A-Za-z]{2}/.test(u) ? ` ${u}` : u, 400, fam, 12) : 0); };
      let vsz = csz;
      const showUnit = st.every((s) => cntW(s, vsz, true) <= cw - 6);
      if (!showUnit && vsz > 12 && !st.every((s) => cntW(s, vsz, false) <= cw - 6)) vsz = 12;
      st.forEach((s, k) => {
        s.cnt.style.fontSize = vsz < csz ? `${vsz}px` : '';
        s.cu.style.display = showUnit ? '' : 'none';
        s.cx = (k + 0.5) * cw;
        s.lab.setAttribute('transform', `translate(${fx(s.cx)},${fx(y0)})`);
        s.cnt.setAttribute('y', 6 + csz);
        s.nm.setAttribute('y', 10 + csz + nsz);
        s.nm.textContent = fit(s.name, nsz, cw - 8);
        if (k) {
          s.div.setAttribute('x1', fx(k * cw));
          s.div.setAttribute('x2', fx(k * cw));
          s.div.setAttribute('y1', fx(TOP));
          s.div.setAttribute('y2', fx(y0));
        }
        s.pr.setAttribute('rx', rp);
        s.ptT = null;
      });
      if (from) { begin(from); from = null; }
      if (!grown) st.forEach((s) => { s.h.x = 0; s.h.v = 0; });
      marks();
      render();
      kick();
    }
    function render() {
      if (!W) return;
      st.forEach((s) => { s.lv = Math.max(0, s.h.x) * HM; });
      const step = 3;
      st.forEach((s, k) => {
        const x0 = k * cw, x1 = (k + 1) * cw;
        if (s.h.x * HM < 0.5) { s.w.setAttribute('d', ''); return; }
        let p = `M${fx(x0)},${fx(y0)}`;
        for (let x = x0; x < x1; x += step) p += `L${fx(x)},${fx(y0 - restAt(x))}`;
        s.w.setAttribute('d', `${p}L${fx(x1)},${fx(y0 - restAt(x1))}L${fx(x1)},${fx(y0)}Z`);
      });
      let top = '';
      if (st.some((s) => s.h.x * HM >= 0.5)) {
        for (let x = 0; x < W; x += step) top += `${top ? 'L' : 'M'}${fx(x)},${fx(y0 - restAt(x))}`;
        top += `L${fx(W)},${fx(y0 - restAt(W))}`;
      }
      line.setAttribute('d', top);
      // 알약: 화면의 물 높이(100%의 선 = 1)를 그대로 비율로 적어, 옮겨 가는 동안에도 물과 함께 셉니다. 물이 바닥에 가까우면 바닥 위에, 100%의 선에 닿으면 그 아래에 둡니다.
      st.forEach((s) => {
        const txt = pct0(Math.max(0, s.h.x));
        if (s.ptT !== txt) {
          s.ptT = txt;
          s.pt.textContent = txt;
          const pw = Math.ceil(textW(txt, 700, fam, 14)) + 20;
          s.pr.setAttribute('width', pw);
          s.pr.setAttribute('x', fx(-pw / 2));
        }
        const y = Math.max(TOP + 13, Math.min(y0 - 12, y0 - s.lv));
        s.pill.setAttribute('transform', `translate(${fx(s.cx)},${fx(y)})`);
      });
    }
    // 기준 단계를 나타내는 것들: 앞 단계는 회색으로 물러나고 알약을 감추며, 기준 단계의 알약은 짚었을 때 첫째 색으로 채워 살짝 키웁니다. 위 왼쪽에는 잣대를 적습니다.
    function marks() {
      st.forEach((s) => {
        s.w.classList.toggle('is-up', s.k < at);
        s.pill.classList.toggle('is-up', s.k < at);
        s.lab.classList.toggle('is-up', s.k < at);
        s.pill.classList.toggle('is-on', s.k === at && (at > 0 || hover >= 0));
      });
      ruler.textContent = tx(d, '%s = 100%', st[at].name);
      svg.classList.toggle('is-grown', grown);
    }

    // 옮겨 가기(데이터가 바뀌어 다시 그릴 때): 같은 자리의 같은 이름은 있던 높이에서 출발합니다(높이는 칸 높이에 대한 비율이라 카드 크기가 달라져도 이어집니다).
    // 새 단계는 바닥에서 출발하고, 단계의 수가 달라졌으면 옮겨 가지 않고 바로 그립니다.
    let from = before(card), grown = false, wait = 0, inView = false, seen = false, raf = 0, stamp0 = 0, idle = 0, hover = -1;
    function begin(prev) {
      if (!prev || !prev.inView || !Array.isArray(prev.items) || (prev.items.length && prev.items.length !== N)) return;
      st.forEach((s, k) => {
        const p = prev.items[k], same = !!p && p.name === s.name;
        s.h.x = same ? p.h : 0;
        s.h.v = same ? p.hv : 0;
      });
      grown = true;
    }
    function snap() { st.forEach((s) => { s.h.x = goal(s); s.h.v = 0; }); }
    keep(card, () => (W ? { inView, items: st.map((s) => ({ name: s.name, h: s.h.x, hv: s.h.v })) } : from));
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { stamp0 = 0; return; }
      const dt = stamp0 ? Math.min(64, stamp - stamp0) : 16;
      stamp0 = stamp;
      let busy = false;
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0) { wait = 0; grown = true; marks(); }
        busy = true;
      }
      if (grown) {
        st.forEach((s) => {
          const to = goal(s);
          springTo(s.h, to, MK, MC, dt);
          if (Math.abs(s.h.x - to) > 0.0006 || Math.abs(s.h.v) > 0.01) busy = true; else { s.h.x = to; s.h.v = 0; }
        });
      }
      render();
      if (busy) raf = requestAnimationFrame(tick); else stamp0 = 0;
    }
    function kick() { if (!raf && W && inView) raf = requestAnimationFrame(tick); }
    // 기준 바꾸기: 물이 새 기준 대비 높이로 늘어나고 줄어듭니다(Move). stay면 그 단계에 머물고 카드 요소에 적어, 데이터가 바뀌어 다시 그려도 이어 갑니다.
    function pick(i, quiet, stay) {
      if (i < 0 || i >= N) return;
      if (st[i].v <= 0) i = 0;
      if (stay && i !== pin) { pin = i; card.setAttribute('data-vzb-focus', JSON.stringify(i ? st[i].name : null)); }
      if (i !== at) {
        at = i;
        if (!quiet) say.textContent = sayOf(i);
        if (W && !inView) snap();   // 화면 밖에서는 옮겨 가지 않고 바로 그립니다
      }
      marks();
      render();
      kick();
    }
    const sayOf = (i) => {
      const s = st[i], rest = st.slice(i + 1).map((x) => `${x.name} ${pct0(x.v / s.v)}`).join(', ');
      return tx(d, '%1(%2) 기준: %3', s.name, show(f, s.v), rest || tx(d, '뒤 단계 없음'));
    };
    const touch = () => { idle = performance.now() + 6000; };
    const cellAt = (cx) => { const r = plot.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.floor(((cx - r.left) * N) / (r.width || 1)))); };
    // 짚기: 마우스를 올린 단계를 잠깐 기준으로 삼고, 벗어나면 머물던 단계로 돌아갑니다. 키보드(좌우 화살표)로 옮긴 단계에는 머뭅니다.
    // 값을 그림에 다 적었으므로 툴팁은 띄우지 않고 화면 낭독기에만 알립니다.
    let mouse = false;
    interact(plot, N, cellAt,
      (j) => {
        touch();
        hover = j;
        pick(j, true, !mouse);
        return { tip: false, label: st[at].name, text: sayOf(at) };
      },
      () => { hover = -1; pick(pin, true); },
      false, true);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mouse = true; });
    plot.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouse = false; });
    // 누른 단계에 머뭅니다. 머물던 단계를 다시 누르면 첫 단계로 돌아갑니다(마우스가 그 칸에 있는 동안은 그 단계를 계속 짚습니다).
    plot.addEventListener('click', (e) => {
      touch();
      const j = cellAt(e.clientX);
      if (j !== pin) { pick(j, false, true); return; }
      pin = 0;
      card.setAttribute('data-vzb-focus', 'null');
      say.textContent = sayOf(0);
      if (hover < 0) pick(0, true);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || (at === 0 && pin === 0)) return;
      e.preventDefault();
      touch();
      hover = -1;
      pick(0, false, true);
    });

    if (live || !('IntersectionObserver' in window)) { grown = true; snap(); }
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보이면 뜸(Lead) 뒤에 물이 바닥에서 차오릅니다. 화면 밖에 있는 동안은 멈춰 둡니다.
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
    // 갤러리(data-vzb-loop): 화면에 보이는 동안, 손을 대기 전과 손을 뗀 지 6초 뒤부터 기준 단계를 하나씩 뒤로 옮겨 보이고 첫 단계로 돌아옵니다.
    if (card.closest('[data-vzb-loop]')) {
      const tour = st.filter((s) => s.k < N - 1 && s.v > 0).map((s) => s.k);
      let k = Math.max(0, tour.indexOf(at));
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        if (!inView || !grown || hover >= 0 || performance.now() < idle) return;
        k = (k + 1) % tour.length;
        pin = tour[k];   // 갤러리의 둘러보기는 카드 요소에 적지 않습니다
        pick(tour[k], true);
      }, M.ms('rest') || 2600);
    }
  });
