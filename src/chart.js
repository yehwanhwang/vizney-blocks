  /* 툴팁과 조작: 마우스는 올리면 보이고 벗어나면 숨깁니다. 터치는 탭하면 보이고 다른 곳을 탭하면 닫힙니다.
     키보드는 그래프에 포커스한 뒤 화살표로 옮깁니다(가로 그래프는 좌우, 목록은 위아래). */
  let tip, tipDark = false;
  // value는 글자나 요소입니다. side가 참이면 점 위가 아니라 세로선 옆, 그래프 윗선에 맞춰 둡니다(선 · 막대 차트).
  // avoid는 덮으면 안 되는 레이블들의 화면 자리({ left, right, top, bottom, weight } 목록)입니다. 주면 짚은 자리의 옆 · 위 · 아래 자리 가운데
  // 레이블을 덮는 넓이가 가장 작은 곳에 둡니다. weight(기본 1)로 짚은 항목의 레이블을 흐려진 레이블보다 무겁게 셉니다.
  // 목록 대신 { rects, within }을 주면 within(그래프의 화면 자리) 안의 자리를 먼저 씁니다. 레이블이 카드 가득 흩어진 차트에서 툴팁이 빈자리를 찾아 카드 밖 멀리 나가지 않게 하기 위해서입니다.
  function showTip(x, y, label, value, side, avoid) {
    if (!tip) {
      tip = el('div', 'vzb-tip');
      tip.setAttribute('aria-hidden', 'true');
      document.body.append(tip);
    }
    tip.classList.toggle('vzb-dark', tipDark);
    tip.replaceChildren(el('span', 'vzb-tip-label', label), typeof value === 'string' ? el('span', 'vzb-tip-value', value) : value);
    tip.classList.add('is-on');
    const w = tip.offsetWidth, h = tip.offsetHeight, W = window.innerWidth, H = window.innerHeight;
    const box = avoid && !Array.isArray(avoid) ? avoid.within : null;
    if (avoid && !Array.isArray(avoid)) avoid = avoid.rects;
    if (avoid && avoid.length) {
      const cl = (v, lo, hi) => Math.min(Math.max(lo, v), hi);
      // 툴팁이 들어갈 만큼 크면 within 안에, 아니면 화면 안에 둡니다.
      const fit = box && box.right - box.left >= w + 16 && box.bottom - box.top >= h + 16;
      const L = fit ? Math.max(8, box.left + 8) : 8, R = fit ? Math.min(W - 8, box.right - 8) : W - 8, T = fit ? Math.max(8, box.top + 8) : 8, B = fit ? Math.min(H - 8, box.bottom - 8) : H - 8;
      const at = (l, t) => ({ l: cl(l, L, Math.max(L, R - w)), t: cl(t, T, Math.max(T, B - h)) });
      // 덮는 넓이(틈 4px 포함)가 가장 작은 자리를 고르고, 같으면 앞의 자리를 씁니다.
      const cover = (c) => avoid.reduce((a, r) => a + (r.weight ?? 1) * Math.max(0, Math.min(c.l + w + 4, r.right) - Math.max(c.l - 4, r.left)) * Math.max(0, Math.min(c.t + h + 4, r.bottom) - Math.max(c.t - 4, r.top)), 0);
      // 자리는 가까운 것부터: 옆(먼저 쓸 쪽 → 반대쪽)에서 높이를 24px씩 위아래로 옮겨 보고, 짚은 자리의 위 · 아래도 봅니다.
      const sides = side === 'left' ? [x - w - 14, x + 14] : [x + 14, x - w - 14];
      const list = [];
      for (let k = 0; k <= 6; k++) [k, -k].forEach((j, n) => { if (!n || k) sides.forEach((l) => list.push(at(l, y - h / 2 + j * 24))); });
      list.push(at(x - w / 2, y - h - 12), at(x - w / 2, y + 16));
      list.sort((a, b) => Math.hypot(a.l + w / 2 - x, a.t + h / 2 - y) - Math.hypot(b.l + w / 2 - x, b.t + h / 2 - y));
      let best = list[0], bc = Infinity;
      if (fit) {
        // within 안에서는 12px 격자의 모든 자리를 봅니다. 짚은 자리를 덮지 않고, 레이블을 덜 덮고, 그다음으로 가까운 자리를 고릅니다(멀어지는 거리의 제곱 × 0.01을 덮는 넓이에 더해 견줍니다).
        // within 밖의 자리(화면 안)도 함께 견주되, 밖으로 나간 넓이 × 0.1을 더합니다. 안에서는 짚은 항목의 레이블을 하나 넘게 덮어야 할 때만 밖으로 나갑니다.
        const vp = (l, t) => ({ l: cl(l, 8, W - w - 8), t: cl(t, 8, H - h - 8) });
        [x + 14, x - w - 14].forEach((l) => [-h / 2, -h - 12, 16].forEach((dy) => list.push(vp(l, y + dy))));
        list.push(vp(x - w / 2, y - h - 12), vp(x - w / 2, y + 16));
        for (let t = T; t <= B - h; t += 12) for (let l = L; l <= R - w; l += 12) list.push({ l, t });
        const far = (c) => { const dx = Math.max(c.l - x, 0, x - c.l - w), dy = Math.max(c.t - y, 0, y - c.t - h); return dx * dx + dy * dy; };
        const out = (c) => w * h - Math.max(0, Math.min(c.l + w, box.right) - Math.max(c.l, box.left)) * Math.max(0, Math.min(c.t + h, box.bottom) - Math.max(c.t, box.top));
        list.forEach((c) => { const d = far(c), v = d < 144 ? Infinity : cover(c) + 0.01 * d + 0.1 * out(c); if (v < bc - 0.5) { bc = v; best = c; } });
      } else list.forEach((c) => { const v = cover(c); if (v < bc - 0.5) { bc = v; best = c; } });
      tip.style.left = `${best.l}px`;
      tip.style.top = `${best.t}px`;
      return;
    }
    if (side) {
      // side가 'left'이면 짚은 자리의 왼쪽을 먼저, 그 밖에는 오른쪽을 먼저 씁니다. 자리가 모자라면 반대쪽으로 넘기고, 높이는 짚은 자리에 가운데를 맞춥니다.
      // 짚은 표시의 위(머리의 대표 수치나 레이블)를 덮지 않아야 하는 차트가 씁니다.
      const right = x + 14 + w <= W - 8, left = x - w - 14 >= 8;
      tip.style.left = `${(side === 'left' ? left || !right : !right) ? Math.max(8, x - w - 14) : x + 14}px`;
      tip.style.top = `${Math.min(Math.max(8, y - h / 2), H - h - 8)}px`;
      return;
    }
    tip.style.left = `${Math.min(Math.max(8, x - w / 2), W - w - 8)}px`;
    tip.style.top = `${y - h - 12 < 8 ? y + 16 : y - h - 12}px`;
  }
  function hideTip() { if (tip) tip.classList.remove('is-on'); }
  // 툴팁 내용: { value, tone, note } 또는 { rows: [{ tone, value, name }], note }, { value, flow: [{ value, name }], note }. 값이 먼저, 이름은 뒤에 옅게 적습니다.
  // 증감은 차트와 같은 뜻의 색으로 적습니다: tone이 'good'이면 초록, 'bad'면 빨강. note의 줄도 { text, tone }으로 색을 줄 수 있습니다.
  function tipBody(spec, label) {
    const body = el('span', 'vzb-tip-body');
    let text = label;
    // value는 짚은 값(big이면 18px로 크게), rows는 그 값을 이루는 항목들(견본 · 값 · 이름)입니다. 둘을 함께 주면 값 아래에 항목을 적습니다.
    // 견본은 tone(색 이름)으로 칠하고, box면 네모로 그립니다. flow는 앞에서 뒤로 넘어가는 값들을 화살표(→)로 한 줄에 잇습니다(예: 앞 단계 → 뒤 단계).
    if (spec.value != null) {
      body.append(el('span', `vzb-tip-value${spec.big ? ' is-big' : ''}${spec.tone ? ` is-${spec.tone}` : ''}`, spec.value));
      text += ` ${spec.value}`;
    }
    if (spec.rows) {
      const grid = el('span', 'vzb-tip-rows');
      spec.rows.forEach((r) => {
        const row = el('span', 'vzb-tip-row'), key = el('i', `vzb-tip-key${r.tone ? ` vzb-${r.tone}` : ''}${r.box ? ' is-box' : ''}`);
        row.append(key, el('b', null, r.value), el('span', null, r.name));
        grid.append(row);
        text += `, ${r.name} ${r.value}`;
      });
      body.append(grid);
    }
    if (spec.flow) {
      const line = el('span', 'vzb-tip-flow');
      spec.flow.forEach((r, i) => {
        if (i) line.append(el('span', 'vzb-tip-arrow', '→'));
        const item = el('span', 'vzb-tip-flow-item');
        item.append(el('b', null, r.value), el('span', null, r.name));
        line.append(item);
      });
      body.append(line);
      text += `, ${spec.flow.map((r) => `${r.name} ${r.value}`).join(' → ')}`;
    }
    // note는 한 줄 글 또는 줄마다 나눈 배열입니다.
    (Array.isArray(spec.note) ? spec.note : [spec.note]).filter(Boolean).forEach((line) => {
      const o = typeof line === 'object' ? line : { text: line };
      body.append(el('span', `vzb-tip-note${o.tone ? ` is-${o.tone}` : ''}`, o.text));
      text += `, ${o.text}`;
    });
    return { node: body, text };
  }
  // 범례: [{ name, tone, box(면), dot(점), dim(옅게), tick(세로 눈금) }]. 선은 짧은 선, 막대와 면은 네모, 점은 동그라미로 표시합니다.
  function legendEl(items) {
    const ul = el('ul', 'vzb-legend');
    items.forEach((it) => {
      const li = el('li');
      li.append(el('i', `vzb-key vzb-${it.tone}${it.box ? ' is-box' : ''}${it.dot ? ' is-dot' : ''}${it.dim ? ' is-dim' : ''}${it.tick ? ' is-tick' : ''}`), it.name);
      ul.append(li);
    });
    return ul;
  }
  // 글자 폭(12px 기준, size를 주면 그 크기)과 SVG 글자
  let meter;
  function textW(s, weight, family, size) {
    meter = meter || document.createElement('canvas').getContext('2d');
    meter.font = `${weight} ${size || 12}px ${family}`;
    return meter.measureText(s).width;
  }
  function svgText(x, y, s, cls, anchor) {
    const t = svgEl('text', { x, y, class: cls, 'text-anchor': anchor || 'start' });
    t.textContent = s;
    return t;
  }
  // 차이를 부호와 함께 적습니다. 비율 지표는 %p입니다.
  function signed(f, diff) {
    const s = diff > 0 ? '+' : diff < 0 ? '-' : '';   // 줄어든 값은 하이픈(-)으로 적습니다. 복사해 표 계산기에 붙여도 음수로 읽힙니다
    return f.rel ? `${s}${show(f, Math.abs(diff))}` : `${s}${pp(f, diff)}%p`;
  }
  // pick(clientX, clientY) → 순번, point(순번) → { x, y, label, value, text, side }(화면 좌표), clear() → 강조 해제
  // n은 개수나 개수를 돌려주는 함수입니다. vertical이면 위아래 화살표로 옮깁니다. 돌려주는 { show(순번), at() }로 키를 더 붙입니다.
  // 아무것도 고르지 않은 채 화살표를 누르면 기간 차트는 마지막(최근)부터, vertical이나 first면 첫 순번부터 짚습니다.
  function interact(plot, n, pick, point, clear, vertical, first) {
    let idx = -1, touched = false;
    const count = () => (typeof n === 'function' ? n() : n);
    const live = el('span', 'vzb-sr');
    live.setAttribute('aria-live', 'polite');
    plot.after(live);
    const go = (i) => {
      if (i < 0 || i >= count()) return;
      idx = i;
      const p = point(i);
      tipDark = !!plot.closest('.vzb-dark');
      showTip(p.x, p.y, p.label, p.value, p.side, p.avoid && p.avoid());
      live.textContent = p.text || `${p.label} ${p.value}`;
    };
    const end = () => {
      if (idx < 0) return;
      idx = -1;
      clear();
      hideTip();
    };
    const [back, next] = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    // pick이 -1이면(조각 밖) 강조를 풉니다.
    const at = (e) => { const i = pick(e.clientX, e.clientY); if (i < 0) end(); else go(i); };
    plot.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' || touched) at(e); });
    plot.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { touched = true; at(e); } });
    plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') end(); });
    // 문서와 창에 건 듣기는 그래프가 페이지에서 빠지면(카드를 다시 그리면) 스스로 풉니다.
    const away = (e) => { if (!plot.isConnected) document.removeEventListener('pointerdown', away, true); else if (touched && !plot.contains(e.target)) { touched = false; end(); } };
    document.addEventListener('pointerdown', away, true);
    plot.addEventListener('keydown', (e) => {
      if (e.key !== back && e.key !== next) return;
      e.preventDefault();
      const last = count() - 1;
      go(idx < 0 ? (vertical || first ? 0 : last) : Math.max(0, Math.min(last, idx + (e.key === next ? 1 : -1))));
    });
    plot.addEventListener('blur', end);
    const scrolled = () => { if (!plot.isConnected) window.removeEventListener('scroll', scrolled); else end(); };
    window.addEventListener('scroll', scrolled, { passive: true });
    return { show: go, at: () => idx, end };
  }
