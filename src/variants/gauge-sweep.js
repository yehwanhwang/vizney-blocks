  // Gauge Sweep: 지표 하나가 범위(min~max)의 어디쯤인지를 반원 호(180°)로 그리는 게이지입니다. 값은 호의 길이입니다.
  // 목표(goal)는 호를 가로지르는 글자색 눈금이고, 이름과 값은 눈금의 바깥 끝에 붙입니다.
  // 호는 첫째 데이터 색 하나입니다. 구간(zones)은 적었을 때만 호 바깥에 띠로 두릅니다(빨강 · 회색 단계 · 초록). 줄어들수록 좋은 값은 better: "down"입니다.
  // 페이스(period: 기간의 total 가운데 done만큼 지남): 채운 호는 오늘까지의 값이고, 호 끝에서 '지금 속도로 기간을 마치면 닿을 값'까지를 윤곽선으로 긋습니다.
  // 닿을 값(값 × total ÷ done)과 목표와의 차이는 카드가 계산합니다. 아직 없는 값이라 면이 아니라 선이고, 하루 평균에 남은 날을 곱한 셈일 뿐 예측이 아닙니다.
  // 움직임: 호가 오늘까지의 값에 서고(Fade), 잠깐 뒤 날짜가 done에서 total까지 넘어가는 동안 윤곽선이 닿을 자리까지 뻗습니다(Move: 넘치지 않음).
  // 밑줄 아래의 날짜 · 닿을 값 · 목표와의 차이 배지가 윤곽선을 따라 셉니다. 윤곽선이 목표 눈금을 지나는 순간 눈금이 한 번 튑니다(Pop).
  // period가 없으면 다 끝난 기간의 값으로 보고, 호가 min에서 값까지 차오르며 큰 숫자가 함께 셉니다. 지난 기간 대비 배지(compare)는 이때만 적습니다.
  // 호나 가운데를 짚으면(마우스 · 터치 · 좌우 화살표) 툴팁이 닿을 값이 어떻게 나왔는지(오늘까지 → 기간 끝, 하루 평균)를, 구간 띠를 짚으면 그 구간의 범위와 지금 값까지의 거리를 적습니다.
  // 카드가 화면에 보이면 한 번 움직이고, 다시 보기 단추로 되풀이합니다. data-vzb-loop 안(갤러리)에서는 끝에서 잠시 쉬고 되풀이합니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 호 · 윤곽선의 끝 · 눈금이 새 값으로 옮겨 갑니다(Move: 넘치지 않음). 범위에 대한 비율(화면의 각도)로 옮기므로 범위가 함께 바뀌어도 한 방향으로만 갑니다.
  // 옮겨 가는 동안의 숫자와 배지는 호와 윤곽선을 따라 바뀌고, 이번에 새로 목표에 닿은 경우만 다 옮겨 간 뒤 한 번 튑니다. 구간 띠는 옮겨 가지 않고 새 자리로 바로 그립니다.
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
    // 페이스(period): 기간의 total 가운데 done만큼 지났을 때, 지금 속도로 기간을 마치면 닿을 값(land)을 카드가 계산합니다. 단위(unit)는 day(기본) · week · month입니다.
    if (d.period != null && (!fin(d.period.done) || !fin(d.period.total) || +d.period.done <= 0 || +d.period.total < +d.period.done)) throw new Error(tx(d, 'period의 done은 0보다 크고 total 이하인 숫자로 적으세요.'));
    const pace = d.period != null ? { done: +d.period.done, total: +d.period.total, unit: d.period.unit === 'week' || d.period.unit === 'month' ? d.period.unit : 'day' } : null;
    const land = pace ? lo + ((+d.value - lo) * pace.total) / pace.done : null;
    const pu = pace ? pace.unit : '', pn = (v) => num(v, Math.min(1, dpOf(v)));
    // 기간의 글: '30일 중 18일', '지금 속도로 30일', '18일'(툴팁), '하루 2,807만씩'(툴팁)
    const spanT = () => tx(d, pu === 'week' ? '%2주 중 %1주' : pu === 'month' ? '%2개월 중 %1개월' : '%2일 중 %1일', pn(pace.done), pn(pace.total));
    const paceT = (v) => tx(d, pu === 'week' ? '지금 속도로 %s주' : pu === 'month' ? '지금 속도로 %s개월' : '지금 속도로 %s일', v);
    const atT = (v) => tx(d, pu === 'week' ? '%s주' : pu === 'month' ? '%s개월' : '%s일', pn(v));
    const rateT = (v) => tx(d, pu === 'week' ? '한 주 %s씩' : pu === 'month' ? '한 달 %s씩' : '하루 %s씩', v);
    // 지난 기간 대비 배지는 다 끝난 기간의 값(period 없음)에만 적습니다.
    const cmp = !pace && d.compare && fin(d.compare.value) ? { label: d.compare.label, value: +d.compare.value } : null;
    const metOf = (v) => goalOn && (down ? v <= goal + 1e-9 : v >= goal - 1e-9);
    const zoneOf = (v) => zones.find((z) => v <= z.to + 1e-9) || zones[Z - 1];
    const gapOf = (v) => {
      const diff = v - goal;
      return Math.abs(diff) < 1e-9 ? tx(d, '목표와 같음') : tx(d, diff > 0 ? '목표보다 %s 높음' : '목표보다 %s 낮음', amt(Math.abs(diff)));
    };
    // 지금 값의 상태: 구간이 있으면 구간의 색, 없으면 목표를 이뤘을 때만 좋음
    const toneOf = (v) => (Z ? (zoneOf(v).tone === 'near' ? null : zoneOf(v).tone) : metOf(v) ? 'good' : null);
    const statusOf = (v) => (goalOn ? gapOf(v) : tx(d, '범위의 %s', pct(v)));
    const a0 = frac(value), g0 = goalOn ? frac(goal) : -1, met = metOf(value), l0 = pace ? frac(land) : -1, hitGoal = pace ? metOf(land) : met;
    // 닿을 값과 목표의 차이: 짧게 적습니다(배지).
    const shortOf = (v) => { const diff = v - goal; return Math.abs(diff) < 1e-9 ? tx(d, '목표와 같음') : tx(d, diff > 0 ? '%s 넘김' : down ? '%s 아래' : '%s 모자람', amt(Math.abs(diff))); };
    const paceLine = pace ? `${spanT()}, ${paceT(pn(pace.total))} ${show(fi, land)}${goalOn ? `, ${shortOf(land)}` : ''}` : '';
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
    plot.setAttribute('aria-label', tx(d, Z ? '%1. %2, %3. 좌우 화살표로 구간을 옮깁니다. 모든 값은 이어지는 표에 있습니다.' : '%1. %2, %3. 모든 값은 이어지는 표에 있습니다.', d.title || '', show(fi, value), pace ? paceLine : statusOf(value)));
    const svg = svgEl('svg', { class: 'vzb-gs-svg', 'aria-hidden': 'true' });
    const track = svgEl('path', { class: 'vzb-gs-track' }), fill = svgEl('path', { class: 'vzb-gs-fill' });
    const zoneEls = zones.map((z) => svgEl('path', { class: `vzb-gs-zone is-${z.tone}` }));
    const halo = svgEl('line', { class: 'vzb-gs-halo' }), tickEl = svgEl('line', { class: 'vzb-gs-tick' });
    const loT = svgText(0, 0, show(fi, lo), 'vzb-gs-end', 'middle'), hiT = svgText(0, 0, show(fi, hi), 'vzb-gs-end', 'middle');
    // 목표 눈금 끝의 이름(위)과 값(아래)
    const glN = svgText(0, 0, label, 'vzb-gs-goal', 'middle'), glV = svgText(0, 0, '', 'vzb-gs-goal is-val', 'middle');
    const proj = svgEl('path', { class: 'vzb-gs-proj' });   // 지금 속도로 닿을 자리까지: 아직 없는 값이라 면이 아니라 윤곽선입니다
    svg.append(track, ...zoneEls, fill, proj, halo, tickEl, loT, hiT, glN, glV);
    // 가운데(호의 구멍 안): 큰 숫자와, 그 아래 지난 날짜(period가 없으면 목표까지의 차이, 목표도 없으면 범위의 몇 %).
    // 호의 밑줄 아래 가운데의 줄: 넘어가는 날짜 · 닿을 값 · 목표와의 차이 배지(period가 없으면 지난 기간 대비 배지).
    const mid = el('div', 'vzb-gs-mid'), numEl = el('div', 'vzb-gs-num'), numT = document.createTextNode(''), unitEl = el('span', 'vzb-unit');
    const sub = el('div', 'vzb-gs-sub'), gapEl = el('div', 'vzb-gs-gap'), cmpEl = el('div', 'vzb-gs-cmp'), bd = el('span', 'vzb-badge'), vs = el('span', 'vzb-vs');
    mid.setAttribute('aria-hidden', 'true');
    numEl.append(numT, unitEl);
    const pvEl = el('b', 'vzb-gs-pv');
    if (pace) cmpEl.append(vs, pvEl, ...(goalOn ? [bd] : [])); else cmpEl.append(bd, vs);
    sub.append(gapEl);
    mid.append(numEl, sub);
    cmpEl.classList.add('vzb-gs-row');
    cmpEl.setAttribute('aria-hidden', 'true');
    plot.append(svg, mid, ...(cmp || pace ? [cmpEl] : []));
    foot.append(plot);
    card.append(foot);
    // 화면 낭독기용 표: 값 · 범위의 위치 · 목표 · 차이 · 구간
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '이름'), tx(d, '값')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    const rowsT = [[d.title || tx(d, '값'), show(fi, value)], [tx(d, '값의 범위'), rangeT], [tx(d, '범위 안 위치'), pct(value)]];
    if (goalOn) rowsT.push([label, show(fi, goal)], [tx(d, '차이'), gapOf(value)]);
    if (cmp) rowsT.push([tx(d, '%s 대비', cmp.label || tx(d, '비교 기간')), show(fi, cmp.value)]);
    if (pace) rowsT.push([tx(d, '기간'), spanT()], [paceT(pn(pace.total)), show(fi, land)], ...(goalOn ? [[tx(d, '닿을 값과 목표의 차이'), shortOf(land)]] : []));
    zones.forEach((z) => rowsT.push([z.name, tx(d, '%1~%2', show(fi, z.from), show(fi, z.to))]));
    rowsT.forEach(([k, v]) => { const tr = el('tr'); tr.append(el('th', null, k), el('td', null, v)); table.append(tr); });
    sr.append(table);
    card.append(sr);

    // 기하: 반원은 왼쪽(u=0)에서 위를 지나 오른쪽(u=1)으로 갑니다. 목표 이름표까지 폭과 높이 안에 들어가는 가장 큰 반지름을 잡고,
    // 위에 붙여 둡니다(높이가 남으면 아래로 보냅니다). 호의 밑줄 아래에는 최소 · 최대와 가운데 줄을 둡니다.
    // 반지름과 가운데(G)는 목표 이름표의 자리에 따라 달라지므로, 데이터가 바뀌면 호의 틀도 앞 장면의 자리(G0)에서 새 자리로 옮겨 갑니다(ge: 0 → 1).
    let W = 0, H = 0, cx = 0, cy = 0, R = 0, r0 = 0, th = 0, ext = 0, G = null, G0 = null, rowW = 0, rowLow = false;
    const ge = { x: 1, v: 0 };
    const fam = getComputedStyle(card).fontFamily, fx = (v) => v.toFixed(1);
    const pt = (r, u) => [cx - r * Math.cos(Math.PI * u), cy - r * Math.sin(Math.PI * u)];
    const P = (r, u) => pt(r, u).map(fx).join(',');
    const ring = (ra, rb, u0, u1) => {
      if (u1 - u0 < 0.0004) return '';
      return `M${P(ra, u0)}A${ra},${ra} 0 0 1 ${P(ra, u1)}L${P(rb, u1)}A${rb},${rb} 0 0 0 ${P(rb, u0)}Z`;
    };
    // 이름표의 자리: 눈금 끝(r)에서 왼쪽 자리면 끝을 맞춰 왼쪽으로, 오른쪽 자리면 오른쪽으로, 꼭대기 근처면 위로 적습니다(이름 위 · 값 아래).
    const side = (u) => (u < 0.38 ? 'end' : u > 0.62 ? 'start' : 'middle');
    const lblBox = (u, r, w) => {
      const x = -r * Math.cos(Math.PI * u), y = -r * Math.sin(Math.PI * u), a = side(u);
      const x0 = a === 'end' ? x - w : a === 'start' ? x : x - w / 2;
      return a === 'middle' ? { x0, x1: x0 + w, y0: y - 32, y1: y } : { x0, x1: x0 + w, y0: y - 16, y1: y + 14 };
    };
    const putLbl = (n, v, u, r) => {
      const [x, y] = pt(r, u), a = side(u);
      [n, v].forEach((t) => { t.setAttribute('x', fx(x)); t.setAttribute('text-anchor', a); });
      n.setAttribute('y', fx(a === 'middle' ? y - 18 : y - 4)); v.setAttribute('y', fx(a === 'middle' ? y - 4 : y + 10));
    };
    // 시간표(밀리초): 처음의 뜸(Lead) · 눈금이 내려앉는 시간(Settle) · 호가 옮겨 가는 시간(Move) · 튀는 시간(Pop)은 움직임 값에서 읽습니다.
    // 오늘까지의 호를 보여 준 뒤 윤곽선이 뻗기 전까지 머무는 시간(HOLD)은 이 카드가 정합니다.
    const M = motion(card), MOVE = M.curve('move'), POP = M.curve('pop'), SETTLE = M.curve('settle');
    const T0 = M.ms('lead'), LEAD = SETTLE.dur * 0.5, DUR = MOVE.dur, POPMS = POP.dur, [MK, MC] = M.pair('move'), FADE = M.ms('fade') || 1;
    const HOLD = pace ? 480 : 0, s0 = pace ? value : lo;   // 페이스: 호는 값에 서서 나타나고, period가 없으면 min에서 차오릅니다
    const bstart = T0 + (pace ? Math.max(FADE, LEAD) : LEAD) + HOLD, FULL = bstart + DUR, TOTAL = FULL + POPMS + 160;
    const valAt = (ms) => s0 + (value - s0) * clamp(MOVE.at(ms));
    const projAt = (ms) => value + (land - value) * clamp(MOVE.at(ms));   // 페이스: 호는 그대로 서 있고, 닿을 자리까지의 윤곽선이 뻗습니다
    // 튀는 순간: 윤곽선(period가 없으면 호)이 목표 눈금을 지나는 순간. 처음부터 목표 안쪽인 값(줄어들수록 좋은 값)은 다 간 순간입니다. 오늘 이미 목표에 닿아 있으면 튀지 않습니다.
    let cross = -1;
    if (pace) { if (hitGoal && !met) { let h = 0; while (h < DUR && !metOf(projAt(h))) h += 8; cross = bstart + h; } }
    else if (met) { if (metOf(lo)) cross = FULL; else { let h = 0; while (h < DUR && !metOf(valAt(h))) h += 8; cross = bstart + h; } }
    let t = 0, moving = false, flash = POPMS, from = before(card), inView = false;
    const sf = { x: a0, v: 0 }, sg = { x: g0, v: 0 }, sl = { x: l0, v: 0 }, st = { fresh: false, ta: 1, u0: a0, g0, val0: value, goal0: goalOn ? goal : null, land0: land };
    function layout(w, h) {
      if (W && (w !== W || h !== H)) G0 = null;   // 크기가 달라지면 틀은 새 자리로 바로 갑니다
      W = w; H = h;
      svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      ext = Z ? 13 : 8;   // 눈금이 호 바깥으로 나오는 길이
      const gw = goalOn ? Math.max(textW(label, 400, fam, 12), textW(show(fi, goal), 400, fam, 12)) : 0;
      // 밑줄 아래 가운데 줄의 폭(다 멈춘 글자 기준): 폭을 넘으면 두 줄로 접고, 최소 · 최대와 겹치면 그 아래로 내립니다.
      const dv = cmp ? delta(fi, value, cmp.value, d.better) : null;
      rowW = pace ? textW(paceT(pn(pace.total)), 400, fam, 14) + 8 + textW(show(fi, land), 700, fam, 14) + (goalOn ? textW(shortOf(land), 500, fam, 14) + 24 : 0)
        : cmp ? textW(dv.text, 500, fam, 14) + (dv.dir ? 29 : 16) + 8 + textW(tx(d, '%s 대비', cmp.label || tx(d, '비교 기간')), 400, fam, 14) : 0;
      const row = rowW > 0, rowH = row ? (rowW > w - 4 ? 52 : 24) : 0;
      const lw = textW(loT.textContent, 400, fam, 12), hw = textW(hiT.textContent, 400, fam, 12);
      const lowOf = (r) => row && Math.min(w, rowW) / 2 + 8 > r - Math.max(14, Math.min(30, r * 0.17)) / 2 - Math.max(lw, hw) / 2;   // 줄이 최소 · 최대에 닿는가
      const botOf = (r) => (row ? (lowOf(r) ? 28 : 6) + rowH + 4 : 26);
      // 반지름: 큰 쪽에서 줄여 가며, 호 · 눈금 · 이름표가 폭과 높이 안에 들어가는 첫 값을 씁니다.
      let fit = null;
      for (let r = Math.max(60, Math.min(w / 2 - 6, h - 26 - ext - 4)); r >= 60; r -= 2) {
        const boxes = [{ x0: -r - 2, x1: r + 2, y0: -r - ext - 2, y1: 0 }];
        if (goalOn) boxes.push(lblBox(g0, r + ext + 5, gw));
        const x0 = Math.min(...boxes.map((b) => b.x0)), x1 = Math.max(...boxes.map((b) => b.x1)), top = -Math.min(...boxes.map((b) => b.y0));
        fit = { r, top, mx: (x0 + x1) / 2 };
        if (x1 - x0 <= w - 4 && top + botOf(r) <= h) break;
      }
      G = { cx: w / 2 - fit.mx, cy: Math.min(h - botOf(fit.r), fit.top + 2), R: fit.r };   // 이름표까지 한 덩어리로 가운데에 둡니다(이름표가 한쪽에 있으면 호가 조금 비켜 섭니다)
      rowLow = lowOf(G.R);
      if (row) cmpEl.style.maxWidth = `${fx(w)}px`;
      setGeo(G);
      // 큰 숫자(34px)가 구멍의 폭을 넘으면 18px로 줄입니다. 숫자의 윗변 높이에서 구멍의 폭을 잽니다.
      const [na, nu] = fi.parts(rnd(value, dp)), numW = textW(na, 400, fam, 34) + (nu ? textW(nu, 400, fam, 16) + 2 : 0);
      mid.classList.toggle('is-small', r0 < 70 || numW / 2 + 6 > Math.sqrt(Math.max(0, (r0 - 2) ** 2 - 60 ** 2)));
      place();
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 호의 틀: 가운데와 반지름을 정하고(setGeo), 그 틀에 딸린 것(바탕 호 · 구간 띠 · 최소 최대 · 가운데 글 · 밑줄 아래 줄)을 놓습니다(place).
    function setGeo(g) { cx = g.cx; cy = g.cy; R = g.R; th = Math.max(14, Math.min(30, R * 0.17)); r0 = R - th; }
    function place() {
      track.setAttribute('d', ring(R, r0, 0, 1));
      zones.forEach((z, k) => zoneEls[k].setAttribute('d', ring(R + 9, R + 5, z.f0, z.f1)));
      const mr = R - th / 2, ly = cy + 17, wide = 2 * (r0 - 6);
      loT.setAttribute('x', fx(cx - mr)); loT.setAttribute('y', fx(ly)); hiT.setAttribute('x', fx(cx + mr)); hiT.setAttribute('y', fx(ly));
      // 밑줄 아래 줄은 호의 가운데에 맞추되, 놓인 자리 밖으로 나가지 않게 합니다.
      if (rowW > 0) { const half = Math.min(W, rowW) / 2; cmpEl.style.left = `${fx(Math.max(half, Math.min(W - half, cx)))}px`; cmpEl.style.top = `${fx(cy + (rowLow ? 28 : 6))}px`; }
      mid.style.left = `${fx(cx - wide / 2)}px`; mid.style.width = `${fx(wide)}px`; mid.style.bottom = `${fx(H - cy + 2)}px`;
    }
    // 앞 장면에서 시작합니다: 호와 눈금은 앞 화면의 각도에서 새 자리로, 숫자는 호가 간 만큼의 비율로 앞 값에서 새 값으로 갑니다.
    function begin(prev) {
      if (!prev || !prev.inView || prev.empty || typeof prev.u !== 'number') return;
      sf.x = prev.u; sf.v = prev.uv || 0;
      st.u0 = prev.u; st.val0 = prev.val; st.goal0 = prev.goal;
      if (prev.g >= 0) { sg.x = prev.g; sg.v = prev.gv || 0; st.g0 = prev.g; st.ta = prev.ta; } else if (goalOn) { st.ta = 0; st.g0 = g0; }
      if (pace) { sl.x = prev.l >= 0 ? prev.l : prev.u; sl.v = prev.lv || 0; st.land0 = prev.l >= 0 ? prev.pv : prev.val; }
      st.fresh = hitGoal && (!prev.met || prev.fresh);
      // 카드 크기가 같으면 호의 틀도 앞 자리에서 옮겨 갑니다. 크기가 달라졌으면 새 틀에서 바로 시작합니다.
      if (prev.geo && prev.w === W && prev.h === H) { G0 = prev.geo; ge.x = 0; ge.v = 0; setGeo(G0); place(); }
      moving = true; flash = POPMS; t = 1e9;
    }
    function settle() { moving = false; ge.x = 1; ge.v = 0; G0 = null; setGeo(G); place(); sf.x = a0; sf.v = 0; sg.x = g0; sg.v = 0; sl.x = l0; sl.v = 0; st.ta = goalOn ? 1 : 0; flash = st.fresh ? 0 : POPMS; }
    function step(dt) {
      let busy = false;
      const go = (s, to) => { springTo(s, to, MK, MC, dt); if (Math.abs(s.x - to) > 0.0006 || Math.abs(s.v) > 0.01) busy = true; else { s.x = to; s.v = 0; } };
      go(sf, a0);
      if (goalOn) go(sg, g0);
      if (pace) go(sl, l0);
      if (G0) { go(ge, 1); const q = clamp(ge.x); setGeo({ cx: lerp(G0.cx, G.cx, q), cy: lerp(G0.cy, G.cy, q), R: lerp(G0.R, G.R, q) }); place(); }
      const ta = goalOn ? 1 : 0;
      if (st.ta !== ta) { st.ta = st.ta < ta ? Math.min(1, st.ta + dt / FADE) : Math.max(0, st.ta - dt / FADE); busy = true; }
      if (!busy) settle();
    }
    const tent = (p) => 1 - Math.abs(2 * clamp(p) - 1);
    const qOf = () => {
      const du = a0 - st.u0, dg = g0 - st.g0;
      return clamp(Math.abs(du) > 1e-4 ? (sf.x - st.u0) / du : goalOn && Math.abs(dg) > 1e-4 ? (sg.x - st.g0) / dg : 1);
    };
    // 지금 모습: 호의 비율(u) · 목표 눈금(g) · 윤곽선의 끝(l)과 내려앉음(drop) · 투명도(ta: 눈금, fa: 호) · 값(val) · 닿을 값(pv) · 날짜(day) · 목표값(goal)
    const nowOf = () => {
      if (moving) {
        const q = qOf();
        return { u: sf.x, g: sg.x, l: sl.x, pv: pace ? lerp(st.land0, land, q) : null, day: pace ? pace.total : 0, drop: 0, ta: st.ta, fa: 1, val: lerp(st.val0, value, q), goal: goalOn ? lerp(st.goal0 == null ? goal : st.goal0, goal, q) : st.goal0, shown: 1 };
      }
      const val = valAt(t - bstart), ta = clamp((t - T0) / FADE), pv = pace ? projAt(t - bstart) : null;
      // 날짜는 닿을 값과 같은 걸음으로 넘어갑니다(값이 날짜에 비례하므로 같은 비율입니다).
      const day = pace ? pace.done + (pace.total - pace.done) * clamp(MOVE.at(t - bstart)) : 0;
      return { u: frac(val), g: g0, l: pace ? frac(pv) : -1, pv, day, drop: 1 - clamp(SETTLE.at(t - T0)), ta, fa: pace ? ta : 1, val, goal, shown: pace ? ta : clamp((t - FULL + 120) / 240) };
    };
    const line = (ln, a, b, o) => { ln.setAttribute('x1', fx(a[0])); ln.setAttribute('y1', fx(a[1])); ln.setAttribute('x2', fx(b[0])); ln.setAttribute('y2', fx(b[1])); ln.setAttribute('opacity', fx(o)); };
    let now = null, numKey = null, subKey = null;
    function render() {
      if (!W) return;
      const n = nowOf(), mv = moving;
      now = n;
      fill.setAttribute('d', ring(R, r0, 0, Math.min(0.9999, n.u)));
      fill.setAttribute('opacity', fx(n.fa));
      const pop = mv ? 0 : st.fresh && flash < POPMS ? tent(POP.at(flash)) : hitGoal && !st.fresh && cross >= 0 && t >= cross ? tent(POP.at(t - cross)) : 0;
      // 페이스: 호 끝에서 지금 속도로 닿을 자리까지의 윤곽선(트랙 안쪽 1px)
      if (pace) { proj.setAttribute('d', n.l > n.u ? ring(R - 1, r0 + 1, n.u, Math.min(0.9999, n.l)) : ''); proj.setAttribute('opacity', fx(n.ta)); }
      const gu = n.g >= 0 ? n.g : g0;
      if ((goalOn || n.ta > 0) && gu >= 0) {
        const o = 10 * n.drop, k = 5 * pop;
        line(halo, pt(r0 - 5 + o - k, gu), pt(R + ext + o + k, gu), n.ta); line(tickEl, pt(r0 - 5 + o - k, gu), pt(R + ext + o + k, gu), n.ta);
        tickEl.style.strokeWidth = pop ? (2 + pop).toFixed(2) : '';
        const gv = n.goal == null ? goal : n.goal;
        glV.textContent = show(fi, rnd(gv, dp));
        putLbl(glN, glV, gu, R + ext + 5 + o);
        [glN, glV].forEach((x) => x.setAttribute('opacity', fx(n.ta)));
      } else [halo, tickEl, glN, glV].forEach((x) => x.setAttribute('opacity', 0));
      const val = rnd(n.val, dp), [a, u] = fi.parts(val), key = `${a}|${u}`;
      if (numKey !== key) { numKey = key; numT.nodeValue = a; unitEl.textContent = u; unitEl.style.display = u ? '' : 'none'; }
      numEl.style.transform = pop && !pace ? `scale(${(1 + 0.12 * pop).toFixed(3)})` : '';
      numEl.style.opacity = fx(n.fa);   // 페이스: 큰 숫자는 호와 함께 나타납니다
      // 가운데의 글과 밑줄 아래 줄: 호 · 윤곽선과 함께 바뀝니다. period가 없으면 다 찬 뒤에 나타납니다.
      const tone = toneOf(val), dv = cmp ? delta(fi, val, cmp.value, d.better) : null;
      if (pace) {
        // 페이스: 구멍에는 지난 날짜를, 밑줄 아래에는 넘어가는 날짜와 그때 닿을 값 · 목표와의 차이를 적습니다.
        const pv = rnd(n.pv, dp), dayT = n.day >= pace.total - 1e-6 ? pn(pace.total) : num(Math.round(n.day), 0), sk = `${dayT}|${pv}`;
        if (subKey !== sk) {
          subKey = sk;
          gapEl.textContent = spanT();
          vs.textContent = paceT(dayT);
          pvEl.textContent = show(fi, pv);
          if (goalOn) { bd.className = `vzb-badge vzb-${metOf(pv) ? 'good' : 'bad'} vzb-gs-chip`; bd.textContent = shortOf(pv); }
        }
      } else {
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
      }
      sub.style.opacity = fx(n.shown);
      cmpEl.style.opacity = fx(n.shown);
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다. 아직 그리기 전이면 받은 장면을 그대로 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const n = now || nowOf();
      return { inView, w: W, h: H, geo: { cx, cy, R }, u: n.u, uv: moving ? sf.v : 0, g: goalOn || st.ta > 0 ? n.g : -1, gv: moving ? sg.v : 0, l: pace ? n.l : -1, lv: moving ? sl.v : 0, pv: n.pv, ta: n.ta, val: n.val, goal: n.goal, met: metOf(pace ? n.pv : n.val), fresh: st.fresh && (moving || flash < POPMS) };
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
          // 큰 숫자는 되풀이하지 않습니다. 페이스는 닿을 값이 어떻게 나왔는지(오늘까지 → 기간 끝, 하루 평균)를, 그 밖에는 범위의 몇 %인지를 적습니다.
          if (pace) tb = tipBody({ value: goalOn ? shortOf(land) : show(fi, land), tone: goalOn ? (hitGoal ? 'good' : 'bad') : null, flow: [{ value: show(fi, value), name: atT(pace.done) }, { value: show(fi, land), name: atT(pace.total) }], note: rateT(show(fi, (value - lo) / pace.done)) }, name);
          else tb = tipBody({ value: goalOn ? gapOf(value) : tx(d, '범위의 %s', pct(value)), tone: toneOf(value), note: [goalOn ? tx(d, '범위 %1의 %2', rangeT, pct(value)) : tx(d, '범위 %s', rangeT), ...(z ? [{ text: tx(d, '%s 구간', z.name), tone: z.tone === 'near' ? null : z.tone }] : [])] }, name);
        } else {
          const z = zones[k - 1];
          u = (z.f0 + z.f1) / 2; name = z.name;
          const inside = value >= z.from - 1e-9 && value <= z.to + 1e-9;
          tb = tipBody({ value: tx(d, '%1~%2', show(fi, z.from), show(fi, z.to)), note: inside ? tx(d, '지금 값이 이 구간에 있음') : value < z.from ? tx(d, '%s 더 가면 이 구간', amt(z.from - value)) : tx(d, '%s 내려가면 이 구간', amt(value - z.to)) }, name);
        }
        const [px, py] = pt(R + 16, u);
        // 툴팁은 큰 숫자 · 그 아래 글 · 밑줄 아래 줄 · 목표 이름표를 덮지 않는 가까운 자리에 띄웁니다.
        const avoid = () => [numEl, gapEl, ...(cmp || pace ? [cmpEl] : []), glN, glV].map((x) => x.getBoundingClientRect()).filter((r) => r.width);
        return { x: b.left + px, y: b.top + py, side: px < cx ? 'left' : 'right', label: name, value: tb.node, text: tb.text, avoid };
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
