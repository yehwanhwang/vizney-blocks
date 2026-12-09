  // Heatmap Ripple: 두 갈래(카테고리 × 지역 같은 rows × cols)로 나눈 한 가지 값을 칸에 숫자로 적고 진하기로 칠한 뒤, 짚은 칸을 기준으로 표 전체를 다시 칠하는 히트맵입니다.
  // 색으로 칠한 표는 비슷한 색의 두 칸 가운데 어느 쪽이 큰지 가리기 어렵습니다. 칸 하나를 짚으면 그 칸보다 높은 칸은 초록(좋은 쪽), 낮은 칸은 빨강(나쁜 쪽)의 증감 색으로 다시 칠해지고, 차이가 클수록 진합니다. 낮을수록 좋은 값은 "better": "low"로 색을 맞바꿉니다.
  // 칸의 숫자도 값에서 '짚은 칸과의 차이'로 바뀝니다(짚은 칸은 제 값을 굵게 적고 글자색 테두리를 두릅니다). 색은 방향을, 숫자는 크기를 말합니다.
  // 움직임: 다시 칠하는 색과 숫자는 짚은 칸에서 바깥으로 번져 나갑니다(칸마다 짚은 칸에서 떨어진 만큼 늦게 바뀝니다). 눈이 기준 칸에서 출발하게 하는 것이 뜻이라, 가장 먼 칸도 0.26초 안에 바뀌기 시작합니다.
  // 처음은 아무 칸도 짚지 않은 전체 장면입니다: 모든 칸을 값의 크기대로 첫째 데이터 색의 다섯 단계로 칠합니다(0에서 가장 큰 값까지를 같은 폭으로 끊습니다). focus(["행 이름", "열 이름"])를 적은 화면만 그 칸을 짚은 채로 시작합니다.
  // 칸에 마우스를 올리면 그 칸을 잠시 기준으로 삼고, 누르거나(터치 포함) 포커스한 뒤 화살표를 누르면 기준이 그 칸에 머뭅니다. 마우스가 그래프를 벗어나면 머물던 칸으로(없으면 전체 장면으로) 돌아갑니다. 머물던 칸을 다시 누르거나 Esc를 누르면 전체 장면으로 돌아갑니다.
  // 아래 줄에는 전체 장면에서는 색의 단계를, 칸을 짚으면 그 칸보다 높은 칸과 낮은 칸의 수를 적습니다(카드가 셉니다). 값과 차이를 칸에 다 적으므로 툴팁은 띄우지 않습니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 칸의 숫자가 화면에 있던 값에서 새 값으로 옮겨 가고(Move: 넘치지 않음) 색은 그 숫자를 따라 바뀌며, 보는 사람이 짚은 칸은 이어 갑니다. rows · cols가 달라지면 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전까지 전체 장면에서 시작해 가장 높은 칸 · 가운데 칸 · 가장 낮은 칸을 차례로 짚어 보이고 전체 장면으로 돌아옵니다.
  mount('heatmap-ripple', (card, d, f) => {
    // 걸러서 남은 것이 없을 때(rows · cols · values가 빈 배열)는 오류가 아니라 빈 화면입니다.
    const empty = (a) => Array.isArray(a) && !a.length;
    if (empty(d.rows) || empty(d.cols) || empty(d.values)) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-hr-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, key: '', cells: [] }));
      return;
    }
    const rows = Array.isArray(d.rows) ? d.rows.map(String) : [], cols = Array.isArray(d.cols) ? d.cols.map(String) : [], R = rows.length, C = cols.length, N = R * C;
    if (!N || !Array.isArray(d.values) || d.values.length !== R || d.values.some((r) => !Array.isArray(r) || r.length !== C || r.some((v) => v != null && !fin(v)))) throw new Error(tx(d, 'rows · cols · values를 확인하세요.'));
    const items = [];
    rows.forEach((name, r) => cols.forEach((cn, c) => { const raw = d.values[r][c]; items.push({ r, c, key: `${name}\n${cn}`, v: fin(raw) ? +raw : null }); }));
    const got = items.filter((it) => it.v != null);
    const span = Math.max(1e-9, ...got.map((it) => Math.abs(it.v)));
    const nameOf = (it) => `${rows[it.r]} · ${cols[it.c]}`;
    // 차이의 표기: 비율(pct)은 %p로, 그 밖에는 값과 같은 서식으로 적고 앞에 부호를 붙입니다.
    const diffText = (g) => (Math.abs(g) < 1e-9 ? '0' : `${g > 0 ? '+' : '-'}${f.rel ? show(f, Math.abs(g)) : pp(f, g)}`);
    const diffUnit = f.rel ? '' : '%p';
    // 칸이 좁을 때(tight): 숫자를 12px로 내리고, 비율 · 개수처럼 단위가 크기를 바꾸지 않는 서식은 단위를 뺍니다(단위는 아래 줄의 범례에 있습니다).
    const bare = !d.format || d.format === 'pct' || d.format === 'count';
    let tight = false;
    const cellText = (v) => (tight && bare ? f.parts(v)[0] : show(f, v));

    // 짚은 칸(ref): 보는 사람이 짚던 칸(카드 요소의 data-vzb-focus)이 있으면 그것, 없으면 focus. 둘 다 없으면 -1, 아무 칸도 짚지 않은 전체 장면입니다.
    const find = (p) => { if (!Array.isArray(p)) return -1; const r = rows.indexOf(String(p[0])), c = cols.indexOf(String(p[1])); return r < 0 || c < 0 || items[r * C + c].v == null ? -1 : r * C + c; };
    const savedAttr = card.getAttribute('data-vzb-focus');
    let pin = -1;
    if (savedAttr != null) { try { pin = find(JSON.parse(savedAttr)); } catch (e) { pin = -1; } } else pin = find(d.focus);
    let ref = pin;

    head(card, d, f, null);
    const foot = el('div', 'vzb-foot vzb-fill vzb-hr'), plot = el('div', 'vzb-plot vzb-hr-plot'), grid = el('div', 'vzb-hr-grid');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 행 %2개, 열 %3개의 값입니다. 화살표로 칸을 옮기면 그 칸을 기준으로 다른 칸이 높은지 낮은지 알려 줍니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', R, C));
    grid.setAttribute('aria-hidden', 'true');
    grid.style.gridTemplateColumns = `fit-content(30%) repeat(${C}, minmax(0, 1fr))`;
    grid.style.gridTemplateRows = `auto repeat(${R}, minmax(28px, 1fr))`;   // 행은 남은 높이를 똑같이 나눠 씁니다
    plot.style.minHeight = `${28 + R * 30}px`;   // 한 행은 30px 밑으로 내려가지 않습니다. 자리가 모자라면 카드가 그만큼 길어집니다
    foot.style.minHeight = `${72 + R * 30}px`;
    plot.append(grid);
    grid.append(el('div', 'vzb-hr-corner'));
    const colH = cols.map((cn) => el('div', 'vzb-hr-ch', cn)), rowH = rows.map((rn) => el('div', 'vzb-hr-rh', rn));
    colH.forEach((h) => grid.append(h));
    rows.forEach((name, r) => {
      grid.append(rowH[r]);
      items.slice(r * C, r * C + C).forEach((it) => {
        it.node = el('div', `vzb-hr-cell${it.v == null ? ' is-null' : ''}`);
        it.val = el('span', 'vzb-hr-v');
        it.dif = el('span', 'vzb-hr-d');
        it.dn = el('b');
        it.du = el('small', null, diffUnit);
        it.dif.append(it.dn, it.du);
        it.node.append(it.val, it.dif);
        grid.append(it.node);
      });
    });
    // 아래 줄: 전체 장면에서는 색의 단계(낮음 → 높음), 칸을 짚으면 그 칸보다 높은 칸 · 낮은 칸의 수
    const cap = el('div', 'vzb-hr-cap'), capText = el('p', 'vzb-hr-sum'), legend = el('div', 'vzb-hr-leg');
    const legLo = el('span', null), legHi = el('span', null), legSw = el('span', 'vzb-hr-sws');
    legend.append(legLo, legSw, legHi);
    cap.append(capText, legend);
    foot.append(plot, cap);
    card.append(foot);
    const say = el('span', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(el('th', null, ''), ...cols.map((cn) => el('th', null, cn)));
    table.append(el('caption', null, d.title || ''), hr);
    rows.forEach((name, r) => {
      const tr = el('tr');
      tr.append(el('th', null, name), ...items.slice(r * C, r * C + C).map((it) => el('td', null, it.v == null ? tx(d, '데이터 없음') : show(f, it.v))));
      table.append(tr);
    });
    sr.append(table);
    card.append(say, sr);

    // 색: 칸마다 섞는 몫(--vzb-p)과 갈래를 적습니다. 색으로 바꾸는 식은 heatmap-ripple.css에 있습니다.
    // 전체 장면은 is-up(첫째 데이터 색)의 다섯 단계입니다. 칸을 짚으면 증감 색으로 다시 칠합니다: 기준보다 좋은 쪽은 is-gd(--vzb-good 초록), 나쁜 쪽은 is-bd(--vzb-bad 빨강)의 네 단계입니다.
    // 높을수록 좋은 값이 기본이고, "better": "low"(반품률 · 비용처럼 낮을수록 좋은 값)를 적으면 낮은 쪽이 초록입니다. 네 단계는 두 바탕 모두 칸의 숫자가 4.5:1 넘게 읽히는 몫입니다.
    const SEQ = [0.09, 0.26, 0.44, 0.68, 0.88], STEP = [0.18, 0.34, 0.54, 0.78], LOWGOOD = d.better === 'low';
    const toneOf = (v, base, far) => {
      if (v == null) return { k: '', p: 0 };
      if (base == null) return { k: 'up', p: SEQ[Math.min(4, Math.floor((Math.max(0, v) / span) * 5))] };
      const g = v - base, a = Math.abs(g);
      if (a < far * 1e-6) return { k: '', p: 0 };
      const s = Math.min(3, Math.max(0, Math.ceil((a / far) * 4) - 1));
      return { k: (g > 0) !== LOWGOOD ? 'gd' : 'bd', p: STEP[s] };
    };
    const M = motion(card), [MK, MC] = M.pair('move');
    items.forEach((it) => { it.sv = { x: it.v == null ? 0 : it.v, v: 0 }; });
    const key = `${rows.join('\n')}\t${cols.join('\n')}`;
    let from = before(card), moving = false, inView = false;
    const now = (it) => (it.v == null ? null : moving ? it.sv.x : it.v);
    function swatches(list, cls) { return list.map((p) => { const b = el('i', `vzb-hr-sw ${cls}`); b.style.setProperty('--vzb-p', `${(p * 100).toFixed(0)}%`); return b; }); }
    let capKey = '';
    function render() {
      const base = ref >= 0 ? now(items[ref]) : null;
      const far = base == null ? 1 : Math.max(1e-9, ...got.map((it) => Math.abs(now(it) - base)));
      let up = 0, dn = 0;
      items.forEach((it, i) => {
        const v = now(it), t = toneOf(v, base, far), on = i === ref;
        const cls = `vzb-hr-cell${it.v == null ? ' is-null' : ''}${t.k ? ` is-${t.k}` : ''}${t.p >= 0.6 ? ' is-hi' : ''}${on ? ' is-on' : ''}${base != null && !on && v != null ? ' is-dif' : ''}`;
        if (it.cls !== cls) { it.cls = cls; it.node.className = cls; }
        const ps = `${(t.p * 100).toFixed(0)}%`;
        if (it.ps !== ps) { it.ps = ps; it.node.style.setProperty('--vzb-p', ps); }
        const txt = v == null ? (tight ? '–' : tx(d, '데이터 없음')) : cellText(v);
        if (it.txt !== txt) { it.txt = txt; it.val.textContent = txt; }
        if (base != null && v != null && !on) {
          const g = v - base, dt = diffText(g);
          if (it.dt !== dt) { it.dt = dt; it.dn.textContent = dt; }
          if (g > far * 1e-6) up++; else if (g < -far * 1e-6) dn++;
        }
      });
      rowH.forEach((h, r) => h.classList.toggle('is-on', ref >= 0 && r === items[ref].r));
      colH.forEach((h, c) => h.classList.toggle('is-on', ref >= 0 && c === items[ref].c));
      grid.classList.toggle('is-ref', ref >= 0);
      // 칸이 좁으면 기준 칸의 이름과 값은 빼고 수만 적습니다(기준 칸은 테두리와 굵은 행 · 열 이름으로 보입니다). 한 줄에 들어가야 짚을 때 격자가 밀리지 않습니다.
      const text = ref < 0 ? '' : tight ? tx(d, '높은 칸 %1개 · 낮은 칸 %2개', up, dn) : tx(d, '%1 %2보다 높은 칸 %3개 · 낮은 칸 %4개', nameOf(items[ref]), show(f, base), up, dn);
      if (capText.textContent !== text) capText.textContent = text;
      const ck = ref < 0 ? 'all' : 'ref';
      if (capKey !== ck) {
        capKey = ck;
        if (ref < 0) { legLo.textContent = show(f, 0); legHi.textContent = show(f, span); legSw.replaceChildren(...swatches(SEQ, 'is-up')); }
        else { legLo.textContent = tx(d, '낮음'); legHi.textContent = tx(d, '높음'); legSw.replaceChildren(...swatches(STEP.slice().reverse(), LOWGOOD ? 'is-gd' : 'is-bd'), el('i', 'vzb-hr-sw is-on'), ...swatches(STEP, LOWGOOD ? 'is-bd' : 'is-gd')); }
      }
    }
    // 번짐: 칸마다 기준 칸에서 떨어진 거리만큼 늦게 바뀝니다(가장 먼 칸이 260ms). 전체 장면으로 돌아갈 때도 마지막 기준 칸에서 번집니다.
    function wave(k) {
      if (k < 0) return;
      const o = items[k], far = Math.max(1, ...items.map((it) => Math.hypot(it.r - o.r, it.c - o.c)));
      items.forEach((it) => it.node.style.setProperty('--vzb-w', `${Math.round((Math.hypot(it.r - o.r, it.c - o.c) / far) * 260)}ms`));
    }
    function setRef(k, quiet) {
      if (k === ref) return;
      wave(k >= 0 ? k : ref);
      ref = k;
      render();
      if (!quiet) say.textContent = k < 0 ? tx(d, '전체 장면') : `${nameOf(items[k])} ${show(f, items[k].v)}`;
    }
    function setPin(k) {
      pin = k;
      card.setAttribute('data-vzb-focus', k < 0 ? 'null' : JSON.stringify([rows[items[k].r], cols[items[k].c]]));
    }

    // 옮겨 가기(데이터가 바뀌어 다시 그릴 때): 칸의 숫자는 스프링(Move)으로 새 값에 가고, 색과 차이는 그 숫자를 따라 바뀝니다.
    function begin(prev) {
      if (!prev || !prev.inView || prev.key !== key || !Array.isArray(prev.cells)) return;
      const old = new Map(prev.cells.map((p) => [p.key, p]));
      items.forEach((it) => { const p = old.get(it.key); if (p && it.v != null && p.v != null) it.sv = { x: p.v, v: p.vv || 0 }; it.node.style.setProperty('--vzb-w', '0ms'); });
      moving = true;
    }
    function settle() { moving = false; items.forEach((it) => { it.sv.x = it.v == null ? 0 : it.v; it.sv.v = 0; }); }
    keep(card, () => ({ inView, key, cells: items.map((it) => ({ key: it.key, v: it.v == null ? null : moving ? it.sv.x : it.v, vv: moving ? it.sv.v : 0 })) }));
    if (from) { inView = !!from.inView; begin(from); from = null; }
    let raf = 0, last = 0;
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !moving) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      let busy = false;
      items.forEach((it) => {
        if (it.v == null) return;
        springTo(it.sv, it.v, MK, MC, dt);
        if (Math.abs(it.sv.x - it.v) > span * 0.0006 || Math.abs(it.sv.v) > span * 0.01) busy = true; else { it.sv.x = it.v; it.sv.v = 0; }
      });
      if (!busy) settle();
      render();
      if (moving) raf = requestAnimationFrame(tick);
    }
    const kick = () => { if (!raf && moving) raf = requestAnimationFrame(tick); };

    // 짚기: 마우스를 올린 칸은 잠깐 기준이 되고, 누른 칸(키보드는 화살표 · Enter)만 머뭅니다. 값과 차이를 칸에 다 적으므로 툴팁은 띄우지 않고 화면 낭독기에만 알립니다.
    const holds = new Set();
    let quiet = 0;
    const touch = () => { quiet = performance.now() + 6000; };
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') holds.add('hover'); });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) holds.add('focus'); });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); });
    const cellAt = (cx, cy) => {
      const a = items[0].node.getBoundingClientRect(), b = items[N - 1].node.getBoundingClientRect();
      const c = Math.floor((cx - a.left) / ((b.right - a.left) / C)), r = Math.floor((cy - a.top) / ((b.bottom - a.top) / R));
      return c < 0 || c >= C || r < 0 || r >= R || items[r * C + c].v == null ? -1 : r * C + c;
    };
    const ia = interact(plot, N, cellAt,
      (k) => {
        const it = items[k], rect = it.node.getBoundingClientRect(), label = `${nameOf(it)} ${show(f, it.v)}`;
        setRef(k, true);
        return { tip: false, x: rect.left + rect.width / 2, y: rect.top, label, value: label, text: `${label}. ${capText.textContent}` };
      },
      () => setRef(pin, true), false, true);
    plot.addEventListener('click', (e) => {
      const k = cellAt(e.clientX, e.clientY);
      if (k < 0) return;
      touch();
      setPin(k === pin ? -1 : k);
      setRef(pin < 0 && !holds.has('hover') ? -1 : k);   // 풀었을 때: 마우스가 올라가 있으면 그 칸을 잠깐 짚은 채로, 터치라면 전체 장면으로
    });
    // 키보드: 화살표로 기준 칸을 옮기고(Home · End는 행의 처음 · 끝) 옮긴 칸에 머뭅니다. Esc는 전체 장면으로 돌아갑니다. 처음 누르면 가장 높은 칸을 짚습니다.
    // interact()보다 먼저 듣고 막아, 좌우 화살표가 행을 넘어 이어지지 않게 합니다.
    const top = got.reduce((a, it) => (a == null || it.v > a.v ? it : a), null);
    plot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { touch(); setPin(-1); ia.end(); setRef(-1); return; }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      touch();
      const at = ref;
      let to;
      if (at < 0) to = top ? top.r * C + top.c : 0;
      else {
        const r = Math.floor(at / C), c = at % C;
        to = { ArrowLeft: c > 0 ? at - 1 : at, ArrowRight: c < C - 1 ? at + 1 : at, ArrowUp: r > 0 ? at - C : at, ArrowDown: r < R - 1 ? at + C : at, Home: r * C, End: r * C + C - 1 }[e.key];
      }
      if (items[to].v == null) return;
      setPin(to);
      setRef(to);
    }, true);

    onSize(plot, () => {
      const now2 = items[0].node.offsetWidth < 58;
      if (now2 === tight) return;
      tight = now2;
      grid.classList.toggle('is-tight', tight);
      foot.classList.toggle('is-tight', tight);
      grid.style.gridTemplateColumns = `fit-content(${tight ? 26 : 30}%) repeat(${C}, minmax(0, 1fr))`;
      render();
    });
    // 처음 그릴 때는 번지지 않고 바로 그 장면입니다(다시 그린 카드가 값에서 차이로 다시 바뀌어 보이지 않게 합니다). 두 프레임 뒤부터 번집니다.
    grid.classList.add('is-init');
    render();
    requestAnimationFrame(() => requestAnimationFrame(() => grid.classList.remove('is-init')));
    kick();

    // 갤러리(data-vzb-loop): 손을 대기 전과 손을 뗀 지 6초 뒤부터 전체 장면에서 시작해 가장 높은 칸 · 가운데 칸 · 가장 낮은 칸을 차례로 짚어 보이고 전체 장면으로 돌아옵니다.
    const loop = !!card.closest('[data-vzb-loop]');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && moving) { settle(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else inView = true;
    if (loop && got.length > 2) {
      const sorted = got.slice().sort((a, b) => b.v - a.v), idx = (it) => it.r * C + it.c;
      const tour = [-1, idx(sorted[0]), idx(sorted[Math.floor(sorted.length / 2)]), idx(sorted[sorted.length - 1])];
      let step = 0, nextAt = performance.now() + M.ms('rest');
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        const t = performance.now();
        if (!inView || moving || holds.size || pin >= 0 || t < quiet || t < nextAt) return;
        step = (step + 1) % tour.length;
        nextAt = t + M.ms('rest') + 600;
        setRef(tour[step], true);
      }, 200);
    }
  });
