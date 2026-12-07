  // Table Tint: 행(팀 · 항목)마다 지표(columns)의 값을 표로 적고, 칸을 그 지표의 목표(goal)와 견준 결과로 칠하는 표입니다.
  // 칸은 달성(목표에 닿음, 초록 면) · 근접(목표에 못 닿았지만 허용 폭 tolerance 안, 회색 면) · 미달(허용 폭 밖, 빨강 면) 가운데 하나입니다. 지표마다 better(up · down)로 큰 쪽이 좋은지 작은 쪽이 좋은지 정합니다.
  // 아래 줄에는 칸 가운데 목표를 달성한 칸의 수를 카드가 계산해 적습니다. 값이 null인 칸은 비워 두고 세지 않습니다.
  // 움직임: 값이 적힌 표가 먼저 보이고, 칸의 색이 위 행부터 한 줄씩 차례로 번져 나옵니다(Seq). 다 번진 뒤 미달 칸만 Settle로 한 번 자리를 잡습니다.
  // 색이 번지는 동안 아래 줄의 숫자는 색이 보이는 칸을 그대로 세어 함께 바뀝니다. 카드가 화면에 보이면 한 번 움직이고, 다시 보기 단추로 되풀이합니다.
  // 칸을 짚으면(마우스 · 터치 · 화살표) 그 칸의 행과 열이 또렷해지고 나머지 칸은 옅어지며, 툴팁이 실제 값 → 목표와 차이를 적습니다. Esc로 풉니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 칸의 숫자가 화면에 있던 값에서 새 값으로 옮겨 가며(Move: 넘치지 않음) 색은 달성 · 근접 · 미달이 바뀌는 칸에서만 바뀝니다.
  // 같은 이름의 행과 지표가 같은 칸입니다. rows나 columns의 이름이 달라지면 옮겨 가지 않고 바로 그립니다. 이번에 새로 미달이 된 칸만 다 옮겨 간 뒤 한 번 자리를 잡습니다.
  mount('table-tint', (card, d, f) => {
    // 걸러서 남은 것이 없을 때(rows · columns · values가 빈 배열)는 오류가 아니라 빈 화면입니다.
    const empty = (a) => Array.isArray(a) && !a.length;
    if (empty(d.rows) || empty(d.columns) || empty(d.values)) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-tt-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, key: '', cells: [] }));
      return;
    }
    const rows = Array.isArray(d.rows) ? d.rows.map(String) : [], R = rows.length, defs = Array.isArray(d.columns) ? d.columns : [], C = defs.length, N = R * C;
    if (!N || !Array.isArray(d.values) || d.values.length !== R || d.values.some((r) => !Array.isArray(r) || r.length !== C || r.some((v) => v != null && !fin(v)))) throw new Error(tx(d, 'rows · columns · values를 확인하세요.'));
    if (defs.some((c) => !c || !fin(c.goal))) throw new Error(tx(d, 'columns의 goal에 목표를 숫자로 적으세요.'));
    // 지표: 이름 · 목표 · 좋은 방향(dir 1이면 클수록, -1이면 작을수록) · 허용 폭(근접의 폭, 목표 크기에 대한 비율) · 값의 표기. 값은 자리수를 지표마다 고정해, 굴러가는 동안 숫자의 폭이 흔들리지 않습니다.
    const tolOf = (c) => Math.max(0, fin(c.tolerance) ? +c.tolerance : fin(d.tolerance) ? +d.tolerance : 0.05);
    const cols = defs.map((c, j) => {
      const goal = +c.goal, nums = d.values.map((r) => r[j]).filter(fin).map(Number), dec = c.decimals != null ? c.decimals : nums.some((v) => !Number.isInteger(v)) ? 1 : 0;
      const o = { name: String(c.name == null ? '' : c.name), goal, dir: c.better === 'down' ? -1 : 1, slack: tolOf(c) * (goal !== 0 ? Math.abs(goal) : 1), span: Math.max(1, Math.abs(goal), ...nums.map(Math.abs)) };
      o.f = format({ ...c, decimals: dec }, d);
      o.op = o.dir < 0 ? '≤' : '≥';
      o.goalShow = show(format(c, d), goal);
      return o;
    });
    const items = [];
    rows.forEach((name, r) => cols.forEach((col, c) => { const raw = d.values[r][c]; items.push({ r, c, col, key: `${name}\n${col.name}`, v: fin(raw) ? +raw : null }); }));
    const statusOf = (it, v) => { if (v == null) return null; const g = (v - it.col.goal) * it.col.dir; return g >= -1e-9 ? 'met' : g >= -it.col.slack - 1e-9 ? 'near' : 'miss'; };
    const STAT = { met: tx(d, '달성'), near: tx(d, '근접'), miss: tx(d, '미달') };
    items.forEach((it) => { it.st = statusOf(it, it.v); });
    const got = items.filter((it) => it.v != null), nMet = got.filter((it) => it.st === 'met').length, nMiss = got.filter((it) => it.st === 'miss').length;
    const misses = items.filter((it) => it.st === 'miss');
    misses.forEach((it, k) => { it.k = k; });
    const sumOf = (met, miss) => tx(d, '%1개 중 %2개가 목표 달성 · 미달 %3개', got.length, met, miss);
    const gapText = (it, g) => (it.col.f.rel ? show(it.col.f, g) : `${pp(it.col.f, g)}%p`);

    head(card, d, f, null);
    const foot = el('div', 'vzb-foot vzb-fill vzb-tt'), plot = el('div', 'vzb-plot vzb-tt-plot'), grid = el('div', 'vzb-tt-grid');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. 칸 %2개 가운데 %3개가 목표 달성, %4개가 미달입니다. 화살표로 칸을 옮기면 그 칸의 값과 목표를 알려 줍니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', got.length, nMet, nMiss));
    grid.setAttribute('aria-hidden', 'true');
    grid.style.gridTemplateColumns = `fit-content(30%) repeat(${C}, minmax(0, 1fr))`;
    grid.style.gridTemplateRows = `auto repeat(${R}, minmax(28px, 1fr))`;   // 행은 남은 높이를 똑같이 나눠 씁니다
    plot.style.minHeight = `${40 + R * 30}px`;   // 한 행은 30px 밑으로 내려가지 않습니다. 자리가 모자라면 카드가 그만큼 길어집니다
    foot.style.minHeight = `${100 + R * 30}px`;
    plot.append(grid);
    grid.append(el('div', 'vzb-tt-corner'));
    cols.forEach((col) => {
      col.h = el('div', 'vzb-tt-ch');
      col.h.append(el('span', 'vzb-tt-cn', col.name), el('span', 'vzb-tt-cg', `${tx(d, '목표')} ${col.op} ${col.goalShow}`));
      grid.append(col.h);
    });
    const rowH = rows.map((name) => el('div', 'vzb-tt-rh', name));
    rows.forEach((name, r) => {
      grid.append(rowH[r]);
      items.slice(r * C, r * C + C).forEach((it) => {
        it.node = el('div', `vzb-tt-cell${it.v == null ? ' is-null' : ''}${it.st === 'miss' ? ' is-miss' : ''}`);
        it.fill = el('i', `vzb-tt-fill${it.st ? ` is-${it.st}` : ''}`);
        it.val = el('span', 'vzb-tt-v');
        it.node.append(it.fill, it.val);
        grid.append(it.node);
      });
    });
    // 아래 줄: 목표를 달성한 칸의 수(색이 보이는 칸을 세어 적습니다)와 색의 뜻
    const ctl = el('div', 'vzb-tt-ctl'), sumEl = el('p', 'vzb-tt-sum'), legend = el('ul', 'vzb-legend');
    ['met', 'near', 'miss'].forEach((k) => { const li = el('li'); li.append(el('i', `vzb-tt-key is-${k}`), STAT[k]); legend.append(li); });
    const btn = el('button', 'vzb-tt-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-tt-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    ctl.append(sumEl, legend);
    foot.append(plot, ctl);
    card.querySelector('.vzb-hd').append(btn);   // 다시 보기 단추는 머리의 오른쪽 위
    card.append(foot);
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr'), gr = el('tr');
    hr.append(el('th', null, tx(d, '이름')), ...cols.map((c) => el('th', null, c.name)));
    gr.append(el('th', null, tx(d, '목표')), ...cols.map((c) => el('td', null, `${c.op} ${c.goalShow}`)));
    table.append(el('caption', null, d.title || ''), hr, gr);
    rows.forEach((name, r) => {
      const tr = el('tr');
      tr.append(el('th', null, name), ...items.slice(r * C, r * C + C).map((it) => el('td', null, it.v == null ? tx(d, '데이터 없음') : `${show(it.col.f, it.v)} (${STAT[it.st]})`)));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 시간표(밀리초): 값만 보이는 처음(Lead) · 행 사이 간격(Seq를 행 수로 나눔) · 한 행의 색이 번지는 시간(Fade) · 다 번진 뒤의 쉼 · 미달 칸이 자리 잡는 시간(Settle)
    const M = motion(card), SETTLE = M.curve('settle'), [MK, MC] = M.pair('move');
    const T0 = M.ms('lead'), STAG = Math.max(60, Math.min(140, M.ms('seq') / R)), FADE = M.ms('fade') || 1, WAIT = 200, GAPK = 40;
    const FULL = T0 + (R - 1) * STAG + FADE, TOTAL = FULL + WAIT + GAPK * Math.min(misses.length, 6) + SETTLE.dur + 240;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    items.forEach((it) => { it.sv = { x: it.v == null ? 0 : it.v, v: 0 }; it.a = 0; it.start = T0 + it.r * STAG; it.cls = it.st; });
    // 옮겨 가기(데이터가 바뀌어 다시 그릴 때): 숫자는 스프링(Move)으로 새 값에 가고, 색은 칸의 달성 · 근접 · 미달이 바뀔 때만 바뀝니다(Fade).
    const fresh = new Set();
    const paint = (it, st) => { it.cls = st; it.fill.className = `vzb-tt-fill${st ? ` is-${st}` : ''}`; it.node.classList.toggle('is-miss', st === 'miss'); };
    let from = before(card), moving = false, fl = 0;
    function begin(prev) {
      if (!prev || !prev.inView || prev.key !== key || !Array.isArray(prev.cells)) return;
      const old = new Map(prev.cells.map((p) => [p.key, p]));
      items.forEach((it) => {
        const p = old.get(it.key);
        if (p && it.v != null && p.v != null) it.sv = { x: p.v, v: p.vv || 0 };
        it.a = p ? p.a : 0;
        paint(it, it.v == null ? null : statusOf(it, it.sv.x));
        if (it.st === 'miss' && (!p || p.st !== 'miss')) fresh.add(it);
      });
      moving = true;
      t = 1e9;
    }
    const key = `${rows.join('\n')}\t${cols.map((c) => c.name).join('\n')}`;
    let t = 0;
    function settle() {
      moving = false;
      items.forEach((it) => { it.sv.x = it.v == null ? 0 : it.v; it.sv.v = 0; it.a = 1; });
      fl = 0;
    }
    function step(dt) {
      let busy = false;
      items.forEach((it) => {
        if (it.v != null) {
          springTo(it.sv, it.v, MK, MC, dt);
          if (Math.abs(it.sv.x - it.v) > it.col.span * 0.0006 || Math.abs(it.sv.v) > it.col.span * 0.01) busy = true; else { it.sv.x = it.v; it.sv.v = 0; }
        }
        if (it.a < 1) { it.a = Math.min(1, it.a + dt / FADE); busy = true; }
      });
      if (!busy) settle();
    }
    // 미달 칸이 자리를 잡는 움직임: 면이 살짝 커졌다 Settle로 돌아옵니다(0에서 1로 가는 Settle의 자리 u에서 4u(1-u)). 멈춘 장면의 면은 늘 제 크기입니다.
    function pulse(it, ms) {
      const u = SETTLE.at(ms);
      return ms <= 0 || ms >= SETTLE.dur ? 0 : 4 * u * (1 - u);
    }
    function render() {
      let met = 0, miss = 0;
      items.forEach((it) => {
        const v = moving ? it.sv.x : it.v, a = moving ? it.a : clamp((t - it.start) / FADE);
        it.shown = a;
        const txt = v == null ? tx(d, '데이터 없음') : show(it.col.f, v);
        if (it.txt !== txt) { it.txt = txt; it.val.textContent = txt; }
        if (v == null) return;
        const st = statusOf(it, v);
        if (a >= 0.5) { if (st === 'met') met++; else if (st === 'miss') miss++; }
        if (it.cls !== st) paint(it, st);
        const as = a.toFixed(2);
        if (it.as !== as) { it.as = as; it.fill.style.setProperty('--vzb-a', as); }
        const p = moving ? 0 : fresh.size ? (fresh.has(it) ? pulse(it, fl) : 0) : st === 'miss' && it.k != null ? pulse(it, t - FULL - WAIT - GAPK * Math.min(it.k, 6)) : 0;
        const sc = p ? (1 + 0.1 * p).toFixed(3) : '';
        if (it.sc !== sc) { it.sc = sc; it.fill.style.transform = sc ? `scale(${sc})` : ''; it.node.style.zIndex = sc ? 1 : ''; }
      });
      const text = moving || playing ? sumOf(met, miss) : sumOf(nMet, nMiss);   // 색이 번지는 동안에는 색이 보이는 칸을 세고, 그 밖에는 모든 칸을 셉니다
      if (sumEl.textContent !== text) sumEl.textContent = text;
    }
    keep(card, () => ({
      inView, key,
      cells: items.map((it) => ({ key: it.key, v: it.v == null ? null : moving ? it.sv.x : it.v, vv: moving ? it.sv.v : 0, a: moving ? it.a : clamp((t - it.start) / FADE), st: it.cls })),
    }));

    // 재생: 화면에 보일 때(inView)만 움직입니다. 재생 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 곧바로 마지막 장면까지 가고, 갤러리의 되풀이만 그동안 쉽니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않습니다
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, rest = 0, last = 0, raf = 0;
    if (live) t = 1e9;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 거기서 옮겨 가기를 시작합니다)
    if (from) { inView = !!from.inView; begin(from); from = null; }
    // 옮겨 가기와 그 뒤의 한 번 자리 잡기는 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const on = () => card.isConnected && inView && (moving || fresh.size > 0 || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      if (moving) step(dt);
      else if (fresh.size) { fl += dt; if (fl >= SETTLE.dur) fresh.clear(); }
      else if (rest > 0) { rest -= dt; if (rest <= 0) t = 0; }
      else {
        t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1));   // 재생 중에 마우스 · 포커스가 들어오면 멈추지 않고 여덟 배 빠르기로 마지막 장면까지 갑니다
        if (t >= TOTAL) { if (loop) rest = M.ms('rest'); else playing = false; if (holds.size) requestAnimationFrame(() => again(plot)); }   // 마우스 · 포커스 아래에서 끝났으면 다 그린 장면에서 다시 짚습니다
      }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function play() { if (moving) settle(); fresh.clear(); t = 0; rest = 0; last = 0; playing = true; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') holds.add('hover'); });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) holds.add('focus'); });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });

    // 키보드: 화살표로 칸을 옮기고(Home · End는 행의 처음 · 끝), Esc로 풉니다. 처음 누르면 미달인 첫 칸(없으면 첫 칸)을 짚습니다.
    // interact()보다 먼저 듣고 막아, 좌우 화살표가 행을 넘어 이어지지 않게 합니다.
    plot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { ia.end(); return; }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const at = ia.at();
      if (at < 0) { const first = items.findIndex((it) => it.st === 'miss'); ia.show(first < 0 ? 0 : first); return; }
      const r = Math.floor(at / C), c = at % C;
      const to = { ArrowLeft: c > 0 ? at - 1 : at, ArrowRight: c < C - 1 ? at + 1 : at, ArrowUp: r > 0 ? at - C : at, ArrowDown: r < R - 1 ? at + C : at, Home: r * C, End: r * C + C - 1 }[e.key];
      ia.show(to);
    });
    // 툴팁: 칸을 짚으면 그 칸의 행과 열이 또렷해지고 나머지 칸은 옅어집니다. 툴팁은 '실제 → 목표'와 달성 · 근접 · 미달, 목표와의 차이를 적습니다(칸의 숫자를 되풀이하지 않고 견줄 값을 보탭니다).
    const ia = interact(plot, N,
      (cx, cy) => {
        const a = items[0].node.getBoundingClientRect(), b = items[N - 1].node.getBoundingClientRect();
        const c = Math.floor((cx - a.left) / ((b.right - a.left) / C)), r = Math.floor((cy - a.top) / ((b.bottom - a.top) / R));
        return c < 0 || c >= C || r < 0 || r >= R ? -1 : r * C + c;
      },
      (k) => {
        const it = items[k], col = it.col, rect = it.node.getBoundingClientRect(), label = `${rows[it.r]} · ${col.name}`;
        grid.classList.add('is-hover');
        items.forEach((o) => { o.node.classList.toggle('is-line', o.r === it.r || o.c === it.c); o.node.classList.toggle('is-on', o === it); });
        rowH.forEach((h, r) => h.classList.toggle('is-on', r === it.r));
        cols.forEach((o, c) => o.h.classList.toggle('is-on', c === it.c));
        let spec;
        if (it.v == null) spec = { value: tx(d, '데이터 없음') };
        else {
          const g = Math.abs(it.v - col.goal), diff = Math.abs(it.v - col.goal) < 1e-9 ? tx(d, '목표와 같음') : tx(d, it.v > col.goal ? '목표보다 %s 높음' : '목표보다 %s 낮음', gapText(it, g));
          spec = { flow: [{ value: show(col.f, it.v), name: tx(d, '실제') }, { value: `${col.op} ${col.goalShow}`, name: tx(d, '목표') }], note: [{ text: `${STAT[it.st]} · ${diff}`, tone: it.st === 'met' ? 'good' : it.st === 'miss' ? 'bad' : null }] };
        }
        const tb = tipBody(spec, label);
        return { x: rect.left + rect.width / 2, y: rect.top, label, value: tb.node, text: tb.text };
      },
      () => {
        grid.classList.remove('is-hover');
        items.forEach((o) => o.node.classList.remove('is-line', 'is-on'));
        rowH.forEach((h) => h.classList.remove('is-on'));
        cols.forEach((o) => o.h.classList.remove('is-on'));
      },
      false, true);

    render();
    // 화면에 처음 보일 때 움직입니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && (moving || fresh.size)) { if (moving) settle(); fresh.clear(); render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
    kick();
  });
