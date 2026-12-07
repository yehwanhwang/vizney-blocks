  // Gauge Sweep: 지표 하나가 범위(min~max)의 어디쯤인지를 반원 호(180°)로 그리는 게이지입니다. 호가 min에서 값까지 차오르고, 값은 호의 길이입니다.
  // 목표(goal)는 호를 가로지르는 눈금 하나이고, 구간(zones)을 적으면 호 바깥에 나쁨 · 보통 · 좋음 띠를 두릅니다. 범위의 몇 %인지 · 목표까지의 차이 · 구간은 카드가 계산합니다.
  // 호는 첫째 데이터 색 하나이고, 구간 띠만 빨강 · 회색 단계 · 초록입니다(구간을 적었을 때만). 줄어들수록 좋은 값은 better: "down"(목표 이하면 달성)입니다.
  // 움직임: 목표 눈금이 바깥에서 내려앉고(Settle), 호가 min에서 값까지 차오르며(Move: 넘치지 않음) 가운데 큰 숫자가 호와 함께 셉니다.
  // 호가 눈금에 닿는 순간(줄어들수록 좋은 값은 다 찬 순간) 큰 숫자가 한 번 튑니다(Pop). 다 차면 목표까지의 차이와 지난 기간 대비 배지가 나타납니다.
  // 호나 가운데를 짚으면(마우스 · 터치 · 좌우 화살표) 툴팁이 범위 안의 위치를, 구간 띠를 짚으면 그 구간의 범위와 지금 값까지의 거리를 적습니다.
  // 카드가 화면에 보이면 한 번 움직이고, 다시 보기 단추로 되풀이합니다. data-vzb-loop 안(갤러리)에서는 끝에서 잠시 쉬고 되풀이합니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 호와 눈금이 새 값으로 옮겨 갑니다(Move: 넘치지 않음). 호와 눈금은 범위에 대한 비율(화면의 각도)로 옮기므로 범위가 함께 바뀌어도 한 방향으로만 갑니다.
  // 옮겨 가는 동안의 큰 숫자 · 차이 · 배지는 호를 따라 바뀌고, 이번에 새로 목표를 이룬 경우만 다 옮겨 간 뒤 한 번 튑니다. 구간 띠는 옮겨 가지 않고 새 자리로 바로 그립니다.
  mount('gauge-sweep', (card, d, f) => {
    // 걸러서 남은 값이 없을 때(value가 null)는 오류가 아니라 빈 화면입니다.
    if ('value' in d && (d.value == null || d.value === '')) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-gs-none', tx(d, '표시할 항목이 없습니다.')));
      keep(card, () => ({ inView: true, empty: true }));
      return;
    }
    if (!fin(d.value) || !fin(d.min) || !fin(d.max) || +d.max <= +d.min) throw new Error(tx(d, 'value · min · max를 확인하세요.'));
    const value = +d.value, lo = +d.min, hi = +d.max, span = hi - lo;
    const goalOn = fin(d.goal), goal = goalOn ? +d.goal : null, down = d.better === 'down';
    const TONES = ['bad', 'near', 'good'];
    let zones = [];
    if (d.zones != null) {
      if (!Array.isArray(d.zones) || d.zones.length < 2 || d.zones.length > 4 || d.zones.some((z, i) => !z || !fin(z.to) || !TONES.includes(z.tone) || +z.to <= (i ? +d.zones[i - 1].to : lo))) throw new Error(tx(d, 'zones의 to는 오름차순 숫자로, tone은 bad · near · good으로 적으세요.'));
      zones = d.zones.map((z, k) => ({ k, tone: z.tone, from: k ? +d.zones[k - 1].to : lo, to: k === d.zones.length - 1 ? hi : Math.min(hi, +z.to) }));
      zones.forEach((z) => { z.name = tx(d, z.tone === 'bad' ? '나쁨' : z.tone === 'near' ? '보통' : '좋음'); z.f0 = (z.from - lo) / span; z.f1 = (z.to - lo) / span; });
    }
    const Z = zones.length, label = d.goalLabel || tx(d, '목표');
    const clamp = (v) => Math.max(0, Math.min(1, v)), lerp = (a, b, q) => a + (b - a) * q, rnd = (v, dp) => +v.toFixed(dp), frac = (v) => clamp((v - lo) / span);
    const dpOf = (v) => Math.min(2, (String(v).split('.')[1] || '').length);
    const kind = d.format, spec = { format: kind, unit: d.unit, decimals: d.decimals };
    if (spec.decimals == null && (!kind || kind === 'count' || kind === 'days')) spec.decimals = Math.max(dpOf(value), dpOf(lo), dpOf(hi), goalOn ? dpOf(goal) : 0);
    const fi = format(spec, d), dp = spec.decimals != null ? spec.decimals : Math.max(dpOf(value), dpOf(lo), dpOf(hi));
    const amt = (v) => (fi.rel ? show(fi, v) : `${pp(fi, v)}%p`), pct = (v) => `${num(((v - lo) / span) * 100, 0)}%`;
    const cmp = d.compare && fin(d.compare.value) ? { label: d.compare.label, value: +d.compare.value } : null;
    const metOf = (v) => goalOn && (down ? v <= goal + 1e-9 : v >= goal - 1e-9);
    const zoneOf = (v) => zones.find((z) => v <= z.to + 1e-9) || zones[Z - 1];
    const gapOf = (v) => {
      const diff = v - goal;
      return Math.abs(diff) < 1e-9 ? tx(d, '목표와 같음') : tx(d, diff > 0 ? '목표보다 %s 높음' : '목표보다 %s 낮음', amt(Math.abs(diff)));
    };
    // 지금 값의 상태: 구간이 있으면 구간의 색, 없으면 목표를 이뤘을 때만 좋음
    const toneOf = (v) => (Z ? (zoneOf(v).tone === 'near' ? null : zoneOf(v).tone) : metOf(v) ? 'good' : null);
    const statusOf = (v) => (goalOn ? gapOf(v) : tx(d, '범위의 %s', pct(v)));
    const a0 = frac(value), g0 = goalOn ? frac(goal) : -1, met = metOf(value);
    const rangeT = tx(d, '%1~%2', show(fi, lo), show(fi, hi));

    head(card, d, f, null);
    const btn = el('button', 'vzb-gs-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-gs-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    card.querySelector('.vzb-hd').append(btn);   // 다시 보기 단추는 머리의 오른쪽 위
    const foot = el('div', 'vzb-foot vzb-fill vzb-gs'), plot = el('div', 'vzb-plot');
    plot.tabIndex = 0;
    plot.style.minHeight = '168px';
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, Z ? '%1. %2, %3. 좌우 화살표로 구간을 옮깁니다. 모든 값은 이어지는 표에 있습니다.' : '%1. %2, %3. 모든 값은 이어지는 표에 있습니다.', d.title || '', show(fi, value), statusOf(value)));
    const svg = svgEl('svg', { class: 'vzb-gs-svg', 'aria-hidden': 'true' });
    const track = svgEl('path', { class: 'vzb-gs-track' }), fill = svgEl('path', { class: 'vzb-gs-fill' });
    const zoneEls = zones.map((z) => svgEl('path', { class: `vzb-gs-zone is-${z.tone}` }));
    const halo = svgEl('line', { class: 'vzb-gs-halo' }), tickEl = svgEl('line', { class: 'vzb-gs-tick' });
    const loT = svgText(0, 0, show(fi, lo), 'vzb-gs-end', 'middle'), hiT = svgText(0, 0, show(fi, hi), 'vzb-gs-end', 'middle');
    const glT = svgText(0, 0, '', 'vzb-gs-goal', 'middle'), gkey = svgEl('line', { class: 'vzb-gs-tick' });
    svg.append(track, ...zoneEls, fill, halo, tickEl, loT, hiT, glT, gkey);
    // 가운데(호의 구멍 안): 큰 숫자, 목표까지의 차이(없으면 범위의 몇 %), 지난 기간 대비 배지
    const mid = el('div', 'vzb-gs-mid'), numEl = el('div', 'vzb-gs-num'), numT = document.createTextNode(''), unitEl = el('span', 'vzb-unit');
    const sub = el('div', 'vzb-gs-sub'), gapEl = el('div', 'vzb-gs-gap'), cmpEl = el('div', 'vzb-gs-cmp'), bd = el('span', 'vzb-badge'), vs = el('span', 'vzb-vs');
    mid.setAttribute('aria-hidden', 'true');
    numEl.append(numT, unitEl);
    cmpEl.append(bd, vs);
    sub.append(gapEl, ...(cmp ? [cmpEl] : []));
    mid.append(numEl, sub);
    plot.append(svg, mid);
    foot.append(plot);
    card.append(foot);
    // 화면 낭독기용 표: 값 · 범위의 위치 · 목표 · 차이 · 구간
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), tx(d, '값')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    const rowsT = [[d.title || tx(d, '값'), show(fi, value)], [tx(d, '값의 범위'), rangeT], [tx(d, '범위 안 위치'), pct(value)]];
    if (goalOn) rowsT.push([label, show(fi, goal)], [tx(d, '차이'), gapOf(value)]);
    if (cmp) rowsT.push([tx(d, '%s 대비', cmp.label || tx(d, '비교 기간')), show(fi, cmp.value)]);
    zones.forEach((z) => rowsT.push([z.name, tx(d, '%1~%2', show(fi, z.from), show(fi, z.to))]));
    rowsT.forEach(([k, v]) => { const tr = el('tr'); tr.append(el('th', null, k), el('td', null, v)); table.append(tr); });
    sr.append(table);
    card.append(sr);

    // 기하: 반원은 왼쪽(u=0)에서 위를 지나 오른쪽(u=1)으로 갑니다. 놓인 자리에 가장 크게 들어가도록 반지름을 잡고, 위 · 아래 여백(눈금 이름 · 최소 최대)을 뺀 자리의 가운데에 둡니다.
    let W = 0, H = 0, cx = 0, cy = 0, R = 0, r0 = 0, th = 0, ext = 0;
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1);
    const pt = (r, u) => [cx - r * Math.cos(Math.PI * u), cy - r * Math.sin(Math.PI * u)];
    const P = (r, u) => pt(r, u).map(fx).join(',');
    const ring = (ra, rb, u0, u1) => {
      if (u1 - u0 < 0.0004) return '';
      const big = 0;   // 반원 안의 호는 늘 180° 이하입니다
      return `M${P(ra, u0)}A${ra},${ra} 0 ${big} 1 ${P(ra, u1)}L${P(rb, u1)}A${rb},${rb} 0 ${big} 0 ${P(rb, u0)}Z`;
    };
    // 시간표(밀리초): 처음의 뜸(Lead) · 눈금이 내려앉는 시간(Settle) · 호가 차는 시간(Move) · 튀는 시간(Pop)은 움직임 값에서 읽습니다.
    const M = motion(card), MOVE = M.curve('move'), POP = M.curve('pop'), SETTLE = M.curve('settle');
    const T0 = M.ms('lead'), LEAD = SETTLE.dur * 0.5, DUR = MOVE.dur, POPMS = POP.dur, [MK, MC] = M.pair('move'), FADE = M.ms('fade') || 1;
    const bstart = T0 + LEAD, FULL = bstart + DUR, TOTAL = FULL + POPMS + 160;
    let cross = FULL;
    if (goalOn && !down && met && a0 > 0) { let h = 0; while (h < DUR && MOVE.at(h) * a0 < g0) h += 8; cross = bstart + h; }
    let t = 0, moving = false, flash = POPMS, from = before(card), inView = false;
    const sf = { x: a0, v: 0 }, sg = { x: g0, v: 0 }, st = { fresh: false, ta: 1, u0: a0, g0, val0: value, goal0: goalOn ? goal : null };
    function layout(w, h) {
      W = w; H = h;
      svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      ext = Z ? 13 : 8;   // 눈금이 호 바깥으로 나오는 길이
      const padX = 30, padTop = ext + 10, padBot = 26;
      R = Math.max(60, Math.min((w - 2 * padX) / 2, h - padTop - padBot));
      th = Math.max(14, Math.min(30, R * 0.17));
      r0 = R - th;
      cx = w / 2;
      cy = Math.max(padTop + R, (h - (R + padTop + padBot)) / 2 + padTop + R);
      track.setAttribute('d', ring(R, r0, 0, 1));
      zones.forEach((z, k) => zoneEls[k].setAttribute('d', ring(R + 9, R + 5, z.f0, z.f1)));
      const mr = R - th / 2, ly = cy + 17;
      loT.setAttribute('x', fx(cx - mr)); loT.setAttribute('y', fx(ly)); hiT.setAttribute('x', fx(cx + mr)); hiT.setAttribute('y', fx(ly));
      // 좁아서 최소 · 최대가 목표 이름과 겹치면 최소 · 최대를 접습니다(범위는 툴팁과 표에 남습니다).
      const gw = goalOn ? textW(`${label} ${show(fi, goal)}`, 400, fam, 12) + 14 : 0, lw = textW(loT.textContent, 400, fam, 12), hw = textW(hiT.textContent, 400, fam, 12);
      const clash = goalOn && (cx - mr + lw / 2 + 6 > cx + 5 - gw / 2 || cx + mr - hw / 2 - 6 < cx + 5 + gw / 2);
      loT.setAttribute('display', clash ? 'none' : 'block'); hiT.setAttribute('display', clash ? 'none' : 'block');
      const small = r0 < 70, wide = 2 * (r0 - 6);
      mid.classList.toggle('is-small', small);
      mid.classList.toggle('is-nocmp', r0 < 100);   // 구멍이 좁으면 배지 줄은 접습니다(툴팁과 표에 남습니다)
      mid.style.left = `${fx(cx - wide / 2)}px`; mid.style.width = `${fx(wide)}px`; mid.style.bottom = `${fx(h - cy + 2)}px`;
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 앞 장면에서 시작합니다: 호와 눈금은 앞 화면의 각도에서 새 자리로, 숫자는 호가 간 만큼의 비율로 앞 값에서 새 값으로 갑니다.
    function begin(prev) {
      if (!prev || !prev.inView || prev.empty || typeof prev.u !== 'number') return;
      sf.x = prev.u; sf.v = prev.uv || 0;
      st.u0 = prev.u; st.val0 = prev.val; st.goal0 = prev.goal;
      if (prev.g >= 0) { sg.x = prev.g; sg.v = prev.gv || 0; st.g0 = prev.g; st.ta = prev.ta; } else if (goalOn) { st.ta = 0; st.g0 = g0; }
      st.fresh = met && (!prev.met || prev.fresh);
      moving = true; flash = POPMS; t = 1e9;
    }
    function settle() { moving = false; sf.x = a0; sf.v = 0; sg.x = g0; sg.v = 0; st.ta = goalOn ? 1 : 0; flash = st.fresh ? 0 : POPMS; }
    function step(dt) {
      let busy = false;
      const go = (s, to) => { springTo(s, to, MK, MC, dt); if (Math.abs(s.x - to) > 0.0006 || Math.abs(s.v) > 0.01) busy = true; else { s.x = to; s.v = 0; } };
      go(sf, a0);
      if (goalOn) go(sg, g0);
      const ta = goalOn ? 1 : 0;
      if (st.ta !== ta) { st.ta = st.ta < ta ? Math.min(1, st.ta + dt / FADE) : Math.max(0, st.ta - dt / FADE); busy = true; }
      if (!busy) settle();
    }
    const tent = (p) => 1 - Math.abs(2 * clamp(p) - 1);
    const qOf = () => {
      const du = a0 - st.u0, dg = g0 - st.g0;
      return clamp(Math.abs(du) > 1e-4 ? (sf.x - st.u0) / du : goalOn && Math.abs(dg) > 1e-4 ? (sg.x - st.g0) / dg : 1);
    };
    // 지금 모습: 호의 비율(u) · 눈금의 비율(g)과 내려앉음(drop) · 투명도(ta) · 값(val) · 목표값(goal)
    const nowOf = () => {
      if (moving) {
        const q = qOf();
        return { u: sf.x, g: sg.x, drop: 0, ta: st.ta, val: lerp(st.val0, value, q), goal: goalOn ? lerp(st.goal0 == null ? goal : st.goal0, goal, q) : st.goal0, shown: 1 };
      }
      const p = clamp(MOVE.at(t - bstart)), val = lo + (value - lo) * p;
      return { u: frac(val), g: g0, drop: 1 - clamp(SETTLE.at(t - T0)), ta: clamp((t - T0) / FADE), val, goal, shown: clamp((t - FULL + 120) / 240) };
    };
    let now = null, numKey = null, subKey = null, glKey = null;
    function render() {
      if (!W) return;
      const n = nowOf(), mv = moving;
      now = n;
      fill.setAttribute('d', ring(R, r0, 0, Math.min(0.9999, n.u)));
      const gu = n.g >= 0 ? n.g : g0;
      if ((goalOn || n.ta > 0) && gu >= 0) {
        const o = 10 * n.drop, [x1, y1] = pt(r0 - 5 + o, gu), [x2, y2] = pt(R + ext + o, gu);
        [halo, tickEl].forEach((ln) => { ln.setAttribute('x1', fx(x1)); ln.setAttribute('y1', fx(y1)); ln.setAttribute('x2', fx(x2)); ln.setAttribute('y2', fx(y2)); ln.setAttribute('opacity', fx(n.ta)); });
        const gv = n.goal == null ? goal : n.goal, text = `${label} ${show(fi, rnd(gv, dp))}`;
        if (glKey !== text) { glKey = text; glT.textContent = text; }
        const w = textW(text, 400, fam, 12);
        glT.setAttribute('x', fx(cx + 5)); glT.setAttribute('y', fx(cy + 17)); glT.setAttribute('opacity', fx(n.ta));
        gkey.setAttribute('x1', fx(cx - w / 2 - 1)); gkey.setAttribute('x2', fx(cx - w / 2 - 1)); gkey.setAttribute('y1', fx(cy + 10)); gkey.setAttribute('y2', fx(cy + 22)); gkey.setAttribute('opacity', fx(n.ta));
      } else { halo.setAttribute('opacity', 0); tickEl.setAttribute('opacity', 0); glT.setAttribute('opacity', 0); gkey.setAttribute('opacity', 0); }
      const val = rnd(n.val, dp), [a, u] = fi.parts(val), key = `${a}|${u}`;
      if (numKey !== key) { numKey = key; numT.nodeValue = a; unitEl.textContent = u; unitEl.style.display = u ? '' : 'none'; }
      const pop = mv ? 0 : st.fresh && flash < POPMS ? tent(POP.at(flash)) : met && !st.fresh && t >= cross ? tent(POP.at(t - cross)) : 0;
      numEl.style.transform = pop ? `scale(${(1 + 0.12 * pop).toFixed(3)})` : '';
      // 목표까지의 차이와 배지: 호와 함께 바뀌고, 처음 재생에서는 다 찬 뒤에 나타납니다.
      const tone = toneOf(val), dv = cmp ? delta(fi, val, cmp.value, d.better) : null;
      const sk = `${statusOf(val)}|${tone}|${dv ? `${dv.dir}|${dv.tone}|${dv.text}` : ''}`;
      if (subKey !== sk) {
        subKey = sk;
        gapEl.textContent = statusOf(val);
        gapEl.className = `vzb-gs-gap${tone ? ` is-${tone}` : ''}`;
        if (dv) {
          bd.className = `vzb-badge vzb-${dv.tone}`;
          bd.replaceChildren(...(dv.dir ? [arrow(dv.dir), el('span', 'vzb-sr', tx(d, dv.dir > 0 ? '증가' : '감소'))] : []), dv.text);
          vs.textContent = tx(d, '%s 대비', cmp.label || tx(d, '비교 기간'));
        }
      }
      sub.style.opacity = fx(n.shown);
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 아직 그리기 전이면 받은 장면을 그대로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const n = now || nowOf();
      return { inView, u: n.u, uv: moving ? sf.v : 0, g: goalOn || st.ta > 0 ? n.g : -1, gv: moving ? sg.v : 0, ta: n.ta, val: n.val, goal: n.goal, met: metOf(n.val), fresh: st.fresh && (moving || flash < POPMS) };
    });

    // 재생: 화면에 보일 때(inView)만 움직입니다. 재생 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 곧바로 마지막 장면까지 가고, 갤러리의 되풀이만 그동안 쉽니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live'), loop = !!card.closest('[data-vzb-loop]'), holds = new Set();
    let playing = false, seen = false, rest = 0, last = 0, raf = 0;
    // 옮겨 가기와 그 뒤의 한 번 튐은 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const on = () => card.isConnected && inView && (moving || flash < POPMS || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { last = 0; return; }
      const dt = last ? Math.min(100, stamp - last) : 16;
      last = stamp;
      if (moving) step(dt);
      else if (flash < POPMS) { flash += dt; if (flash >= POPMS) st.fresh = false; }
      else if (rest > 0) { rest -= dt; if (rest <= 0) t = 0; }
      else { t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1)); if (t >= TOTAL) { if (loop) rest = M.ms('rest'); else playing = false; if (holds.size) requestAnimationFrame(() => again(plot)); } }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function play() { if (moving) settle(); flash = POPMS; st.fresh = false; t = 0; rest = 0; last = 0; playing = true; render(); kick(); }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') holds.add('hover'); });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) holds.add('focus'); });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 툴팁: 0번은 값(범위 안의 위치 · 목표까지의 차이 · 지금 구간), 1번부터는 구간 띠(그 구간의 범위와 지금 값까지의 거리).
    // 큰 숫자와 차이의 글자는 숨기지 않고, 툴팁은 그 숫자를 되풀이하지 않고 어떻게 나왔는지(범위의 몇 %, 어느 구간)를 적습니다.
    const hit = (x, y) => {
      const b = svg.getBoundingClientRect(), dx = x - b.left - cx, dy = y - b.top - cy, dist = Math.hypot(dx, dy);
      if (dy > 10 || dist > R + 14) return -1;
      if (!Z || dist < r0 - 2) return 0;
      const u = clamp(Math.atan2(-dy, -dx) / Math.PI), k = zones.findIndex((z) => u <= z.f1 + 1e-9);
      return 1 + (k < 0 ? Z - 1 : k);
    };
    interact(plot, 1 + Z, hit,
      (k) => {
        const b = svg.getBoundingClientRect();
        svg.classList.add('is-hover');
        zoneEls.forEach((p, j) => p.classList.toggle('is-on', j === k - 1));
        let u, tb, name;
        if (k === 0) {
          u = a0; name = d.title || '';
          const z = Z ? zoneOf(value) : null;
          tb = tipBody({ value: goalOn ? gapOf(value) : tx(d, '범위의 %s', pct(value)), tone: toneOf(value), note: [goalOn ? tx(d, '범위 %1의 %2', rangeT, pct(value)) : tx(d, '범위 %s', rangeT), ...(z ? [{ text: tx(d, '%s 구간', z.name), tone: z.tone === 'near' ? null : z.tone }] : [])] }, name);
        } else {
          const z = zones[k - 1];
          u = (z.f0 + z.f1) / 2; name = z.name;
          const inside = value >= z.from - 1e-9 && value <= z.to + 1e-9;
          tb = tipBody({ value: tx(d, '%1~%2', show(fi, z.from), show(fi, z.to)), note: inside ? tx(d, '지금 값이 이 구간에 있음') : value < z.from ? tx(d, '%s 더 가면 이 구간', amt(z.from - value)) : tx(d, '%s 내려가면 이 구간', amt(value - z.to)) }, name);
        }
        const [px, py] = pt(R + 16, u);
        return { x: b.left + px, y: b.top + py, side: px < cx ? 'left' : 'right', label: name, value: tb.node, text: tb.text };
      },
      () => { svg.classList.remove('is-hover'); zoneEls.forEach((p) => p.classList.remove('is-on')); },
      false, true);

    if (live) t = 1e9;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && (moving || flash < POPMS)) { if (moving) settle(); flash = POPMS; st.fresh = false; render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
