  // Area Brush: 한 지표의 기간별 값을 면적 차트로 그리고, 그래프를 끌어 고른 구간의 합계를 그 구간 안에 적습니다.
  // 머리의 큰 숫자는 마지막 기간 값이고, 바로 뒤 배지는 앞 기간 대비 증감입니다(카드가 계산합니다). 배지의 색은 better(up · down · neutral)를 따릅니다.
  // 면은 값의 크기를 뜻하므로 세로 눈금은 0에서 시작합니다(음수가 있으면 0 밑까지). 가장 큰 값과 가장 작은 값에는 점과 값을 적습니다. 마지막 기간은 머리의 숫자가 말하므로 적지 않습니다.
  // 구간 고르기: 그래프를 누른 채 끌면 누른 기간에서 손이 있는 기간까지의 선 아래 면이 첫째 색으로 칠해지고, 선도 그 구간만 색으로 남고 나머지는 회색이 됩니다.
  // 구간의 두 끝은 Follow로 손을 따라가고, 구간 안의 합계(비율 지표는 평균)는 화면의 구간이 덮은 만큼을 세어 함께 늘어납니다. 다시 누르거나 Esc를 누르면 풉니다. 키보드는 Shift + 좌우 화살표입니다.
  // 그래프를 짚으면(마우스 · 터치 · 좌우 화살표) 그 기간에 표시와 세로선이 서고 머리의 숫자 · 배지가 그 기간의 값으로 바뀝니다. 벗어나면 마지막 기간으로 돌아옵니다.
  // 움직임: 화면에 보이면 선이 시간 순서로 한 번 그어지며 그 아래 면이 채워집니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 처음부터 재생하지 않고, 화면에 있던 선의 점마다 높이(px)가 새 자리로 옮겨 갑니다(Move: 넘치지 않음). 보는 사람이 고른 구간은 이어 가고, 합계는 화면의 선에서 읽어 함께 바뀝니다.
  // 기간(labels)이나 카드 크기가 달라지면 옮겨 가지 않고 바로 그립니다. 재생하던 중이면 그 자리에서 마저 재생합니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 끝에서 최근 다섯 기간을 한 번 끌어 보이고 되풀이합니다.
  mount('area-brush', (card, d, f) => {
    // 걸러서 남은 것이 없을 때(labels나 values가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if ((Array.isArray(d.labels) && !d.labels.length) || (Array.isArray(d.values) && !d.values.length)) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-ar-none', tx(d, '표시할 항목이 없습니다.')));
      return;
    }
    const labels = Array.isArray(d.labels) ? d.labels.map(String) : [], n = labels.length, last = n - 1;
    if (n < 2) throw new Error(tx(d, 'labels에 기간을 2개 이상 적으세요.'));
    if (!Array.isArray(d.values) || d.values.length !== n || d.values.some((v) => !fin(v))) throw new Error(tx(d, 'labels와 values를 확인하세요.'));
    const vals = d.values.map(Number);
    const whole = vals.every(Number.isInteger);   // 값이 모두 정수면 선을 따라 세는 숫자도 정수로 적습니다
    const vmin = Math.min(...vals), vmax = Math.max(...vals), R = vmax - vmin;
    // 세로 범위: 0에서 시작합니다(면은 크기를 뜻하므로). 음수가 있으면 0 밑으로 범위의 10%를 더 둡니다. 값이 모두 0 밑이면 위 끝이 0입니다.
    const lo = vmin < 0 ? vmin - R * 0.1 : 0, hi = vmax > 0 ? vmax : 0;
    const tickText = (v) => { const [a, u] = f.parts(v); return (d.format && d.format !== 'count' ? withUnit(a, u) : a).replace(/(\d)\.0(?=\D*$)/, '$1'); };
    // 최고 · 최저 표시: 값이 모두 같으면 두지 않고, 마지막 기간은 머리의 숫자가 말하므로 두지 않습니다.
    const markers = R > 0 ? [{ role: 'max', k: vals.indexOf(vmax) }, { role: 'min', k: vals.indexOf(vmin) }].filter((m) => m.k !== last).map((m) => ({ ...m, text: tickText(vals[m.k]), kept: true, fresh: false })) : [];
    const kMax = vals.indexOf(vmax), kMin = vals.indexOf(vmin);
    const vsName = (k) => (k === last && d.compare ? String(d.compare) : labels[k - 1]);   // 배지 뒤 글: 마지막 기간은 compare(비우면 앞 기간 이름)
    const atP = (arr, p) => { const K = Math.min(last, Math.floor(p + 1e-9)); return K < last && p > K ? arr[K] + (arr[K + 1] - arr[K]) * (p - K) : arr[K]; };

    // 머리: 제목 · 부제, 그 아래 마지막 기간의 값과 앞 기간 대비 배지. 숫자는 선이 그어지는 동안 선 끝의 값을 따라 셉니다.
    head(card, d, f, null);
    const btn = el('button', 'vzb-ar-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', tx(d, '처음부터 다시'));
    const ic = svgEl('svg', { class: 'vzb-ar-ic', viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    ic.append(svgEl('path', { d: 'M3.7 9a4.4 4.4 0 1 0 1.2-4.2' }), svgEl('path', { d: 'M4.6 2.6v2.6h2.6' }));
    btn.append(ic);
    card.querySelector('.vzb-hd').append(btn);   // 다시 보기 단추는 머리의 오른쪽 위
    const fig = el('div', 'vzb-fig'), numEl = el('div', 'vzb-num vzb-ar-num'), numT = document.createTextNode(''), unitEl = el('span', 'vzb-unit');
    const dl = el('span', 'vzb-delta'), bd = el('span', 'vzb-badge'), vs = el('span', 'vzb-vs');
    numEl.append(numT, unitEl);
    dl.append(bd, vs);
    fig.append(numEl, dl);
    card.append(fig);
    let figKey = null;
    function setFig(v, base, vsText) {
      const [a, u] = f.parts(whole ? Math.round(v) : v);
      const dv = base != null ? delta(f, v, base, d.better) : null;
      const key = `${a}|${u}|${dv ? `${dv.dir}|${dv.tone}|${dv.text}|${vsText}` : ''}`;
      if (key === figKey) return;
      figKey = key;
      numT.nodeValue = a;
      unitEl.textContent = u;
      unitEl.style.display = u ? '' : 'none';
      dl.style.display = dv ? '' : 'none';
      if (!dv) return;
      bd.className = `vzb-badge vzb-${dv.tone}`;
      bd.replaceChildren(...(dv.dir ? [arrow(dv.dir), el('span', 'vzb-sr', tx(f, dv.dir > 0 ? '증가' : '감소'))] : []), dv.text);
      vs.textContent = tx(d, '%s 대비', vsText);
    }

    const foot = el('div', 'vzb-foot vzb-fill vzb-ar');
    const plot = el('div', 'vzb-plot vzb-ar-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    const svg = svgEl('svg', { class: 'vzb-ar-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(plot);
    card.append(foot);
    {
      const dv = delta(f, vals[last], vals[last - 1], d.better), words = dv.dir > 0 ? tx(d, '증가') : dv.dir < 0 ? tx(d, '감소') : tx(d, '그대로');
      plot.setAttribute('aria-label', tx(d, '%1. %2 %3(%4 대비 %5). 좌우 화살표로 기간을 옮깁니다. 모든 값은 이어지는 표에 있습니다.', d.title || '', labels[last], show(f, vals[last]), vsName(last), dv.dir ? `${words} ${dv.text}` : words));
    }
    // 화면 낭독기용 표: 기간 · 값 · 앞 기간 대비 차이
    const sr = el('div', 'vzb-sr'), table = el('table'), hr = el('tr');
    hr.append(...[tx(d, '기간'), tx(d, '값'), tx(d, '차이')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr);
    labels.forEach((name, k) => {
      const tr = el('tr');
      tr.append(el('th', null, name), el('td', null, show(f, vals[k])), el('td', null, k ? signed(f, vals[k] - vals[k - 1]) : ''));
      table.append(tr);
    });
    sr.append(table);
    card.append(sr);

    // 그림: 가로 눈금선과 눈금 값 · 기간 이름 · 짚은 기간의 세로선 · 면 · 선 · 최고 · 최저 표시 · 짚은 기간의 점 · 선 끝 점
    const gridG = svgEl('g', {}), namesG = svgEl('g', {}), guide = svgEl('line', { class: 'vzb-ar-guide', opacity: 0 }), markG = svgEl('g', {});
    const area = svgEl('path', { class: 'vzb-ar-area' }), line = svgEl('path', { class: 'vzb-ar-line' });
    // 고른 구간: 끌어서 고른 기간들의 선 아래 면을 음영으로 칠하고, 그 안에 구간의 합계와 기간을 적습니다.
    const bandEl = svgEl('path', { class: 'vzb-ar-band' });
    const sumLab = svgText(0, 0, '', 'vzb-ar-sum', 'middle'), sumNum = document.createTextNode(''), sumUnit = svgEl('tspan', { class: 'vzb-ar-sumu' }), spanLab = svgText(0, 0, '', 'vzb-ar-span', 'middle');
    sumLab.append(sumNum, sumUnit);
    // 구간을 고르면 선도 그 구간만 데이터 색으로 남고, 나머지 선은 회색이 됩니다.
    const lineDim = svgEl('path', { class: 'vzb-ar-line vzb-ar-dim' }), lineSel = svgEl('path', { class: 'vzb-ar-line' });
    const dot = svgEl('circle', { class: 'vzb-ar-dot', r: 4, opacity: 0 }), hd = svgEl('circle', { class: 'vzb-ar-head', r: 5 });
    const names = labels.map((name) => { const tn = svgText(0, 0, name, 'vzb-ar-name', 'middle'); namesG.append(tn); return tn; });
    markers.forEach((m) => {
      m.ring = svgEl('circle', { class: 'vzb-ar-ring' });
      m.lab = svgText(0, 0, m.text, 'vzb-ar-mlab', 'middle');
      markG.append(m.ring, m.lab);
    });
    svg.append(gridG, namesG, guide, area, bandEl, lineDim, line, lineSel, markG, dot, hd, sumLab, spanLab);

    const fx = (v) => v.toFixed(1), clamp = (v) => Math.max(0, Math.min(1, v));
    // 시간표(밀리초): 처음의 뜸(Lead) 뒤에 한 기간을 STEP에 긋습니다. 한 기간의 빠르기는 이 카드의 이야기 속도입니다.
    // 최고 · 최저의 점은 값이 아니므로 Pop으로 튀고, 선의 점은 값이라 Move로만 옮깁니다(넘치지 않음).
    const M = motion(card), [MK, MC] = M.pair('move'), POP = M.curve('pop'), FADE = M.ms('fade') || 1;
    const T0 = M.ms('lead'), STEP = Math.max(70, Math.min(170, 1900 / last)), TAIL = 260, FLASH = 700, NAMEH = 22, TOPPAD = 22;
    const FULL = T0 + last * STEP, TOTAL = FULL + TAIL;
    const pAt = (tt) => Math.max(0, Math.min(last, (tt - T0) / STEP));
    const timeAt = (p) => T0 + p * STEP;
    const popAt = (age) => (age <= 0 ? 0 : age >= POP.dur ? 1 : POP.at(age));
    let W = 0, H = 0, GL = 0, PW = 1, y0 = 0, yb = 0, s = 1, t = 0, nowK = -2, hoverK = -1, py = [];
    const X = (p) => GL + (PW * p) / last, Y = (v) => y0 - (v - lo) * s, V = (y) => lo + (y0 - y) / s;
    // 옮겨 가기(데이터가 바뀌어 다시 그릴 때): 점마다 화면의 높이(sy, px)를 같은 스프링(Move)으로 새 자리에 보냅니다. 머리의 숫자는 그 화면의 높이에서 읽습니다.
    let from = before(card), moving = false, flashT = FLASH, gridA = 1, sy = [];
    // 구간(sel: 첫 기간 · 끝 기간의 순번). 구간의 두 끝(기간 단위, 기간의 반 칸 바깥)은 Follow로 손을 따라가고, 합계는 화면의 구간이 덮은 만큼을 셉니다.
    const [FK, FC] = M.pair('follow');
    const avg = d.format === 'pct';
    let sel = null, drag = null, demo = false, bandA = 0, selFam = '';
    const bL = { x: last, v: 0 }, bR = { x: last, v: 0 };
    const bandBusy = () => (sel ? bL.x !== sel.a - 0.5 || bR.x !== sel.b + 0.5 || bandA < 1 : bandA > 0);
    function pick(a, b, how) {
      const was = sel;
      sel = a == null ? null : { a: Math.min(a, b), b: Math.max(a, b) };
      if (sel && !was && bandA <= 0) { const c = how === 'grow' ? a : null; bL.x = c != null ? c - 0.5 : sel.a - 0.5; bR.x = c != null ? c + 0.5 : sel.b + 0.5; bL.v = bR.v = 0; }
      if (how !== 'quiet') {
        const tot = sel ? vals.slice(sel.a, sel.b + 1).reduce((x, y) => x + y, 0) : 0;
        say.textContent = !sel ? tx(d, '구간을 풀었습니다.') : avg ? tx(d, '%1 – %2 평균 %3', labels[sel.a], labels[sel.b], show(f, tot / (sel.b - sel.a + 1))) : tx(d, '%1 – %2 합계 %3', labels[sel.a], labels[sel.b], show(f, tot));
      }
      render();
      kick();
    }

    function layout(w, h) {
      W = w; H = h;
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const fam = getComputedStyle(card).fontFamily;
      selFam = fam;
      y0 = h - NAMEH;
      const ph = Math.max(40, y0 - TOPPAD), span = (hi - lo) || 1;
      s = ph / span;
      yb = Y(0);
      // 눈금: 1 · 2 · 2.5 · 5로 끊어 두세 줄. 그림이 낮으면 0의 선만 둡니다.
      const raw = span / (ph < 110 ? 1 : 3.4), mag = 10 ** Math.floor(Math.log10(raw));
      const st = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw * 0.999) || raw;
      const ticks = [];
      if (ph < 110) ticks.push(0);
      else for (let i = Math.ceil(lo / st); i * st <= hi + 1e-9; i++) if (Y(i * st) >= 6) ticks.push(+(i * st).toPrecision(12));
      const texts = ticks.map(tickText);
      // 기간 이름: 다 들어가면 모두, 모자라면 몇 칸마다 하나씩(마지막 기간은 늘 적습니다). 첫 · 끝 이름이 그림 밖으로 나가지 않게 양끝에 이름 반 폭을 비웁니다.
      const nameW = Math.max(...labels.map((x) => textW(x, 700, fam, 12))) + 8, half = Math.ceil(nameW / 2);
      GL = Math.max(texts.length ? Math.ceil(Math.max(...texts.map((x) => textW(x, 400, fam, 12)))) + 8 : 6, half);
      PW = Math.max(40, w - GL - Math.max(8, half));
      const every = Math.max(1, Math.ceil(nameW / (PW / last)));
      gridG.replaceChildren();
      ticks.forEach((v, i) => {
        const y = Math.round(Y(v)) + 0.5;
        gridG.append(svgEl('line', { class: 'vzb-ar-grid', x1: GL, x2: fx(GL + PW), y1: y, y2: y }));
        if (v !== 0 || ticks.length === 1) gridG.append(svgText(GL - 8, y + 4, texts[i], 'vzb-ar-tick', 'end'));   // 0은 면의 바닥이라 적지 않습니다(첫 기간 이름과 붙어 보이므로). 0의 선만 있을 때는 적습니다
      });
      names.forEach((tn, k) => {
        tn.setAttribute('x', fx(X(k)));
        tn.setAttribute('y', fx(y0 + 16));
        tn.setAttribute('opacity', (last - k) % every === 0 ? 1 : 0);
      });
      guide.setAttribute('y1', TOPPAD / 2);
      guide.setAttribute('y2', y0);
      py = vals.map((v) => Y(v));
      markers.forEach((m) => { m.w = Math.ceil(textW(m.text, 700, fam, 12)); });
      if (from) { begin(from); from = null; kick(); }
      render();
    }
    // 앞 장면에서 시작합니다. 점마다 있던 높이에서 새 높이로 가고, 같은 기간 · 같은 글자의 최고 · 최저 표시만 선을 따라갑니다.
    // 기간이나 카드 크기가 달라졌으면 옮겨 가지 않고, 앞 카드가 재생하던 중이었으면 그 자리에서 마저 재생합니다.
    function begin(prev) {
      if (!prev || !prev.inView || prev.W !== W || prev.H !== H || !Array.isArray(prev.ys) || prev.labels !== labels.join('\n')) return;
      if (prev.sel) { sel = prev.sel; bL.x = sel.a - 0.5; bR.x = sel.b + 0.5; bandA = 1; }   // 보는 사람이 고른 구간은 이어 갑니다
      if (prev.p != null) { t = timeAt(prev.p); playing = true; seen = true; return; }
      sy = py.map((y, k) => ({ x: prev.ys[k] != null ? prev.ys[k] : y, v: prev.vs[k] || 0 }));
      markers.forEach((m) => {
        const q = (prev.mk || []).find((x) => x.role === m.role);
        m.kept = !!(q && q.k === m.k && q.text === m.text);
        m.fresh = !m.kept;
      });
      if (Math.abs(prev.lo - lo) > (hi - lo) * 1e-6 || Math.abs(prev.hi - hi) > (hi - lo) * 1e-6) gridA = 0;   // 눈금이 달라졌으면 다 옮겨 간 뒤에 다시 긋습니다
      moving = true;
      flashT = FLASH;
      t = 1e9;
    }
    function settle() {
      moving = false;
      flashT = markers.some((m) => m.fresh) ? 0 : FLASH;
    }
    function step(dt) {
      let busy = false;
      sy.forEach((sp, k) => {
        springTo(sp, py[k], MK, MC, dt);
        if (Math.abs(sp.x - py[k]) > H * 0.0006 || Math.abs(sp.v) > H * 0.01) busy = true; else { sp.x = py[k]; sp.v = 0; }
      });
      if (!busy) settle();
    }
    // 선과 면: p(기간 순번, 소수는 기간 사이)까지 그은 점들. 면은 그 점들에서 0의 선까지 닫습니다.
    const trace = (ys, p) => {
      const K = Math.min(last, Math.floor(p + 1e-9)), pts = [];
      for (let k = 0; k <= K; k++) pts.push([X(k), ys[k]]);
      if (K < last && p > K) pts.push([X(p), atP(ys, p)]);
      const ln = `M${pts.map(([x, y]) => `${fx(x)},${fx(y)}`).join('L')}`;
      return pts.length > 1 ? [ln, `${ln}L${fx(pts[pts.length - 1][0])},${fx(yb)}L${fx(X(0))},${fx(yb)}Z`, pts[pts.length - 1]] : [`${ln}h0`, '', pts[0]];
    };
    const band = (ys, a, b) => {
      const pts = [[X(a), atP(ys, a)]];
      for (let k = Math.floor(a) + 1; k < b - 1e-9; k++) pts.push([X(k), ys[k]]);
      pts.push([X(b), atP(ys, b)]);
      return `M${pts.map(([x, y]) => `${fx(x)},${fx(y)}`).join('L')}L${fx(X(b))},${fx(yb)}L${fx(X(a))},${fx(yb)}Z`;
    };
    function renderBand(ys) {
      const show1 = bandA > 0 && (sel || bandA > 0);
      const A = show1 ? clamp(bandA) : 0;
      [bandEl, lineSel, sumLab, spanLab].forEach((n) => n.setAttribute('opacity', A.toFixed(2)));
      line.setAttribute('opacity', (1 - A).toFixed(2));
      lineDim.setAttribute('d', A > 0 ? line.getAttribute('d') : '');
      hd.classList.toggle('is-dim', A > 0.5 && bR.x < last - 0.01);
      if (!show1) return;
      const a = Math.max(0, Math.min(last, bL.x)), b = Math.max(a, Math.min(last, bR.x));
      const bd0 = b > a ? band(ys, a, b) : '';
      bandEl.setAttribute('d', bd0);
      lineSel.setAttribute('d', bd0 ? bd0.slice(0, bd0.lastIndexOf('L', bd0.lastIndexOf('L') - 1)) : '');
      // 합계: 화면의 구간이 덮은 만큼(기간마다 덮인 몫)을 셉니다. 구간이 넓어지는 동안 숫자가 함께 늘어납니다.
      let sum = 0;
      for (let k = 0; k <= last; k++) sum += V(ys[k]) * Math.max(0, Math.min(k + 0.5, bR.x) - Math.max(k - 0.5, bL.x));
      if (avg) sum /= Math.max(1e-9, bR.x - bL.x);   // 비율 지표는 더할 수 없으므로 구간의 평균을 적습니다
      const [sa, su] = f.parts(whole && !avg ? Math.round(sum) : sum);
      sumNum.nodeValue = sa;
      sumUnit.textContent = su ? (/^[A-Za-z]{2}/.test(su) ? ` ${su}` : su) : '';
      const ka = Math.max(0, Math.min(last, Math.round(bL.x + 0.5))), kb = Math.max(ka, Math.min(last, Math.round(bR.x - 0.5)));
      spanLab.textContent = (ka === kb ? labels[ka] : `${labels[ka]} – ${labels[kb]}`) + (avg && ka !== kb ? ` · ${tx(d, '평균')}` : '');
      // 글자의 자리: 구간 안, 선 아래 면의 가운데. 구간이 글자보다 좁거나 면이 낮으면 구간 위(선 위)에 적습니다.
      const tw = Math.max(textW(sa + (su ? ` ${su}` : ''), 700, selFam, 14), textW(spanLab.textContent, 400, selFam, 12)) + 12;
      let top = yb;
      for (let q = a; ; q = Math.min(b, Math.floor(q) + 1)) { top = Math.min(top, atP(ys, q)); if (q >= b) break; }
      let low = 0;
      for (let q = a; ; q = Math.min(b, Math.floor(q) + 1)) { low = Math.max(low, atP(ys, q)); if (q >= b) break; }
      const fits = X(b) - X(a) >= tw && yb - low >= 36;
      const cx = Math.max(GL + tw / 2, Math.min(GL + PW - tw / 2 + 6, (X(a) + X(b)) / 2));
      // 구간 밖에 적을 때는 글자 폭이 덮는 기간들의 선보다 위에 둡니다(오르는 선이 글자를 지나가지 않게).
      if (!fits) { const qa = Math.max(0, ((cx - tw / 2 - GL) / PW) * last), qb = Math.min(last, ((cx + tw / 2 - GL) / PW) * last); for (let q = qa; ; q = Math.min(qb, Math.floor(q) + 1)) { top = Math.min(top, atP(ys, q)); if (q >= qb) break; } }
      const tight = !fits && top - 28 < 12, inside = fits && !tight;   // 그림이 낮아 선 위에도 자리가 없으면 면의 바닥 쪽에 테두리를 둘러 적습니다
      const cy = fits ? (low + yb) / 2 : tight ? yb - 24 : top - 28;
      sumLab.setAttribute('x', fx(cx)); sumLab.setAttribute('y', fx(cy));
      spanLab.setAttribute('x', fx(cx)); spanLab.setAttribute('y', fx(cy + 16));
      sumLab.classList.toggle('is-out', !inside); spanLab.classList.toggle('is-out', !inside);
    }
    function render() {
      if (!W) return;
      const mv = moving, p = mv ? last : pAt(t), ys = mv ? sy.map((sp) => sp.x) : py;
      const [ln, ar, tip] = trace(ys, p);
      line.setAttribute('d', ln);
      area.setAttribute('d', ar);
      hd.setAttribute('cx', fx(tip[0]));
      hd.setAttribute('cy', fx(tip[1]));
      // 짚은 기간(이미 그어진 기간만)에 점을 세우고 머리의 숫자가 그 기간의 값이 됩니다. 벗어나면 선 끝으로 돌아갑니다.
      const hk = hoverK >= 0 && hoverK <= Math.floor(p + 1e-6) ? hoverK : -1;
      if (hk >= 0) { dot.setAttribute('cx', fx(X(hk))); dot.setAttribute('cy', fx(ys[hk])); dot.setAttribute('opacity', 1); } else dot.setAttribute('opacity', 0);
      // 최고 · 최저: 최고는 점 위에, 최저는 점 아래(면 안)에 적고, 아래에 자리가 없으면 위에 적습니다. 글자는 그림 밖으로 나가지 않게 당깁니다.
      markers.forEach((m) => {
        const y = mv ? (m.kept ? ys[m.k] : null) : py[m.k], age = mv ? (m.kept ? 1e9 : -1) : m.fresh ? flashT : t - timeAt(m.k), k = y == null ? 0 : popAt(age);
        if (y != null) {
          const above = m.role === 'max' || y + 24 > y0 + 1;
          m.ring.setAttribute('cx', fx(X(m.k)));
          m.ring.setAttribute('cy', fx(y));
          m.lab.setAttribute('x', fx(Math.max(GL + m.w / 2, Math.min(W - m.w / 2, X(m.k)))));
          m.lab.setAttribute('y', fx(above ? y - 11 : y + 20));
        }
        m.ring.setAttribute('r', fx(4 * k));
        m.ring.setAttribute('opacity', k > 0 ? 1 : 0);
        m.lab.setAttribute('opacity', k > 0 ? fx(clamp(age / FADE)) : 0);
      });
      gridG.setAttribute('opacity', fx(gridA));
      renderBand(ys);
      // 구간이 덮은 최고 · 최저의 값은 구간의 글자와 겹치므로 그동안 숨깁니다.
      if (sel && bandA > 0) markers.forEach((m) => { if (m.k >= sel.a - 1 && m.k <= sel.b + 1) m.lab.setAttribute('opacity', 0); });
      // 머리의 숫자와 배지: 선 끝(짚었으면 그 기간)의 값을 그대로 셉니다. 옮겨 가는 동안은 화면의 선 끝 높이에서 읽습니다.
      // 앞 기간의 값은 한 기간 앞의 선 위 값이라, 선이 그어지는 동안에도 배지가 선 끝과 같은 폭으로 따라옵니다.
      const cur = (q) => (mv ? V(atP(ys, q)) : atP(vals, q));
      const q = hk >= 0 ? hk : p, kk = Math.min(last, Math.floor(q + 1e-6));
      setFig(cur(q), q >= 1 ? cur(q - 1) : null, kk >= 1 ? vsName(kk) : '');
      if (kk !== nowK) { nowK = kk; names.forEach((tn, i) => tn.classList.toggle('is-now', i === kk)); }
    }
    // 지금 화면의 장면: 데이터가 바뀌어 카드를 갈아 끼울 때 새 카드에 넘깁니다.
    keep(card, () => {
      if (!W) return from;
      const mv = moving;
      return {
        inView, W, H, labels: labels.join('\n'), lo, hi, sel: demo ? null : sel, p: !mv && playing && t < FULL ? pAt(t) : null,
        ys: mv ? sy.map((sp) => sp.x) : py.slice(), vs: mv ? sy.map((sp) => sp.v) : [], mk: markers.map((m) => ({ role: m.role, k: m.k, text: m.text })),
      };
    });

    // 재생: 화면에 보일 때(inView)만 움직입니다. 재생 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 곧바로 마지막 장면까지 가고, 갤러리의 되풀이만 그동안 쉽니다. 카드가 페이지에서 빠지면 멈춥니다.
    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않습니다
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, seen = false, inView = false, rest = 0, stamp0 = 0, raf = 0;
    // 옮겨 가기와 그 뒤의 한 번 튐은 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const on = () => card.isConnected && inView && (bandBusy() || moving || flashT < FLASH || gridA < 1 || (playing && !(holds.size && rest > 0)));
    function tick(stamp) {
      raf = 0;
      if (!on()) { stamp0 = 0; return; }
      const dt = stamp0 ? Math.min(100, stamp - stamp0) : 16;
      stamp0 = stamp;
      if (sel) {
        [[bL, sel.a - 0.5], [bR, sel.b + 0.5]].forEach(([sp, to]) => { springTo(sp, to, FK, FC, dt); if (Math.abs(sp.x - to) < 0.003 && Math.abs(sp.v) < 0.03) { sp.x = to; sp.v = 0; } });   // 다 오면 제자리에 세워, 멈춘 합계가 값 그대로이게 합니다
        bandA = Math.min(1, bandA + dt / FADE);
      }
      else if (bandA > 0) bandA = Math.max(0, bandA - dt / FADE);
      if (moving) step(dt);
      else {
        if (flashT < FLASH) { flashT += dt; if (flashT >= FLASH) markers.forEach((m) => { m.fresh = false; }); }
        if (gridA < 1) gridA = Math.min(1, gridA + dt / (FADE * 2));
        if (playing && !(holds.size && rest > 0)) {
          if (rest > 0) { rest -= dt; if (demo && rest <= 500) { demo = false; pick(null, null, 'quiet'); } if (rest <= 0) t = 0; }
          else { t = Math.min(TOTAL, t + dt * (holds.size ? 8 : 1)); if (t >= TOTAL) { if (loop) { rest = M.ms('rest') + 1400; if (!sel && !holds.size) { demo = true; pick(Math.max(0, last - 4), Math.max(0, last - 4), 'quiet'); setTimeout(() => { if (demo && sel) pick(Math.max(0, last - 4), last, 'quiet'); }, 250); } } else playing = false; if (holds.size) requestAnimationFrame(() => again(plot)); } }
        }
      }
      render();
      if (on()) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && on()) raf = requestAnimationFrame(tick); }
    function play() {
      if (moving) settle();
      flashT = FLASH; gridA = 1;
      markers.forEach((m) => { m.fresh = false; });
      t = 0; rest = 0; stamp0 = 0; playing = true;
      render();
      kick();
    }
    btn.addEventListener('click', play);
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); render(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); render(); } });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 구간 고르기: 그래프를 누른 채 끌면 누른 기간에서 손이 있는 기간까지가 구간입니다. 끌지 않고 누르면 구간을 풉니다. Esc도 풉니다.
    // 키보드는 Shift + 좌우 화살표로 짚은 기간에서 구간을 넓히고 줄입니다.
    const say = el('span', 'vzb-sr');
    say.setAttribute('aria-live', 'polite');
    card.append(say);
    const kAt = (cx) => Math.max(0, Math.min(last, Math.round(((cx - plot.getBoundingClientRect().left - GL) / PW) * last)));
    plot.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      demo = false;
      drag = { k0: kAt(e.clientX), x0: e.clientX, moved: false, had: !!sel };
      try { plot.setPointerCapture(e.pointerId); } catch (err) { /* 잡지 못해도 끌기는 됩니다 */ }
    });
    plot.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x0) < 4) return;
      if (!drag.moved) { drag.moved = true; if (sel) { sel = null; bandA = 0; } hoverK = -1; guide.setAttribute('opacity', 0); pick(drag.k0, drag.k0, 'grow'); }
      const k = kAt(e.clientX);
      if (!sel || Math.min(drag.k0, k) !== sel.a || Math.max(drag.k0, k) !== sel.b) pick(drag.k0, k);
    });
    const drop = () => { if (!drag) return; const dd = drag; drag = null; if (!dd.moved && dd.had) pick(null); };
    plot.addEventListener('pointerup', drop);
    plot.addEventListener('pointercancel', drop);
    let keyK = -1;
    plot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sel) { pick(null); keyK = -1; return; }
      if (!e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') keyK = -1; return; }
      e.preventDefault();
      e.stopImmediatePropagation();
      demo = false;
      const at = api.at() >= 0 ? api.at() : last;
      if (keyK < 0 || !sel) { keyK = at; pick(at, at, 'grow'); }
      const other = sel.a === keyK ? sel.b : sel.a, nk = Math.max(0, Math.min(last, other + (e.key === 'ArrowRight' ? 1 : -1)));
      pick(keyK, nk);
    });
    // 툴팁: 기간을 짚으면 세로선과 점으로 그 기간을 알리고, 앞 기간에서 이 기간으로 온 값(화살표)과 증감, 최고 · 최저 여부를 적습니다.
    // 머리의 숫자가 이미 그 값을 말하므로 툴팁은 그 값이 어떻게 이루어졌는지를 적습니다. 증감의 색은 머리의 배지와 같은 뜻입니다.
    const api = interact(plot, n,
      (cx) => Math.max(0, Math.min(last, Math.round(((cx - plot.getBoundingClientRect().left - GL) / PW) * last))),
      (k) => {
        const r = plot.getBoundingClientRect(), v = vals[k], notes = [];
        hoverK = drag ? -1 : k;
        guide.setAttribute('x1', fx(X(k)));
        guide.setAttribute('x2', fx(X(k)));
        guide.setAttribute('opacity', drag ? 0 : 1);
        render();
        let spec;
        if (k > 0) {
          const dv = delta(f, v, vals[k - 1], d.better);
          spec = { flow: [{ value: show(f, vals[k - 1]), name: labels[k - 1] }, { value: show(f, v), name: labels[k] }] };
          notes.push({ text: `${signed(f, v - vals[k - 1])}${f.rel && vals[k - 1] ? ` (${dv.text})` : ''}`, tone: dv.tone === 'flat' ? null : dv.tone });
        } else {
          spec = { value: show(f, v) };
          notes.push(tx(d, '첫 기간'));
        }
        if (R > 0 && k === kMax) notes.push(tx(d, '%s개 기간 중 최고', n));
        else if (R > 0 && k === kMin) notes.push(tx(d, '%s개 기간 중 최저', n));
        spec.note = notes;
        const tb = tipBody(spec, labels[k]);
        return { tip: false, x: r.left + X(k), y: r.top + Y(v), label: labels[k], value: tb.node, text: tb.text };
      },
      () => { hoverK = -1; guide.setAttribute('opacity', 0); render(); });

    if (live) t = 1e9;   // 마지막 장면에서 시작합니다(앞 장면을 받았으면 layout이 거기서 옮겨 가기를 시작합니다)
    if (from) inView = !!from.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) layout(W, H); });
    // 화면에 처음 보일 때 움직입니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && (moving || flashT < FLASH)) { if (moving) settle(); flashT = FLASH; markers.forEach((m) => { m.fresh = false; }); gridA = 1; render(); }   // 화면 밖에서는 옮겨 가기를 끝낸 장면으로 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
