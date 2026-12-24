  // Period Stepper: 앞뒤 단추로 기간을 한 칸씩 넘기는 컨트롤입니다(‹ 2026년 11월 ›). 월간 · 주간 보고처럼 한 기간씩 넘겨 보는 화면의 기간 필터입니다.
  // 카드 머리 없이 조작부만 그립니다. 단추는 같은 폭(260px, 놓인 자리가 더 좁으면 그 폭)의 알약이라 기간 글자가 바뀌어도 늘고 줄지 않습니다.
  // unit(day · week · month · quarter · year, 비우면 month)이 한 칸의 크기입니다. 주는 일요일에서 토요일까지입니다(Date Picker의 달력과 같습니다).
  // value는 처음 기간 안의 아무 날짜(YYYY-MM-DD)이고, 비우면 max(비우면 오늘)가 든 기간입니다. min · max(YYYY-MM-DD, 또는 "today"면 오늘) 밖의 기간으로는 넘어가지 않습니다.
  // 값이 바뀌면 카드에서 vzb-change 이벤트(bubbles, detail: { name, value: ["시작", "끝"] })를 보내고, data-vzb-value에도 적습니다.
  // 값은 Date Picker와 같은 꼴(YYYY-MM-DD, 끝일 포함)이라 같은 차트에 그대로 이을 수 있고, min · max 밖의 날은 잘라 냅니다(이번 달이면 오늘까지).
  // 움직임: 넘기면 기간 글자가 시간의 방향으로 밀려납니다(다음은 오른쪽에서 들어오고, 이전은 왼쪽에서 들어옵니다).
  // 넘기는 동안에는 단추 아래에 앞뒤 기간을 늘어놓은 띠가 떠서, 가운데 알약 아래로 기간이 미끄러져 지나갑니다(Settle).
  // 몇 칸을 왔는지, 지금(max)과 데이터의 처음(min)이 어디인지가 보이게 하기 위해서입니다. 띠는 넘기기를 멈추고 잠시 뒤 사라집니다.
  // 띠의 기간을 누르면 그 기간으로 갑니다. 단추를 누르고 있으면 빠르게 넘어가고, 값은 손을 뗄 때 한 번만 보냅니다.
  // 가운데 글자를 누르면 입력칸이 되어 기간을 직접 칠 수 있습니다(2026-11 · 2026.11 · 11/2026 · Nov 2026 · 2026년 11월 · 2026-Q4 · 2026-11-20처럼 적어도 읽습니다).
  // 읽을 수 없거나 min · max 밖의 기간은 칸을 빨갛게 두고 적용하지 않습니다.
  // 키보드: 좌우 화살표로 한 칸, Page Up/Down으로 다섯 칸, Home · End로 처음 · 끝 기간으로 갑니다. 입력칸에서는 Enter로 적용하고 Esc로 버립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전과 손을 뗀 지 6초 뒤부터 앞으로 넘겼다 돌아오기를 되풀이해 보입니다.
  mount('period-stepper', (card, d) => {
    const DAY = 864e5, en = d.lang === 'en', loc = en ? 'en-US' : 'ko-KR';
    const UNITS = ['day', 'week', 'month', 'quarter', 'year'], unit = d.unit == null || d.unit === '' ? 'month' : String(d.unit);
    if (!UNITS.includes(unit)) throw new Error(tx(d, 'unit은 day · week · month · quarter · year 가운데 하나로 적으세요.'));
    // 날짜는 1970-01-01부터 센 날 수(정수)로 다룹니다. 시간대와 상관없이 같은 날짜가 되도록 UTC로 셉니다.
    const todayN = () => { const t = new Date(); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY; };
    const at = (y, m, dd) => Date.UTC(y, m, dd) / DAY;
    const ymd = (n) => { const t = new Date(n * DAY); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() }; };
    const iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
    const D = (n) => new Date(n * DAY);
    const okDate = (y, m, dd) => m >= 1 && m <= 12 && dd >= 1 && dd <= 31 && ymd(at(y, m - 1, dd)).d === dd;
    const parse = (s) => {
      if (/^\s*today\s*$/i.test(String(s))) return todayN();
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? '' : s).trim());
      return m && okDate(+m[1], +m[2], +m[3]) ? at(+m[1], +m[2] - 1, +m[3]) : null;
    };
    const has = (k) => d[k] != null && d[k] !== '';
    const min = has('min') ? parse(d.min) : -Infinity, max = has('max') ? parse(d.max) : Infinity;
    if (min == null || max == null || min > max) throw new Error(tx(d, 'min과 max를 확인하세요.'));

    // 기간 번호: 한 칸마다 1씩 커지는 정수입니다. 주는 1970-01-04(일요일)부터 센 주, 달은 연 × 12 + 달, 분기는 연 × 4 + 분기입니다.
    const SUN = 3;
    const pOf = (n) => {
      const t = ymd(n);
      return unit === 'day' ? n : unit === 'week' ? Math.floor((n - SUN) / 7) : unit === 'month' ? t.y * 12 + t.m : unit === 'quarter' ? t.y * 4 + Math.floor(t.m / 3) : t.y;
    };
    const span = (p) => {
      if (unit === 'day') return [p, p];
      if (unit === 'week') return [SUN + p * 7, SUN + p * 7 + 6];
      if (unit === 'month') { const y = Math.floor(p / 12), m = p - y * 12; return [at(y, m, 1), at(y, m + 1, 0)]; }
      if (unit === 'quarter') { const y = Math.floor(p / 4), q = p - y * 4; return [at(y, q * 3, 1), at(y, q * 3 + 3, 0)]; }
      return [at(p, 0, 1), at(p, 11, 31)];
    };
    const pMin = isFinite(min) ? pOf(min) : -Infinity, pMax = isFinite(max) ? pOf(max) : Infinity, pNow = pOf(isFinite(max) ? max : todayN());
    const fit = (p) => Math.max(pMin, Math.min(pMax, p));
    let cur;
    if (has('value')) {
      const v = parse(d.value);
      if (v == null) throw new Error(tx(d, 'value의 날짜를 YYYY-MM-DD로 적으세요.'));
      cur = fit(pOf(v));
    } else cur = fit(pNow);

    // 글자: 단추에는 기간 전체를, 띠의 칸에는 짧은 이름(일 · 달 · 분기 · 연)과 그 칸에서 바뀌는 윗단위(달 · 연)를 적습니다.
    const F = (o) => new Intl.DateTimeFormat(loc, { ...o, timeZone: 'UTC' });
    const fDay = F({ weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }), fWeek = F({ year: 'numeric', month: 'short', day: 'numeric' });
    const fMonth = F({ year: 'numeric', month: 'long' }), fMon = F({ month: 'short' }), fNum = F({ day: 'numeric' }), fYear = F({ year: 'numeric' });
    const qOf = (p) => [Math.floor(p / 4), p - Math.floor(p / 4) * 4 + 1];
    function label(p) {
      const [a, b] = span(p);
      if (unit === 'day') return fDay.format(D(a));
      if (unit === 'week') return fWeek.formatRange ? fWeek.formatRange(D(a), D(b)) : `${fWeek.format(D(a))} – ${fWeek.format(D(b))}`;
      if (unit === 'month') return fMonth.format(D(a));
      if (unit === 'quarter') { const [y, q] = qOf(p); return tx(d, '%1년 %2분기', y, q); }
      return tx(d, '%1년', p);
    }
    function cell(p) {
      const [a] = span(p), t = ymd(a);
      if (unit === 'day' || unit === 'week') {
        const prev = ymd(span(p - 1)[0]);
        return { short: fNum.format(D(a)).replace(/\D+$/, ''), group: prev.m !== t.m ? fMon.format(D(a)) + (t.m === 0 ? ` ${t.y}` : '') : '' };
      }
      if (unit === 'month') return { short: fMon.format(D(a)), group: t.m === 0 ? fYear.format(D(a)).replace(/\D+$/, '') : '' };
      if (unit === 'quarter') { const [y, q] = qOf(p); return { short: tx(d, '%s분기', q), group: q === 1 ? String(y) : '' }; }
      return { short: String(p), group: '' };
    }
    const UNIT_WORD = { day: tx(d, '날'), week: tx(d, '주'), month: tx(d, '달'), quarter: tx(d, '분기'), year: tx(d, '해') }[unit];

    // 조작부: [‹] [기간 글자 / 입력칸] [›] 알약과, 그 아래에 뜨는 기간 띠
    const root = el('div', 'vzb-ps'), box = el('div', 'vzb-ps-box'), pill = el('div', 'vzb-ps-pill'), say = el('p', 'vzb-sr');
    pill.setAttribute('role', 'group');
    pill.setAttribute('aria-label', d.label || tx(d, '기간'));   // 제목을 그리지 않으므로 화면 낭독기용 이름은 label에서 읽습니다
    pill.setAttribute('data-vzb-input', '');
    say.setAttribute('aria-live', 'polite');
    const chev = (dir) => {
      const s = svgEl('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true', class: 'vzb-ps-ic' });
      s.append(svgEl('path', { d: dir < 0 ? 'M12 4.5 6.5 10l5.5 5.5' : 'M8 4.5l5.5 5.5L8 15.5' }));
      return s;
    };
    const arrow = (dir) => {
      const b = el('button', 'vzb-ps-arrow');
      b.type = 'button';
      b.setAttribute('aria-label', dir < 0 ? tx(d, '이전 %s', UNIT_WORD) : tx(d, '다음 %s', UNIT_WORD));
      b.append(chev(dir));
      return b;
    };
    const prevB = arrow(-1), nextB = arrow(1);
    const mid = el('button', 'vzb-ps-mid'), stage = el('span', 'vzb-ps-stage');
    mid.type = 'button';
    stage.setAttribute('aria-hidden', 'true');
    mid.append(stage);
    const input = el('input', 'vzb-ps-in');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.hidden = true;
    input.setAttribute('aria-label', tx(d, '%s 입력', d.label || tx(d, '기간')));
    pill.append(prevB, mid, input, nextB);
    // 띠: 칸들이 가로로 늘어서고, 가운데 알약(고른 기간의 자리)은 제자리에 있습니다. 알약 안을 지나는 칸은 카드 바탕색 글자로 적은 겹이 보입니다(Segment Toggle과 같은 방식).
    const strip = el('div', 'vzb-ps-strip'), lane = el('div', 'vzb-ps-lane'), base = el('div', 'vzb-ps-row'), top = el('div', 'vzb-ps-row vzb-ps-top'), groups = el('div', 'vzb-ps-groups');
    strip.setAttribute('aria-hidden', 'true');
    lane.append(base, el('span', 'vzb-ps-win'), top);
    strip.append(groups, lane);
    box.append(pill, strip);
    root.append(box, say);
    card.append(root);

    // 기간 글자: 넘기면 새 글자가 시간의 방향에서 들어오고, 앞 글자는 반대쪽으로 밀려나며 흐려집니다.
    let shown = null;
    function setLabel(dir) {
      const t = el('span', 'vzb-ps-tx', label(cur));
      if (!shown || !dir) {
        stage.replaceChildren(t);
        shown = t;
        return;
      }
      [...stage.children].filter((x) => x !== shown).forEach((x) => x.remove());   // 빠르게 넘기면 밀려나던 글자는 바로 지웁니다
      const old = shown;
      t.classList.add(dir > 0 ? 'is-from-r' : 'is-from-l');
      stage.append(t);
      t.getBoundingClientRect();
      t.classList.remove('is-from-r', 'is-from-l');
      old.classList.add(dir > 0 ? 'is-to-l' : 'is-to-r');
      setTimeout(() => old.remove(), 700);
      shown = t;
    }
    function paint() {
      prevB.disabled = cur <= pMin;
      nextB.disabled = cur >= pMax;
      mid.setAttribute('aria-label', tx(d, '%1: %2. 눌러서 직접 입력', d.label || tx(d, '기간'), label(cur)));
    }
    const valueOf = () => { const [a, b] = span(cur); return [iso(Math.max(a, min)), iso(Math.min(b, max))]; };
    let sent = cur;
    function emit(quiet) {
      card.setAttribute('data-vzb-value', JSON.stringify(valueOf()));
      if (quiet || sent === cur) return;
      sent = cur;
      card.dispatchEvent(new CustomEvent('vzb-change', { bubbles: true, detail: { name: d.name || '', value: valueOf() } }));
    }

    // 띠의 움직임: pos(지금 가운데에 선 기간 번호, 소수)를 스프링으로 cur에 다가가게 하고, 프레임마다 보이는 칸만 그 자리에 놓습니다.
    // 띠는 손이 닿는 것(고르는 자리)이라 Settle로 자리를 잡고, 눌러서 빠르게 넘기는 동안은 Follow로 따라갑니다.
    const M = motion(card), [SK, SC] = M.pair('settle'), [FK, FC] = M.pair('follow');
    const CW = 48, sp = { x: cur, v: 0 }, nodes = new Map();
    let SW = 0, raf = 0, stamp0 = 0, fast = false, hideT = 0;
    function place() {
      if (!SW) return;
      const half = Math.ceil(SW / 2 / CW) + 1, c0 = Math.round(sp.x), live = new Set();
      for (let p = c0 - half; p <= c0 + half; p++) {
        live.add(p);
        let n = nodes.get(p);
        if (!n) {
          const c = cell(p), out = p < pMin || p > pMax, mk = (row) => {
            const s = el('span', 'vzb-ps-cell' + (out ? ' is-out' : '') + (p === pNow ? ' is-now' : ''), c.short);
            row.append(s);
            return s;
          };
          const g = c.group ? el('span', 'vzb-ps-g', c.group) : null;
          if (g) groups.append(g);
          n = { a: mk(base), b: mk(top), g, p };
          nodes.set(p, n);
          n.a.addEventListener('click', () => go(p, 0, true));
        }
        const x = SW / 2 + (p - sp.x) * CW - CW / 2;
        n.a.style.transform = n.b.style.transform = `translateX(${x.toFixed(2)}px)`;
        if (n.g) n.g.style.transform = `translateX(${x.toFixed(2)}px)`;
      }
      nodes.forEach((n, p) => { if (!live.has(p)) { n.a.remove(); n.b.remove(); if (n.g) n.g.remove(); nodes.delete(p); } });
    }
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected) return;
      const dt = stamp0 ? Math.min(64, stamp - stamp0) : 16;
      stamp0 = stamp;
      if (fast) springTo(sp, cur, FK, FC, dt); else springTo(sp, cur, SK, SC, dt);
      if (Math.abs(sp.x - cur) < 0.002 && Math.abs(sp.v) < 0.02) { sp.x = cur; sp.v = 0; stamp0 = 0; place(); return; }
      place();
      raf = requestAnimationFrame(tick);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    // 띠는 넘기는 동안만 뜹니다. 넘기기를 멈추고 1.4초 뒤(띠 위에 마우스가 있으면 벗어난 뒤) 사라집니다.
    let overStrip = false;
    function showStrip() {
      clearTimeout(hideT);
      if (!root.classList.contains('is-strip')) {
        const r = pill.getBoundingClientRect(), vh = window.innerHeight || document.documentElement.clientHeight;
        root.classList.toggle('is-up', vh - r.bottom < 80 && r.top > vh - r.bottom);   // 아래에 자리가 없으면 위로 띄웁니다
        root.classList.add('is-strip');
      }
      hideT = setTimeout(hideStrip, 1400);
    }
    function hideStrip() {
      clearTimeout(hideT);
      if (overStrip || held) { hideT = setTimeout(hideStrip, 600); return; }
      root.classList.remove('is-strip');
    }
    strip.addEventListener('pointerenter', () => { overStrip = true; });
    strip.addEventListener('pointerleave', () => { overStrip = false; hideT = setTimeout(hideStrip, 600); });

    // p로 갑니다. dir은 글자가 밀려나는 방향(0이면 cur과 견줘 정함), now면 값을 바로 보냅니다(누르고 있는 동안은 뗄 때 보냅니다).
    function go(p, dir, now) {
      p = fit(p);
      if (p === cur) { showStrip(); return false; }
      const way = dir || Math.sign(p - cur);
      cur = p;
      setLabel(fast ? 0 : way);   // 빠르게 넘기는 동안은 글자를 밀지 않고 바로 바꿉니다(띠가 움직임을 맡습니다)
      paint();
      showStrip();
      kick();
      if (now) { emit(); say.textContent = label(cur); }
      return true;
    }

    // 누르고 있으면 0.38초 뒤부터 빠르게 넘어갑니다(처음엔 0.12초, 여덟 칸 뒤부터 0.07초마다). 값은 뗄 때 한 번 보냅니다.
    let held = null, idle = 0;
    function hold(dir, e) {
      if (e.button) return;
      idle = performance.now() + 6000;
      const b = dir < 0 ? prevB : nextB;
      b.setPointerCapture(e.pointerId);
      held = { dir, n: 0, t: 0 };
      go(cur + dir, dir, false);
      const rep = () => {
        if (!held) return;
        held.n++;
        fast = true;
        if (!go(cur + dir, dir, false)) return;
        held.t = setTimeout(rep, held.n > 8 ? 70 : 120);
      };
      held.t = setTimeout(rep, 380);
    }
    function release() {
      if (!held) return;
      clearTimeout(held.t);
      held = null;
      fast = false;
      kick();
      emit();
      say.textContent = label(cur);
      showStrip();
    }
    [[prevB, -1], [nextB, 1]].forEach(([b, dir]) => {
      b.addEventListener('pointerdown', (e) => hold(dir, e));
      b.addEventListener('pointerup', release);
      b.addEventListener('pointercancel', release);
      b.addEventListener('lostpointercapture', release);
      b.addEventListener('click', (e) => { if (e.detail === 0) go(cur + dir, dir, true); });   // 키보드가 낸 click만 받습니다(마우스 · 터치는 pointerdown에서 넘겼습니다)
    });

    // 키보드: 단추 어디에서든 화살표 · Page Up/Down · Home · End로 넘깁니다. 누르고 있어 되풀이되는 동안은 키를 뗄 때 값을 보냅니다.
    pill.addEventListener('keydown', (e) => {
      if (e.target === input) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
      const p = step ? cur + step : e.key === 'Home' && isFinite(pMin) ? pMin : e.key === 'End' && isFinite(pMax) ? pMax : null;
      if (p == null) return;
      e.preventDefault();
      idle = performance.now() + 6000;
      if (e.repeat) fast = true;
      go(p, Math.sign(p - cur), !e.repeat);
    });
    pill.addEventListener('keyup', () => { if (fast && !held) { fast = false; kick(); emit(); say.textContent = label(cur); } });

    // 직접 입력: 가운데 글자를 누르면 입력칸이 됩니다. Enter로 적용하고, 읽을 수 없거나 고를 수 없는 기간이면 칸을 빨갛게 두고 적용하지 않습니다.
    const MONTHS = Array.from({ length: 12 }, (_, m) => [F({ month: 'long' }).format(D(at(2000, m, 1))).toLowerCase(), F({ month: 'short' }).format(D(at(2000, m, 1))).toLowerCase().replace(/\.$/, '')]);
    const EN_MONTHS = Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(D(at(2000, m, 1))).toLowerCase());
    const monthWord = (w) => {
      w = w.toLowerCase().replace(/\.$/, '');
      if (w.length < 3) return -1;
      for (let m = 0; m < 12; m++) if (MONTHS[m][0].startsWith(w) || MONTHS[m][1] === w || EN_MONTHS[m].startsWith(w)) return m;
      return -1;
    };
    function read(s) {
      s = String(s).trim().replace(/\s+/g, ' ');
      let m;
      const day = (y, mo, dd) => (okDate(y, mo, dd) ? at(y, mo - 1, dd) : null);
      if ((m = /^(\d{4})[-./ ]?(\d{1,2})[-./ ]?(\d{1,2})\.?$/.exec(s)) && (s.length !== 8 || /^\d{8}$/.test(s))) return day(+m[1], +m[2], +m[3]);
      if ((m = /^(\d{4}) ?년 ?(\d{1,2}) ?월 ?(\d{1,2}) ?일$/.exec(s))) return day(+m[1], +m[2], +m[3]);
      if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) return day(+m[3], +m[1], +m[2]);
      if ((m = /^(\d{4})[-./ ]?(\d{1,2})\.?$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return at(+m[1], +m[2] - 1, 1);
      if ((m = /^(\d{4}) ?년 ?(\d{1,2}) ?월$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return at(+m[1], +m[2] - 1, 1);
      if ((m = /^(\d{1,2})[/.-](\d{4})$/.exec(s)) && +m[1] >= 1 && +m[1] <= 12) return at(+m[2], +m[1] - 1, 1);
      if ((m = /^(\d{4})[- ]?Q([1-4])$/i.exec(s)) || (m = /^(\d{4}) ?년 ?([1-4]) ?분기$/.exec(s))) return at(+m[1], (+m[2] - 1) * 3, 1);
      if ((m = /^Q([1-4])[- ]?(\d{4})$/i.exec(s))) return at(+m[2], (+m[1] - 1) * 3, 1);
      if ((m = /^(\d{4}) ?년?$/.exec(s))) return at(+m[1], 0, 1);
      if ((m = /^([A-Za-z]+\.?),? (\d{4})$/.exec(s)) || (m = /^(\d{4}),? ([A-Za-z]+\.?)$/.exec(s))) {
        const w = /\d/.test(m[1]) ? m[2] : m[1], y = /\d/.test(m[1]) ? +m[1] : +m[2], mo = monthWord(w);
        return mo < 0 ? null : at(y, mo, 1);
      }
      if ((m = /^([A-Za-z]+\.?) (\d{1,2}),? (\d{4})$/.exec(s))) { const mo = monthWord(m[1]); return mo < 0 ? null : day(+m[3], mo + 1, +m[2]); }
      return null;
    }
    const hint = (p) => {
      const [a] = span(p), t = ymd(a);
      if (unit === 'month') return `${t.y}-${String(t.m + 1).padStart(2, '0')}`;
      if (unit === 'quarter') { const [y, q] = qOf(p); return `${y}-Q${q}`; }
      if (unit === 'year') return String(p);
      return iso(a);
    };
    let editing = false;
    function openInput() {
      editing = true;
      idle = performance.now() + 6000;
      input.value = hint(cur);
      input.placeholder = hint(pNow);
      input.classList.remove('is-bad');
      mid.hidden = true;
      input.hidden = false;
      root.classList.add('is-edit');
      input.focus();
      input.select();
    }
    function closeInput(apply) {
      if (!editing) return;
      if (apply) {
        const n = read(input.value), p = n == null ? null : pOf(n);
        if (p == null || p < pMin || p > pMax) {
          input.classList.add('is-bad');
          say.textContent = tx(d, '고를 수 없는 기간입니다');
          return;
        }
        editing = false;
        input.hidden = true;
        mid.hidden = false;
        root.classList.remove('is-edit');
        go(p, 0, true);
      } else {
        editing = false;
        input.hidden = true;
        mid.hidden = false;
        root.classList.remove('is-edit');
      }
      mid.focus({ preventScroll: true });
    }
    mid.addEventListener('click', openInput);
    input.addEventListener('input', () => input.classList.remove('is-bad'));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); closeInput(true); }
      else if (e.key === 'Escape') { e.preventDefault(); closeInput(false); }
    });
    input.addEventListener('blur', () => {
      if (!editing) return;
      const n = read(input.value), p = n == null ? null : pOf(n);
      if (p != null && p >= pMin && p <= pMax) { closeInput(true); return; }
      editing = false;   // 읽을 수 없는 글자를 두고 떠나면 버립니다
      input.hidden = true;
      mid.hidden = false;
      root.classList.remove('is-edit');
    });

    onSize(strip, (w) => { SW = w; place(); });
    setLabel(0);
    paint();
    emit(true);

    // 갤러리(data-vzb-loop): 화면에 보이는 동안, 손을 대기 전과 손을 뗀 지 6초 뒤부터 한 칸씩 세 칸 앞으로 갔다가 누르고 있기로 빠르게 돌아오기를 되풀이합니다.
    if (card.closest('[data-vzb-loop]')) {
      let seen = true, over = false;
      if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; }).observe(card);
      root.addEventListener('pointerenter', () => { over = true; });
      root.addEventListener('pointerleave', () => { over = false; });
      const home = cur, far = Math.max(pMin, home - 3);
      const nudge = (b) => { b.classList.add('is-press'); setTimeout(() => b.classList.remove('is-press'), 110); };
      const wait = () => !card.isConnected || !seen || over || editing || held || fast || performance.now() < idle;
      const play = () => {
        if (!card.isConnected) return;
        if (wait() || far === home) { setTimeout(play, 700); return; }
        if (cur > far && cur <= home) { nudge(prevB); go(cur - 1, -1, true); setTimeout(cur === far ? back : play, cur === far ? 1600 : 900); return; }
        cur = Math.min(home, Math.max(far, cur));
        setTimeout(play, 700);
      };
      const back = () => {   // 누르고 있기처럼 빠르게 돌아오고, 값은 다 돌아온 뒤 한 번 보냅니다
        if (wait()) { setTimeout(back, 700); return; }
        nextB.classList.add('is-press');
        const step = () => {
          fast = true;
          go(cur + 1, 1, false);
          if (cur < home) { setTimeout(step, 120); return; }
          fast = false;
          nextB.classList.remove('is-press');
          kick();
          emit();
          setTimeout(play, 1400 + (M.ms('rest') || 2600));
        };
        step();
      };
      setTimeout(play, 1200);
    }
  });
