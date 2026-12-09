  // Heatmap Shift: 두 갈래(카테고리 × 지역 같은 rows × cols)로 나눈 한 가지 값을 칸에 숫자로 적고 진하기로 칠한 뒤, 두 기간을 오가며 어느 칸이 달라졌는지 보여 주는 히트맵입니다.
  // 히트맵 두 장을 나란히 놓으면 어느 칸이 달라졌는지 눈으로 찾기 어렵습니다. 이 카드는 같은 자리에서 기간을 넘겨, 칸의 숫자와 색이 그 자리에서 바뀌게 합니다.
  // 색은 첫째 데이터 색 한 가지의 다섯 단계입니다(0에서 두 기간을 통틀어 가장 큰 값까지를 같은 폭으로 끊습니다). 눈금이 두 기간에 같아야 같은 색이 같은 값입니다.
  // 뒤 기간을 보일 때, 앞 기간보다 색의 단계가 오르거나 내린 칸에만 숫자 앞에 작은 세모(오름 · 내림)를 남깁니다. 멈춘 장면만 보고도 달라진 칸을 찾게 하기 위해서입니다. 세모는 칸의 글자색이라 색이 늘지 않습니다.
  // 기간 단추: 두 기간을 주면 머리 오른쪽 위에 두 기간을 오가는 단추를 둡니다. 누르거나 좌우 화살표로 고릅니다. 한 기간만 주면(periods를 비우고 values에 표 하나) 단추와 세모 없이 그 표만 그립니다.
  // 움직임: 화면에 보이면 앞 기간의 표가 놓여 있다가 단추가 뒤 기간으로 옮겨 가며, 칸의 숫자가 새 값으로 가고(Move: 넘치지 않음) 색은 그 숫자가 단계의 경계를 넘는 순간에 바뀝니다. 다 옮겨 가면 달라진 칸에 세모가 나타납니다(Pop).
  // 칸에 마우스를 올리면(키보드는 화살표) 아래 줄에 그 칸의 '앞 기간 값 → 뒤 기간 값(차이)'를 적습니다. 값을 그림과 아래 줄에 다 적으므로 툴팁은 띄우지 않습니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고 고른 기간을 이어 가며, 칸의 숫자가 화면에 있던 값에서 새 값으로 옮겨 갑니다. rows · cols가 달라지면 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 끝에서 잠시 쉬고 두 기간을 오갑니다. 단추를 직접 고르면 오가기를 멈춥니다.
  mount('heatmap-shift', (card, d, f) => {
    // 걸러서 남은 것이 없을 때(rows · cols · values가 빈 배열)는 오류가 아니라 빈 화면입니다.
    const empty = (a) => Array.isArray(a) && !a.length;
    if (empty(d.rows) || empty(d.cols) || empty(d.values)) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-hs-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, key: '', cells: [] }));
      return;
    }
    const rows = Array.isArray(d.rows) ? d.rows.map(String) : [], cols = Array.isArray(d.cols) ? d.cols.map(String) : [], R = rows.length, C = cols.length, N = R * C;
    const periods = (Array.isArray(d.periods) && d.periods.length ? d.periods : ['']).map(String), P = periods.length, last = P - 1;
    // values: 기간이 둘이면 기간마다의 표(행마다 열 순서대로)를 기간 순서로, 하나면 표 하나를 적습니다.
    const grids = P > 1 ? d.values : Array.isArray(d.values) && Array.isArray(d.values[0]) && Array.isArray(d.values[0][0]) ? d.values : [d.values];
    const okGrid = (g) => Array.isArray(g) && g.length === R && g.every((r) => Array.isArray(r) && r.length === C && r.every((v) => v == null || fin(v)));
    if (!N || P > 2 || !Array.isArray(grids) || grids.length !== P || !grids.every(okGrid)) throw new Error(tx(d, 'periods · rows · cols · values를 확인하세요.'));
    const items = [];
    rows.forEach((name, r) => cols.forEach((cn, c) => items.push({ r, c, key: `${name}\n${cn}`, vals: grids.map((g) => (fin(g[r][c]) ? +g[r][c] : null)) })));
    const span = Math.max(1e-9, ...items.flatMap((it) => it.vals.filter((v) => v != null).map(Math.abs)));
    const nameOf = (it) => `${rows[it.r]} · ${cols[it.c]}`;
    // 색의 단계(0~4): 0에서 가장 큰 값까지를 같은 폭의 다섯으로 끊습니다. 섞는 몫(--vzb-p)을 색으로 바꾸는 식은 heatmap-shift.css에 있습니다. 가장 진한 단계도 칸의 숫자가 읽히게 88%까지만 섞습니다.
    const SEQ = [0.09, 0.26, 0.44, 0.68, 0.88];
    const stepOf = (v) => Math.min(4, Math.floor((Math.max(0, v) / span) * 5));
    // 달라진 칸: 뒤 기간의 단계가 앞 기간보다 오르면 1, 내리면 -1. 값이 없는 칸은 견주지 않습니다.
    items.forEach((it) => { const a = it.vals[0], b = it.vals[last]; it.turn = P > 1 && a != null && b != null ? Math.sign(stepOf(b) - stepOf(a)) : 0; });
    const ups = items.filter((it) => it.turn > 0).length, downs = items.filter((it) => it.turn < 0).length;
    // 칸이 좁을 때(tight): 숫자를 12px로 내리고, 비율 · 개수처럼 단위가 크기를 바꾸지 않는 서식은 단위를 뺍니다(단위는 아래 줄의 범례에 있습니다).
    const bare = !d.format || d.format === 'pct' || d.format === 'count';
    let tight = false;
    const cellText = (v) => (tight && bare ? f.parts(v)[0] : show(f, v));

    head(card, d, f, null);
    const hd = card.querySelector('.vzb-hd');
    // 기간 단추: 두 기간 가운데 하나를 고르는 라디오 묶음입니다. 고른 기간에는 글자색 알약이 미끄러져 옮겨 갑니다.
    let per = null, pill = null, opts = [];
    if (P > 1) {
      per = el('div', 'vzb-hs-per');
      per.setAttribute('role', 'radiogroup');
      per.setAttribute('aria-label', tx(d, '기간'));
      pill = el('span', 'vzb-hs-pill');
      pill.setAttribute('aria-hidden', 'true');
      per.append(pill);
      opts = periods.map((name, p) => {
        const b = el('button', 'vzb-hs-opt', name);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.addEventListener('click', () => pick(p));
        per.append(b);
        return b;
      });
      per.addEventListener('keydown', (e) => {
        const k = e.key, step = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 0;
        const p = k === 'Home' ? 0 : k === 'End' ? last : step ? (cur + step + P) % P : -1;
        if (p < 0) return;
        e.preventDefault();
        pick(p);
        opts[p].focus();
      });
      hd.append(per);
    }
    const foot = el('div', 'vzb-foot vzb-fill vzb-hs'), plot = el('div', 'vzb-plot vzb-hs-plot'), grid = el('div', 'vzb-hs-grid');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', P > 1
      ? tx(d, '%1. 행 %2개, 열 %3개의 값을 %4와 %5 두 기간으로 견줍니다. 화살표로 칸을 옮기면 두 기간의 값을 알려 줍니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', R, C, periods[0], periods[last])
      : tx(d, '%1. 행 %2개, 열 %3개의 값입니다. 화살표로 칸을 옮깁니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', R, C));
    grid.setAttribute('aria-hidden', 'true');
    grid.style.gridTemplateColumns = `fit-content(30%) repeat(${C}, minmax(0, 1fr))`;
    grid.style.gridTemplateRows = `auto repeat(${R}, minmax(28px, 1fr))`;   // 행은 남은 높이를 똑같이 나눠 씁니다
    plot.style.minHeight = `${28 + R * 30}px`;   // 한 행은 30px 밑으로 내려가지 않습니다. 자리가 모자라면 카드가 그만큼 길어집니다
    foot.style.minHeight = `${72 + R * 30}px`;
    plot.append(grid);
    grid.append(el('div', 'vzb-hs-corner'));
    const colH = cols.map((cn) => el('div', 'vzb-hs-ch', cn)), rowH = rows.map((rn) => el('div', 'vzb-hs-rh', rn));
    colH.forEach((h) => grid.append(h));
    rows.forEach((name, r) => {
      grid.append(rowH[r]);
      items.slice(r * C, r * C + C).forEach((it) => {
        it.node = el('div', 'vzb-hs-cell');
        it.mark = el('i', `vzb-hs-m${it.turn > 0 ? ' is-up' : it.turn < 0 ? ' is-dn' : ''}`);
        it.val = el('span', 'vzb-hs-v');
        it.node.append(it.mark, it.val);
        grid.append(it.node);
      });
    });
    // 아래 줄: 뒤 기간에서는 단계가 오른 칸 · 내린 칸의 수, 칸을 짚으면 그 칸의 앞 기간 값 → 뒤 기간 값(차이). 오른쪽에는 색의 단계(0 → 가장 큰 값)
    const cap = el('div', 'vzb-hs-cap'), capText = el('p', 'vzb-hs-sum'), legend = el('div', 'vzb-hs-leg'), legSw = el('span', 'vzb-hs-sws');
    SEQ.forEach((p) => { const b = el('i', 'vzb-hs-sw'); b.style.setProperty('--vzb-p', `${(p * 100).toFixed(0)}%`); legSw.append(b); });
    legend.append(el('span', null, show(f, 0)), legSw, el('span', null, show(f, span)));
    cap.append(capText, legend);
    foot.append(plot, cap);
    card.append(foot);
    const say = el('span', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    // 화면 낭독기용 표: 칸마다 앞 기간 값 → 뒤 기간 값
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(el('th', null, ''), ...cols.map((cn) => el('th', null, cn)));
    table.append(el('caption', null, P > 1 ? `${d.title || ''} (${periods[0]} → ${periods[last]})` : d.title || ''), hr);
    const srText = (v) => (v == null ? tx(d, '데이터 없음') : show(f, v));
    rows.forEach((name, r) => {
      const tr = el('tr');
      tr.append(el('th', null, name), ...items.slice(r * C, r * C + C).map((it) => el('td', null, it.vals.map(srText).join(' → '))));
      table.append(tr);
    });
    sr.append(table);
    card.append(say, sr);

    // 지금 기간(cur): 다시 그린 카드는 카드 요소에 적어 둔 기간(data-vzb-period)을 이어 가고, 처음 그리는 카드는 앞 기간에서 기다렸다가 뒤 기간으로 갑니다.
    const live = card.hasAttribute('data-vzb-live'), loop = !!card.closest('[data-vzb-loop]');
    const kept = periods.indexOf(card.getAttribute('data-vzb-period'));
    const auto = !live && P > 1 && kept < 0;
    let cur = kept >= 0 ? kept : auto ? 0 : last;
    let marks = cur === last && P > 1;   // 세모는 뒤 기간에 다 옮겨 간 뒤에 보입니다
    let hot = -1;   // 짚은 칸
    const M = motion(card), [MK, MC] = M.pair('move');
    items.forEach((it) => { const v = it.vals[cur]; it.sv = { x: v == null ? 0 : v, v: 0 }; });
    const key = `${rows.join('\n')}\t${cols.join('\n')}`;
    let from = before(card), moving = false, inView = false;
    const now = (it) => { const v = it.vals[cur]; return v == null ? null : moving ? it.sv.x : v; };
    const sumText = () => `${periods[0]} → ${periods[last]}`;
    function render() {
      items.forEach((it, i) => {
        const v = now(it), s = v == null ? -1 : stepOf(v);
        const cls = `vzb-hs-cell${v == null ? ' is-null' : ''}${s >= 3 ? ' is-hi' : ''}${i === hot ? ' is-on' : ''}${marks && it.turn ? ' is-turn' : ''}`;
        if (it.cls !== cls) { it.cls = cls; it.node.className = cls; }
        const ps = s < 0 ? '0%' : `${(SEQ[s] * 100).toFixed(0)}%`;
        if (it.ps !== ps) { it.ps = ps; it.node.style.setProperty('--vzb-p', ps); }
        const txt = v == null ? (tight ? '–' : tx(d, '데이터 없음')) : cellText(v);
        if (it.txt !== txt) { it.txt = txt; it.val.textContent = txt; }
      });
      rowH.forEach((h, r) => h.classList.toggle('is-on', hot >= 0 && r === items[hot].r));
      colH.forEach((h, c) => h.classList.toggle('is-on', hot >= 0 && c === items[hot].c));
      // 아래 줄: 짚은 칸이 있으면 그 칸의 두 값, 없으면 뒤 기간에서만 달라진 칸의 수
      capText.replaceChildren();
      if (hot >= 0) {
        const it = items[hot], a = it.vals[0], b = it.vals[last];
        const name = el('b', null, nameOf(it));
        if (P > 1 && a != null && b != null) capText.append(name, ` ${show(f, a)} → ${show(f, b)} `, el('span', 'vzb-hs-dif', `(${signed(f, b - a)})`));
        else capText.append(name, ` ${it.vals[cur] == null ? tx(d, '데이터 없음') : show(f, it.vals[cur])}`);
      } else if (P > 1 && marks) {
        capText.append(el('i', 'vzb-hs-m is-up is-key'), tx(d, '단계가 오른 칸 %s개', ups), ' · ', el('i', 'vzb-hs-m is-dn is-key'), tx(d, '내린 칸 %s개', downs));
        if (!tight) capText.append(el('span', 'vzb-hs-vs', sumText()));
      }
    }
    // 기간 단추의 알약: 처음 자리는 움직이지 않고 놓은 뒤부터 미끄러집니다(is-ready).
    let pillAt = -1;
    function placePill() {
      if (!per || pillAt < 0) return;
      const b = opts[pillAt];
      pill.style.width = `${b.offsetWidth}px`;
      pill.style.transform = `translateX(${b.offsetLeft}px)`;
      hd.style.paddingRight = `${per.offsetWidth + 12}px`;   // 제목은 기간 단추 왼쪽까지
      if (!per.classList.contains('is-ready') && b.offsetWidth) requestAnimationFrame(() => per.classList.add('is-ready'));
    }
    function setPill(p) {
      if (!per || p === pillAt) return;
      pillAt = p;
      opts.forEach((b, q) => { b.setAttribute('aria-checked', String(q === p)); b.tabIndex = q === p ? 0 : -1; b.classList.toggle('is-on', q === p); });
      placePill();
    }

    // 값은 스프링(Move)으로 갑니다. 기간을 넘길 때도, 데이터가 바뀌어 다시 그릴 때도 화면에 있던 숫자에서 새 값으로 가고, 색은 그 숫자를 따라 바뀝니다.
    function settle() {
      moving = false;
      items.forEach((it) => { const v = it.vals[cur]; it.sv.x = v == null ? 0 : v; it.sv.v = 0; });
      if (P > 1 && cur === last) marks = true;
    }
    function begin(prev) {
      if (!prev || !prev.inView || prev.key !== key || !Array.isArray(prev.cells)) return;
      const old = new Map(prev.cells.map((p) => [p.key, p]));
      items.forEach((it) => { const p = old.get(it.key); if (p && it.vals[cur] != null && p.v != null) it.sv = { x: p.v, v: p.vv || 0 }; });
      moving = true;
    }
    keep(card, () => ({ inView, key, cells: items.map((it) => ({ key: it.key, v: now(it), vv: moving ? it.sv.v : 0 })) }));
    if (from) { inView = !!from.inView; begin(from); from = null; }
    let raf = 0, stamp0 = 0;
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !moving) { stamp0 = 0; return; }
      const dt = stamp0 ? Math.min(100, stamp - stamp0) : 16;
      stamp0 = stamp;
      let busy = false;
      items.forEach((it) => {
        const to = it.vals[cur];
        if (to == null) return;
        springTo(it.sv, to, MK, MC, dt);
        if (Math.abs(it.sv.x - to) > span * 0.0006 || Math.abs(it.sv.v) > span * 0.01) busy = true; else { it.sv.x = to; it.sv.v = 0; }
      });
      if (!busy) settle();
      render();
      if (moving) raf = requestAnimationFrame(tick);
    }
    const kick = () => { if (!raf && moving) raf = requestAnimationFrame(tick); };
    // 기간 p로 갑니다. 세모는 옮겨 가는 동안 거두고, 뒤 기간에 다 닿으면 다시 보입니다. 값이 없던 칸은 새 값에서 바로 시작합니다.
    function go(p) {
      if (p === cur) return;
      items.forEach((it) => { if (it.vals[cur] == null || !moving) it.sv = { x: it.vals[cur] == null ? (it.vals[p] == null ? 0 : it.vals[p]) : it.vals[cur], v: 0 }; });
      cur = p;
      marks = false;
      moving = true;
      setPill(p);
      if (!inView) settle();   // 화면 밖에서는 옮겨 가지 않고 바로 그립니다
      render();
      kick();
    }
    // 단추로 고른 기간: 갤러리의 오가기를 멈추고, 다시 그려도 이어 가도록 카드에 적어 두고, 화면 낭독기에 알립니다.
    let took = false, waitAt = 0;
    function pick(p) {
      took = true;
      waitAt = 0;
      card.setAttribute('data-vzb-period', periods[p]);
      if (p === cur) return;
      go(p);
      say.textContent = p === last ? tx(d, '%1: 단계가 오른 칸 %2개, 내린 칸 %3개', periods[p], ups, downs) : periods[p];
    }

    // 짚기: 마우스를 올린 칸(키보드는 화살표)의 두 기간 값을 아래 줄에 적습니다. 툴팁은 띄우지 않고 화면 낭독기에만 알립니다.
    const holds = new Set();
    const hurry = () => { if (waitAt && auto && !took && cur === 0 && !seenEnd) { waitAt = 0; seenEnd = true; go(last); } };   // 재생을 기다리던 중에 손이 닿으면 곧바로 뒤 기간으로 갑니다
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); hurry(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); hurry(); } });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); });
    const cellAt = (cx, cy) => {
      const a = items[0].node.getBoundingClientRect(), b = items[N - 1].node.getBoundingClientRect();
      const c = Math.floor((cx - a.left) / ((b.right - a.left) / C)), r = Math.floor((cy - a.top) / ((b.bottom - a.top) / R));
      return c < 0 || c >= C || r < 0 || r >= R ? -1 : r * C + c;
    };
    const setHot = (k) => { if (k !== hot) { hot = k; render(); } };
    const ia = interact(plot, N, cellAt,
      (k) => {
        const it = items[k], rect = it.node.getBoundingClientRect();
        setHot(k);
        return { tip: false, x: rect.left + rect.width / 2, y: rect.top, label: nameOf(it), value: '', text: capText.textContent };
      },
      () => setHot(-1), false, true);
    // 키보드: 화살표로 칸을 옮기고(Home · End는 행의 처음 · 끝) Esc로 풉니다. interact()보다 먼저 듣고 막아, 좌우 화살표가 행을 넘어 이어지지 않게 합니다.
    plot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { ia.end(); return; }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const at = hot;
      let to = 0;
      if (at >= 0) {
        const r = Math.floor(at / C), c = at % C;
        to = { ArrowLeft: c > 0 ? at - 1 : at, ArrowRight: c < C - 1 ? at + 1 : at, ArrowUp: r > 0 ? at - C : at, ArrowDown: r < R - 1 ? at + C : at, Home: r * C, End: r * C + C - 1 }[e.key];
      }
      ia.show(to);
    }, true);

    onSize(plot, () => {
      placePill();
      const now2 = items[0].node.offsetWidth < 58;
      if (now2 === tight) return;
      tight = now2;
      grid.classList.toggle('is-tight', tight);
      foot.classList.toggle('is-tight', tight);
      grid.style.gridTemplateColumns = `fit-content(${tight ? 26 : 30}%) repeat(${C}, minmax(0, 1fr))`;
      render();
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);
    // 처음 그릴 때는 색과 세모가 바뀌는 효과 없이 바로 그 장면입니다. 두 프레임 뒤부터 움직입니다.
    grid.classList.add('is-init');
    setPill(cur);
    render();
    requestAnimationFrame(() => requestAnimationFrame(() => grid.classList.remove('is-init')));
    kick();

    // 재생: 화면에 처음 보이면 뜸(Lead)을 들인 뒤 뒤 기간으로 갑니다. 갤러리(data-vzb-loop)는 손을 대기 전까지 쉬었다가(Rest) 두 기간을 오갑니다. 화면 밖에서는 멈춥니다.
    let seen = false, seenEnd = false;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && moving) { settle(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView && !seen) { seen = true; if (auto) waitAt = performance.now() + M.ms('lead') + 500; }   // 앞 기간의 표를 먼저 읽을 틈을 둡니다
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; seen = true; if (auto) waitAt = performance.now() + M.ms('lead') + 500; }
    if (auto) {
      const timer = setInterval(() => {
        if (!card.isConnected || (took && !waitAt) || (!loop && seenEnd && !moving)) { clearInterval(timer); return; }
        const t = performance.now();
        if (!inView || moving || !waitAt || t < waitAt) return;
        if (seenEnd && holds.size) return;   // 갤러리의 오가기는 마우스 · 포커스가 있는 동안 쉽니다
        seenEnd = true;
        waitAt = loop ? t + M.ms('rest') + 900 : 0;
        go(cur === last ? 0 : last);
      }, 100);
    }
  });
