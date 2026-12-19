  // Butterfly Fold: 가운데 열에 항목 이름을 두고, 왼쪽 그룹과 오른쪽 그룹의 막대를 양쪽으로 뻗어 항목마다 두 그룹을 견주는 버터플라이 차트입니다
  // (예: 여성 · 남성 회원의 카테고리별 주문 수). 두 날개는 같은 눈금이고, 가운데에는 이름만 두어 두 날개를 가까이 붙입니다(이름 열이 나비의 몸통). 값은 제 막대 끝에 적습니다.
  // 색: 밝은 바탕은 왼쪽 분홍빨강 · 오른쪽 파랑, 어두운 바탕은 왼쪽 노랑 · 오른쪽 흰색입니다.
  // 접기: 버터플라이 차트는 두 막대가 반대쪽으로 뻗어 길이를 바로 견주기 어렵습니다. 머리 오른쪽 위의 보기 단추(펼침 · 접음)로 접으면,
  // 줄마다 짧은 쪽 막대가 이름 열의 가운데 선을 축으로 넘어가 긴 쪽 막대와 같은 바닥(경첩)에 겹칩니다. 긴 막대에서 짧은 막대 밖으로 남는 길이가 곧 차이이고,
  // 그 끝에 차이(+4,200)를 적습니다. 넘어간 막대는 긴 막대보다 가늘게(두께의 절반) 그려 앞에 둡니다. 같은 두께면 이어 붙인 쌓은 막대(합)로 읽히기 때문입니다.
  // 넘어가는 움직임이 이 카드의 뜻입니다: 그 막대가 어느 그룹의 것이었는지 끊기지 않고 이어져, 겹친 장면에서 무엇과 무엇을 견주는지 바로 읽힙니다.
  // 접으면 위쪽(왼쪽 그룹이 많은 항목)은 왼쪽 날개에, 아래쪽(오른쪽 그룹이 많은 항목)은 오른쪽 날개에 남아, 남는 길이가 어느 쪽으로 얼마나 뻗는지가 차이의 막대 차트가 됩니다.
  // 막대의 길이는 값이라 넘어가는 동안에도 늘거나 줄지 않고(원근으로 짧아 보이는 것뿐), 넘어간 자리를 지나치지 않습니다. 줄마다 조금씩 늦게 넘어가되 맨 위와 맨 아래의 차이는 0.25초 안입니다.
  // 처음 재생: 화면에 보이면 펼친 날개에서 뜸을 두고 한 번 접어 차이를 보인 뒤 다시 펼쳐 멈춥니다. 보기 단추의 알약도 함께 옮겨 가, 단추로 접을 수 있음을 알립니다.
  // 재생 중에 마우스를 올리거나 키보드로 포커스하면 멈추지 않고 곧바로(여덟 배 빠르기로) 펼친 장면까지 갑니다. 보는 사람이 단추를 누르면 재생을 그치고 그 보기로 갑니다.
  // 데이터가 바뀌어 다시 그릴 때(data-vzb-live)는 보는 사람이 고른 보기(펼침 · 접음)를 이어 가고, 막대가 있던 길이와 자리에서 새 길이와 자리로 옮겨 갑니다(같은 이름의 항목이 같은 줄).
  // 새 항목은 경첩에서 자라고 빠진 항목은 흐려지며 사라집니다. 앞 카드가 접고 펴던 중이었거나 그룹 · 카드 크기가 달라지면 옮겨 가지 않고 바로 그립니다.
  // 접은 보기에서 어느 쪽이 많은지가 바뀐 항목은 넘어가는 막대가 달라지므로 그 줄만 바로 그립니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 펼침에서 잠시 쉬고 접었다 펴기를 되풀이합니다. 마우스 · 포커스가 있는 동안은 쉽니다.
  mount('butterfly-fold', (card, d, f) => {
    // 걸러서 남은 항목이 없을 때(items가 빈 배열)는 오류가 아니라 빈 화면입니다.
    if (Array.isArray(d.items) && !d.items.length) {
      head(card, d, f, null);
      card.append(el('p', 'vzb-bf-none', tx(d, '표시할 항목이 없습니다.')));
      return;
    }
    const groups = Array.isArray(d.groups) ? d.groups.map(String) : [];
    if (groups.length !== 2) throw new Error(tx(d, 'groups에 왼쪽과 오른쪽 그룹의 이름 2개를 적으세요.'));
    const list = Array.isArray(d.items) ? d.items.filter((it) => it && it.name != null && it.name !== '') : [];
    if (list.length < 2 || list.length > 10) throw new Error(tx(d, 'items에 항목을 2~10개 적으세요.'));
    const okv = (v) => v == null || (fin(v) && v >= 0);
    if (list.some((it) => !okv(it.left) || !okv(it.right))) throw new Error(tx(d, 'items의 left와 right에 0 이상의 값을 적으세요.'));
    const items = list.map((it) => ({ name: String(it.name), v: [it.left, it.right].map((x) => (fin(x) ? +x : null)) }));
    const N = items.length;
    const vmax = Math.max(0, ...items.flatMap((it) => it.v.filter((x) => x != null))) || 1;
    const tot = [0, 1].map((s) => items.reduce((a, it) => a + (it.v[s] || 0), 0));
    // 항목마다 두 그룹의 차이: lead는 많은 쪽(0 왼쪽, 1 오른쪽), 같으면 -1, 한쪽 값이 없으면 null입니다.
    // q는 접을 때 넘어가는 막대(짧은 쪽)입니다. 같으면 왼쪽이 넘어가고, 한쪽 값이 없으면 넘어가지 않습니다(-1).
    items.forEach((it) => {
      const [a, b] = it.v;
      it.lead = a == null || b == null ? null : a > b ? 0 : b > a ? 1 : -1;
      it.gap = it.lead == null ? 0 : Math.abs(a - b);
      it.q = it.lead == null ? -1 : it.lead === 0 ? 1 : 0;
    });
    const bare = (v) => f.parts(v)[0];   // 막대 끝의 값은 숫자만, 단위는 위쪽 줄과 툴팁에 적습니다
    const pct1 = (r) => `${num(r * 100, 1)}%`;
    const fx = (v) => v.toFixed(1);
    const gapText = (it) => (it.lead == null ? '–' : it.lead < 0 ? tx(d, '같음') : `${groups[it.lead]} ${signed(f, it.gap)}`);
    const difText = (g) => (g > 0 ? (f.rel ? `+${bare(g)}` : signed(f, g)) : '0');   // 접은 보기에서 긴 막대 끝에 적는 차이

    const live = card.hasAttribute('data-vzb-live');   // 데이터가 바뀌어 다시 그린 카드: 처음부터 재생하지 않고 마지막 장면을 그립니다
    head(card, d, f, null);
    const hd = card.querySelector('.vzb-hd');
    // 보기 단추: 펼침 · 접음 가운데 하나를 고르는 라디오 묶음입니다(머리 오른쪽 위, 32px). 고른 보기에는 글자색 알약이 미끄러져 옮겨 갑니다.
    const per = el('div', 'vzb-bf-per');
    per.setAttribute('role', 'radiogroup');
    per.setAttribute('aria-label', tx(d, '보기'));
    const pill = el('span', 'vzb-bf-pill');
    pill.setAttribute('aria-hidden', 'true');
    per.append(pill);
    const opts = [tx(d, '펼침'), tx(d, '접음')].map((name, w) => {
      const b = el('button', 'vzb-bf-opt', name);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => choose(w));
      per.append(b);
      return b;
    });
    per.addEventListener('keydown', (e) => {
      const k = e.key, w = k === 'ArrowRight' || k === 'ArrowDown' || k === 'End' ? 1 : k === 'ArrowLeft' || k === 'ArrowUp' || k === 'Home' ? 0 : -1;
      if (w < 0) return;
      e.preventDefault();
      choose(w);
      opts[w].focus();
    });
    hd.append(per);
    // 위쪽 줄: 왼쪽 끝에 왼쪽 그룹, 오른쪽 끝에 오른쪽 그룹(견본 · 이름 · 합계). 범례를 대신합니다.
    const keys = el('div', 'vzb-bf-keys');
    // 합계의 글자: 만들 때와 옮겨 가는 동안 같은 모양으로 적습니다.
    function setTot(b, v) {
      const [a, u] = f.parts(v);
      if (b.key === a + '|' + u) return;
      b.key = a + '|' + u;
      b.replaceChildren(el('span', null, a));
      if (u) b.append(el('span', 'vzb-bf-u', u));
    }
    const gk = [0, 1].map((s) => {
      const k = el('span', `vzb-bf-key ${s ? 'is-right' : 'is-left'}`), b = el('b', 'vzb-bf-tot');
      k.tot = b;
      setTot(b, tot[s]);
      k.append(el('i', `vzb-key is-box vzb-bf-k${s}`), el('span', null, groups[s]), b);
      return k;
    });
    keys.append(gk[0], gk[1]);
    const foot = el('div', 'vzb-foot vzb-fill vzb-bf');
    const plot = el('div', 'vzb-plot vzb-bf-plot');
    plot.tabIndex = 0;
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', tx(d, '%1. %2 %3, %4 %5. 위아래 화살표로 항목을 옮깁니다. 모든 값은 이어지는 표에 있습니다.',
      d.title || '', groups[0], show(f, tot[0]), groups[1], show(f, tot[1])));
    const svg = svgEl('svg', { class: 'vzb-bf-svg', 'aria-hidden': 'true' });
    plot.append(svg);
    foot.append(keys, plot);
    card.append(foot);
    // 화면 낭독기용 표: 항목 · 두 그룹의 값 · 차이, 맨 아래에 합계
    const sr = el('div', 'vzb-sr'), table = el('table'), hr0 = el('tr');
    hr0.append(...[tx(d, '항목'), groups[0], groups[1], tx(d, '차이')].map((k) => el('th', null, k)));
    table.append(el('caption', null, d.title || ''), hr0);
    items.forEach((it) => {
      const tr = el('tr');
      tr.append(el('th', null, it.name), ...it.v.map((v) => el('td', null, v == null ? '–' : show(f, v))), el('td', null, gapText(it)));
      table.append(tr);
    });
    const trT = el('tr');
    trT.append(el('th', null, tx(d, '합계')), ...tot.map((v) => el('td', null, show(f, v))), el('td', null, ''));
    table.append(trT);
    sr.append(table);
    card.append(sr);

    // 그림(아래부터): 짚은 줄의 띠 · 막대(줄마다 긴 쪽 위에 넘어가는 짧은 쪽) · 이름과 값과 차이
    const band = svgEl('rect', { class: 'vzb-bf-band' });
    let RBAR = 4;   // 막대 바깥 끝과 띠의 모서리(--vzb-radius-mark)
    const gBar = svgEl('g', {}), gTxt = svgEl('g', {});
    const draw = (it) => {
      it.bar = [0, 1].map((s) => svgEl('path', { class: `vzb-bf-bar ${s ? 'is-r' : 'is-l'}` }));
      it.nm = svgText(0, 0, it.name, 'vzb-bf-nm', 'middle');
      it.lab = [0, 1].map((s) => svgText(0, 0, it.v[s] == null ? '–' : bare(it.v[s]), 'vzb-bf-val', s ? 'start' : 'end'));   // 값은 제 막대의 바깥 끝에 붙입니다
      it.dif = svgText(0, 0, difText(it.gap), 'vzb-bf-val vzb-bf-dif', 'start');
      it.dif.style.opacity = '0';
      gBar.append(...(it.q === 0 ? [it.bar[1], it.bar[0]] : it.bar));   // 넘어가는 막대가 긴 막대 앞입니다
      gTxt.append(it.nm, ...it.lab, it.dif);
    };
    items.forEach(draw);
    svg.append(band, gBar, gTxt);

    // 가운데 열과 값의 폭(짚으면 굵어지므로 굵은 글자로 잽니다). 글꼴이 늦게 실리면 실린 뒤 다시 잽니다(아래 fonts.ready).
    // 줄의 글자는 14px이고, 줄 간격(pitch)이 ROW14보다 좁으면 12px로 줄입니다. 그래도 ROW12보다 좁아질 만큼 줄이 많으면 그래프의 높이를 늘립니다(카드가 길어집니다).
    // 좁은 폭에서 머리가 여러 줄로 접혀 그래프 높이가 모자라도 줄 글자가 위아래로 겹치지 않게 하기 위해서입니다.
    const ROW14 = 17, ROW12 = 15;
    plot.style.minHeight = `${N * ROW12}px`;
    const fam = getComputedStyle(card).fontFamily;
    let nameW = 0, valW = 0, FS = 14, BL = 5;   // 줄 글자 크기와, 줄 가운데에서 글자 기준선까지
    const measure = () => {
      nameW = Math.max(...items.map((it) => textW(it.name, 700, fam, FS)));
      items.forEach((it) => { it.lw = it.lab.map((l) => textW(l.textContent, 700, fam, FS)); });
      valW = Math.max(...items.flatMap((it) => it.lw), ...items.map((it) => textW(it.dif.textContent, 700, fam, FS)));
    };
    measure();
    // 가운데 열은 가장 긴 이름에 양옆 10px이고, 그 가장자리가 경첩입니다. 날개는 경첩에서 값 자리(6px + 가장 긴 값)를 남기고 카드 끝까지 뻗습니다.
    // 막대 두께는 줄 간격의 72%(최대 32px)입니다.
    let W = 0, H = 0, cx = 0, hl = 0, hr = 0, span = 1, pitch = 1, hh0 = 1, PD = 1, body = 1;
    const PK = 6;   // 원근: 보는 눈이 날개 끝까지 거리의 6배 떨어져 있습니다(넘어가는 막대의 끝이 조금 크게 돌아 보입니다)
    const sc = (v) => (v > 0 ? (v / vmax) * span : 0);
    const rowY = (r) => pitch * (r + 0.5);
    // 옮겨 가기: 앞 카드가 맡긴 장면(scene)에서 시작해, 줄의 높이 · 막대의 길이(px) · 값 · 합계 · 가운데 열의 폭 · 막대 두께를 스프링(Move: 넘치지 않음)으로 옮깁니다.
    // it.sy가 줄의 높이, it.sl[s]가 막대의 길이, it.sn[s]가 막대 끝에 적는 값이고, lost가 빠져서 흐려지는 항목입니다.
    const [MK, MC] = motion(card).pair('move');
    let scene = before(card), moving = false, lost = [], m0 = 0, sB = null, sH = null, sT = null, T_BODY = 0, T_HH = 0;
    function layout(w, h) {
      W = w; H = h;
      RBAR = len(card, 'radius-mark', 4);
      band.setAttribute('rx', RBAR);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      // 제목은 보기 단추 왼쪽까지이고, 부제는 단추 아래로 카드 폭을 다 씁니다. 좁은 폭에서 부제까지 단추 폭만큼 비우면 머리가 길어져 그래프 자리가 줄기 때문입니다.
      // 제목이 없으면 부제가 단추 옆에 오므로 머리 전체를 비웁니다.
      const ttl = hd.querySelector('.vzb-title');
      (ttl && ttl.textContent ? ttl : hd).style.paddingRight = `${per.offsetWidth + 12}px`;
      placePill();
      const fs = h / N >= ROW14 ? 14 : 12;
      if (fs !== FS) { FS = fs; BL = fs === 14 ? 5 : 4; svg.classList.toggle('is-sm', fs === 12); measure(); }
      cx = w / 2;
      body = nameW / 2 + 10;
      hl = cx - body;
      hr = cx + body;
      span = Math.max(12, w / 2 - body - 6 - valW - 2);
      pitch = h / N;
      hh0 = Math.max(3, Math.min(16, pitch * 0.36));
      PD = (body + span) * PK;
      T_BODY = body; T_HH = hh0;
      if (moving) settle();   // 옮겨 가는 중에 크기가 바뀌면 새 크기의 마지막 장면으로 둡니다
      items.forEach((it, r) => { it.nm.setAttribute('x', fx(cx)); it.nm.setAttribute('y', fx(rowY(r) + BL)); });
      band.setAttribute('x', 0);
      band.setAttribute('width', fx(w));
      band.setAttribute('height', fx(Math.max(0, pitch - 2)));
      if (scene) { const prev = scene; scene = null; begin(prev); }
      render();
    }

    // 접은 정도: 줄마다 u(0 펼침 → 1 접음, 시간에 따라 고르게 가는 값)를 두고, 그림은 멈춤과 출발이 느린 곡선(ease)을 따릅니다. 넘어간 자리를 지나치지 않습니다.
    // 넘어가는 시간(FOLD)과 접은 채 머무는 시간은 이 카드의 이야기 속도이고, 처음의 뜸 · 되풀이 전의 쉼 · 투명도의 시간은 움직임 값(Lead · Rest · Fade)을 따릅니다.
    const M = motion(card), LEAD = M.ms('lead'), REST = M.ms('rest'), FADE = M.ms('fade');
    const FOLD = 680, OPEN_HOLD = 700, FOLD_HOLD = 2600;
    const ROW = Math.min(45, 250 / Math.max(1, N - 1), M.ms('seq') / N);   // 줄마다 늦추는 간격: 맨 위와 맨 아래의 차이는 0.25초 안입니다
    const ease = (u) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, u)))) / 2;
    const band01 = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
    let want = scene && scene.fold === 1 ? 1 : 0;   // 고른 보기: 앞 카드에서 보는 사람이 고른 보기를 이어 갑니다
    items.forEach((it) => { it.u = want; it.wait = 0; });
    const still = () => items.every((it) => it.u === want);
    function setWant(w, wave) {
      want = w;
      setPill(w);
      items.forEach((it, r) => { it.wait = wave && it.u === 1 - w ? ROW * r : 0; });
    }
    // 줄마다 u를 dt만큼 고른 보기 쪽으로 옮깁니다(차례를 기다리는 줄은 기다린 뒤).
    function foldStep(dt) {
      items.forEach((it) => {
        if (it.u === want) return;
        if (it.wait > 0) { it.wait = Math.max(0, it.wait - dt); return; }
        it.u = want ? Math.min(1, it.u + dt / FOLD) : Math.max(0, it.u - dt / FOLD);
      });
    }

    // 막대 한 개: xa가 경첩 쪽(각진 끝), xb가 바깥 끝(--vzb-radius-mark로 둥근 끝)입니다. 어느 방향으로든 그립니다.
    function barPath(xa, xb, yc, hh) {
      const w = Math.abs(xb - xa);
      if (w < 0.5) return '';
      const r = Math.min(RBAR, w / 2, hh), s = xb > xa ? 1 : -1, xe = xb - s * r;
      return `M${fx(xa)},${fx(yc - hh)}L${fx(xe)},${fx(yc - hh)}Q${fx(xb)},${fx(yc - hh)} ${fx(xb)},${fx(yc - hh + r)}`
        + `L${fx(xb)},${fx(yc + hh - r)}Q${fx(xb)},${fx(yc + hh)} ${fx(xe)},${fx(yc + hh)}L${fx(xa)},${fx(yc + hh)}Z`;
    }
    // 넘어가는 막대의 한 점: 가운데 선(cx)에서 dd만큼 떨어진 점이 θ만큼 돌았을 때의 가로 자리. 앞으로 들린 만큼(dd · sinθ) 원근으로 조금 멀리 보입니다.
    const turn = (dir, dd, th) => cx + dir * dd * Math.cos(th) * (PD / (PD - dd * Math.sin(th)));
    function render() {
      if (!W) return;
      const fk = moving ? fadeK() : 1;
      const bh = moving && sB ? sB.x : T_BODY;
      items.concat(lost).forEach((it, r) => {
        const yc = it.sy ? it.sy.x : rowY(r), fading = moving && (it.lost || it.o0 < 1), op = fading ? oOf(it, fk) : 1;
        const k = it.q < 0 ? 0 : ease(it.u), Ls = [0, 1].map((s) => (it.sl ? it.sl[s].x : sc(it.v[s] || 0)));
        if (it.sy) it.nm.setAttribute('y', fx(yc + BL));
        if (fading) it.nm.style.opacity = op.toFixed(3);
        [0, 1].forEach((s) => {
          const dir = s ? 1 : -1, hx = s ? hr : hl, L = Ls[s], none = it.v[s] == null && !(it.sl && L > 0.5);
          let d0 = '';
          if (!none) {
            if (s === it.q && k > 0) {
              // 넘어가는 막대: 가운데 선을 축으로 돌아 반대쪽 경첩에 닿습니다. 두께는 접힐수록 절반까지 가늘어집니다.
              const th = Math.PI * k;
              d0 = barPath(turn(dir, bh, th), turn(dir, bh + L, th), yc, hh0 * (1 - 0.5 * k));
            } else d0 = barPath(hx, hx + dir * L, yc, hh0);
          }
          it.bar[s].setAttribute('d', d0);
          if (s === it.q) it.bar[s].classList.toggle('is-over', k > 0);
          if (fading) it.bar[s].style.opacity = op.toFixed(3);
          if (it.sn && it.sn[s]) { const tv = bare(whole(it.sn[s].x, it.v[s])); if (it.lab[s].textContent !== tv) it.lab[s].textContent = tv; }
          // 값: 제 막대 끝에서 6px 밖. 접을 때 넘어가는 막대의 값은 먼저 흐려지고, 긴 막대의 값은 차이로 바뀝니다(흐려졌다가 차이가 나타남).
          const lab = it.lab[s], q = it.q;
          lab.setAttribute('x', fx(hx + dir * (L + 6)));
          lab.setAttribute('y', fx(yc + BL));
          const ko = q < 0 ? 1 : s === q ? 1 - band01(k, 0, 0.25) : 1 - band01(k, 0.45, 0.7);
          lab.style.opacity = (op * ko).toFixed(3);
        });
        // 차이: 긴 막대(접은 뒤 두 막대가 겹친 쪽)의 끝 밖에 적습니다. 옮겨 가는 동안은 화면의 두 값에서 셉니다.
        if (it.q >= 0) {
          const s = 1 - it.q, dir = s ? 1 : -1, hx = s ? hr : hl;
          it.dif.setAttribute('text-anchor', s ? 'start' : 'end');
          it.dif.setAttribute('x', fx(hx + dir * (Math.max(Ls[0], Ls[1]) + 6)));
          it.dif.setAttribute('y', fx(yc + BL));
          if (it.sn && it.sn[0] && it.sn[1]) { const tv = difText(whole(Math.abs(it.sn[0].x - it.sn[1].x), it.gap)); if (it.dif.textContent !== tv) it.dif.textContent = tv; }
          it.dif.style.opacity = (op * band01(k, 0.7, 0.95)).toFixed(3);
        }
      });
      band.style.display = hot < 0 ? 'none' : '';
      if (hot >= 0) band.setAttribute('y', fx(rowY(hot) - pitch / 2 + 1));
    }

    // 앞 장면에서 시작합니다. 같은 이름의 항목이 같은 줄입니다. 앞 카드가 접고 펴던 중이었거나, 그룹이나 카드 크기가 다르면 옮겨 가지 않습니다.
    const fadeK = () => Math.max(0, Math.min(1, (performance.now() - m0) / FADE));
    const oOf = (it, k) => (it.lost ? it.o0 * (1 - k) : it.o0 + (1 - it.o0) * k);
    const near = (a, b, e) => Math.abs(a - b) <= e;
    const whole = (x, to) => (Number.isInteger(to) ? Math.round(x) : x);   // 정수로 가는 값은 가는 동안에도 정수로 적습니다
    function begin(prev) {
      if (!prev || !prev.inView || !prev.flat || prev.W !== W || prev.H !== H || !Array.isArray(prev.items)) return;
      if (!Array.isArray(prev.groups) || prev.groups[0] !== groups[0] || prev.groups[1] !== groups[1]) return;
      const now = performance.now(), old = new Map(prev.items.map((q) => [q.name, q]));
      let any = false;
      items.forEach((it, r) => {
        const q = old.get(it.name);
        old.delete(it.name);
        // 접은 보기에서 넘어가는 막대가 달라진 항목은 그 줄만 바로 그립니다.
        if (q && want === 1 && q.q !== it.q) { it.o0 = 1; return; }
        it.o0 = q ? q.o : 0;
        if (q) {
          it.sy = { x: q.y, v: q.yv || 0 };
          it.sl = [0, 1].map((s) => ({ x: q.len[s], v: q.lv[s] || 0 }));
          it.sn = [0, 1].map((s) => (it.v[s] != null && q.val[s] != null ? { x: q.val[s], v: q.vv[s] || 0 } : null));
        } else {   // 새 항목: 제 줄에서 경첩부터 자라며 나타납니다
          it.sy = { x: rowY(r), v: 0 };
          it.sl = [0, 1].map(() => ({ x: 0, v: 0 }));
          it.sn = [0, 1].map((s) => (it.v[s] != null ? { x: 0, v: 0 } : null));
        }
        if (it.o0 < 1 || !near(it.sy.x, rowY(r), 0.1) || Math.abs(it.sy.v) > 1) any = true;
        [0, 1].forEach((s) => {
          if (!near(it.sl[s].x, sc(it.v[s] || 0), 0.1) || Math.abs(it.sl[s].v) > 1) any = true;
          if (it.sn[s] && !near(it.sn[s].x, it.v[s], vmax * 1e-6)) any = true;
        });
      });
      // 빠진 항목: 있던 자리와 길이 · 보기 그대로 그려 두고 흐려지게 합니다.
      old.forEach((q) => {
        if (!(q.o > 0.01)) return;
        const g = { name: q.name, lost: true, o0: q.o, v: [null, null], q: q.q, u: want, sy: { x: q.y, v: 0 }, sl: q.len.map((x) => ({ x, v: 0 })), sn: null };
        draw(g);
        g.lab.forEach((l, s) => { l.textContent = q.txt[s]; });
        g.dif.textContent = q.txt[2];
        g.nm.setAttribute('x', fx(cx));
        lost.push(g);
        any = true;
      });
      if (!near(prev.body, T_BODY, 0.05) || !near(prev.hh, T_HH, 0.05) || tot.some((v, s) => !near(prev.tot[s], v, 1e-9))) any = true;
      if (!any) { items.forEach((it) => { it.sy = it.sl = it.sn = null; it.o0 = 1; }); return; }
      sB = { x: prev.body, v: prev.bv || 0 };
      sH = { x: prev.hh, v: prev.hv || 0 };
      sT = [0, 1].map((s) => ({ x: prev.tot[s], v: (prev.tv && prev.tv[s]) || 0 }));
      moving = true;
      m0 = now;
      stepMove(Math.min(100, Math.max(0, now - (prev.at || now))));   // 끄는 동안처럼 그릴 틈 없이 갈아 끼워져도, 그 사이 흐른 시간만큼 나아갑니다
      kick();
    }
    // 스프링을 dt만큼 옮기고, 모두 제자리에 닿고 다 나타나거나 사라졌으면 끝냅니다.
    function stepMove(dt) {
      let more = false;
      const go = (sp, to, unit) => {
        springTo(sp, to, MK, MC, dt);
        if (Math.abs(sp.x - to) > unit * 0.0006 || Math.abs(sp.v) > unit * 0.01) more = true; else { sp.x = to; sp.v = 0; }
      };
      const px = Math.max(1, span), tmax = Math.max(1, tot[0], tot[1], sT[0].x, sT[1].x);
      items.forEach((it, r) => {
        if (!it.sy) return;
        go(it.sy, rowY(r), px);
        [0, 1].forEach((s) => { go(it.sl[s], sc(it.v[s] || 0), px); if (it.sn[s]) go(it.sn[s], it.v[s], vmax); });
      });
      go(sB, T_BODY, px);
      go(sH, T_HH, px);
      [0, 1].forEach((s) => { go(sT[s], tot[s], tmax); setTot(gk[s].tot, whole(sT[s].x, tot[s])); });
      if (fadeK() < 1 && (lost.length || items.some((it) => it.o0 < 1))) more = true;
      if (!more) { settle(); return; }
      hl = cx - sB.x; hr = cx + sB.x; hh0 = sH.x;
    }
    // 다 옮겨 갔습니다: 옮겨 가는 동안 둔 것(높이 · 길이 · 값 · 투명도 · 사라지던 항목)을 걷어 내, 처음부터 그린 장면과 같게 합니다.
    function settle() {
      moving = false;
      hl = cx - T_BODY; hr = cx + T_BODY; hh0 = T_HH;
      const clear = (n2) => { n2.style.removeProperty('opacity'); if (!n2.getAttribute('style')) n2.removeAttribute('style'); };
      items.forEach((it, r) => {
        if (it.o0 < 1) [it.nm, ...it.bar].forEach(clear);
        it.sy = it.sl = it.sn = null;
        it.o0 = 1;
        it.nm.setAttribute('y', fx(rowY(r) + BL));
        it.lab.forEach((l, s) => { const tv = it.v[s] == null ? '–' : bare(it.v[s]); if (l.textContent !== tv) l.textContent = tv; });
        if (it.dif.textContent !== difText(it.gap)) it.dif.textContent = difText(it.gap);
      });
      lost.forEach((g) => [g.nm, ...g.bar, ...g.lab, g.dif].forEach((n2) => n2.remove()));
      lost = [];
      if (sT) [0, 1].forEach((s) => setTot(gk[s].tot, tot[s]));
      sB = sH = sT = null;
    }
    keep(card, () => {
      if (!W) return scene;
      const k = moving ? fadeK() : 1;
      const one = (it, r) => ({
        name: it.name, q: it.q, o: moving && (it.lost || it.o0 < 1) ? oOf(it, k) : 1, txt: [...it.lab.map((l) => l.textContent), it.dif.textContent],
        y: it.sy ? it.sy.x : rowY(r), yv: it.sy ? it.sy.v : 0,
        len: [0, 1].map((s) => (it.sl ? it.sl[s].x : sc(it.v[s] || 0))), lv: [0, 1].map((s) => (it.sl ? it.sl[s].v : 0)),
        val: [0, 1].map((s) => (it.sn && it.sn[s] ? it.sn[s].x : it.v[s])), vv: [0, 1].map((s) => (it.sn && it.sn[s] ? it.sn[s].v : 0)),
      });
      return {
        at: performance.now(), inView, W, H, groups, fold: want, flat: still(),
        body: sB ? sB.x : T_BODY, bv: sB ? sB.v : 0, hh: sH ? sH.x : T_HH, hv: sH ? sH.v : 0,
        tot: sT ? sT.map((q) => q.x) : tot, tv: sT ? sT.map((q) => q.v) : [0, 0],
        items: items.map(one).concat(lost.map((g) => Object.assign(one(g, 0), { gone: true }))),
      };
    });

    // 보기 단추의 알약: 처음 자리는 움직이지 않고 놓은 뒤부터 미끄러집니다(is-ready).
    let pillAt = -1;
    function placePill() {
      if (pillAt < 0) return;
      const b = opts[pillAt];
      pill.style.width = `${b.offsetWidth}px`;
      pill.style.transform = `translateX(${b.offsetLeft}px)`;
      if (!per.classList.contains('is-ready') && b.offsetWidth) requestAnimationFrame(() => per.classList.add('is-ready'));
    }
    function setPill(w) {
      if (w === pillAt) return;
      pillAt = w;
      opts.forEach((b, q) => { b.setAttribute('aria-checked', String(q === w)); b.tabIndex = q === w ? 0 : -1; b.classList.toggle('is-on', q === w); });
      placePill();
    }
    setPill(want);

    // 재생: 화면에 보일 때(inView)만 움직입니다. 처음 재생은 펼침에서 뜸 → 접음 → 머묾 → 펼침에서 멈춤이고, 갤러리(loop)는 펼침에서 쉬었다가 되풀이합니다.
    // 재생 중에 마우스 · 포커스가 들어오면(holds) 멈추지 않고 여덟 배 빠르기로 펼친 장면까지 가고, 갤러리의 되풀이는 그동안 쉽니다. 카드가 페이지에서 빠지면 멈춥니다.
    // 옮겨 가기는 데이터가 바뀐 데 대한 답이라, 마우스가 올라가 있어도 끝까지 갑니다.
    const loop = !!card.closest('[data-vzb-loop]');
    const holds = new Set();
    let playing = false, played = false, rush = false, wait = 0, seen = false, inView = false, raf = 0, last = 0, hot = -1;
    // 재생의 시간표: 줄이 모두 고른 보기에 닿으면 wait만큼 머문 뒤 다음 보기로 갑니다.
    function demo(dt) {
      if (!still()) return;
      wait -= dt;
      if (wait > 0) return;
      if (want === 1) { setWant(0, true); wait = loop ? REST : 0; return; }
      if (played && !loop) { playing = false; return; }
      played = true;
      setWant(1, true);
      wait = FOLD_HOLD;
    }
    // 처음 재생 중에 마우스 · 포커스가 들어오면, 남은 재생을 건너 펼친 장면으로 여덟 배 빠르기로 갑니다.
    function hurry() {
      if (!playing || (loop && played)) return;
      rush = true;
      played = true;
      if (want !== 0) setWant(0, false);
      if (loop) wait = REST; else playing = false;
      kick();
    }
    const resting = () => loop && holds.size && played && still() && want === 0;   // 갤러리: 마우스 · 포커스가 있는 동안은 펼침에서 쉽니다
    function tick(stamp) {
      raf = 0;
      if (!card.isConnected || !inView) { last = 0; return; }
      const dt = last ? Math.min(64, stamp - last) : 16;
      last = stamp;
      if (moving) stepMove(dt);
      if (!still()) foldStep(dt * (rush ? 8 : 1)); else rush = false;
      if (playing && !resting() && !rush) demo(dt);
      render();
      if (moving || !still() || (playing && !resting())) raf = requestAnimationFrame(tick);
      else { last = 0; if (holds.size) requestAnimationFrame(() => again(plot)); }
    }
    function kick() { if (!raf && inView && card.isConnected && (moving || !still() || (playing && !resting()))) raf = requestAnimationFrame(tick); }
    // 보는 사람이 보기를 고르면 재생을 그치고 그 보기로 갑니다(줄마다 차례로 넘어갑니다).
    function choose(w) {
      playing = false;
      played = true;
      rush = false;
      if (w !== want) setWant(w, true);
      kick();
    }
    function play() {
      playing = true;
      played = false;
      wait = LEAD + OPEN_HOLD;
      last = 0;
      kick();
    }
    plot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holds.add('hover'); hurry(); } });
    plot.addEventListener('pointerleave', () => { holds.delete('hover'); kick(); });
    plot.addEventListener('focus', () => { if (plot.matches(':focus-visible')) { holds.add('focus'); hurry(); } });   // 키보드로 들어왔을 때만 셉니다
    plot.addEventListener('blur', () => { holds.delete('focus'); kick(); });
    // 짚는 자리: 항목(줄). 마우스는 그 줄을 짚고, 키보드는 위아래 화살표로 옮깁니다.
    // 짚으면 그 줄에 옅은 띠를 깔고 이름과 값(접은 보기에서는 차이)을 굵게 둡니다(값은 숨기지 않습니다). 펼친 보기의 툴팁은 두 값을 되풀이하지 않고,
    // 어느 쪽이 얼마나 많은지(차이와 배수)와, 두 그룹의 색 견본과 함께 각 그룹 합계에서 차지하는 비중을 적습니다. 접은 보기의 툴팁은 두 값과 배수입니다.
    // 툴팁은 날개 바깥에 자리가 있으면 그 줄 옆에 두어 다른 줄의 값과 합계를 덮지 않고, 자리가 없으면 그 줄 위, 많은 쪽 날개 쪽에 둡니다.
    interact(plot, N,
      (x0, y0) => { const r = plot.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.floor(((y0 - r.top) * N) / (r.height || 1)))); },
      (k) => {
        const it = items[k], r = plot.getBoundingClientRect(), k2 = r.width / (W || 1);
        hot = k;
        svg.classList.add('is-hover');
        items.forEach((x, q) => [x.nm, ...x.lab, x.dif].forEach((n2) => n2.classList.toggle('is-on', q === k)));
        render();
        const note = [];
        if (it.lead != null && it.lead >= 0 && it.v[1 - it.lead] > 0) note.push(tx(d, '%1의 %2배', groups[1 - it.lead], num(it.v[it.lead] / it.v[1 - it.lead], 1)));
        // 두 그룹의 색 견본과 함께, 이 항목이 각 그룹 합계에서 차지하는 비중을 적습니다(많은 쪽을 위에).
        const rows = [0, 1].filter((z) => it.v[z] != null && tot[z] > 0).map((z) => ({ tone: `bf-k${z}`, box: true, value: pct1(it.v[z] / tot[z]), name: tx(d, '%s 합계에서', groups[z]) }));
        if (it.lead === 1) rows.reverse();
        // 접은 보기는 긴 막대 끝에 차이를 적었으므로, 툴팁은 차이를 되풀이하지 않고 그 차이를 이루는 두 값을 적습니다(긴 쪽을 위에).
        const vals = [0, 1].filter((z) => it.v[z] != null).map((z) => ({ tone: `bf-k${z}`, box: true, value: show(f, it.v[z]), name: groups[z] }));
        if (it.lead === 1) vals.reverse();
        const tb = want === 1 && it.q >= 0 ? tipBody({ rows: vals, note }, it.name) : tipBody({ value: gapText(it), big: true, rows, note }, it.name);
        const s = it.lead === 1 ? 1 : 0, m = Math.max(sc(it.v[0] || 0), sc(it.v[1] || 0));
        const x = it.lead == null || it.lead < 0 ? cx : (s ? hr : hl) + (s ? 1 : -1) * Math.max(24, m / 2);
        // 날개 바깥(값이 끝나는 곳 밖)에 툴팁이 들어갈 자리(250px)가 있으면 그 줄 옆에 둡니다. 많은 쪽을 먼저 쓰고, 없으면 반대쪽을 씁니다.
        const edge = [0, 1].map((z) => Math.max(...items.map((x) => Math.max(sc(x.v[0] || 0), sc(x.v[1] || 0)) + 6 + x.lw[z] + 4)));
        const outL = r.left + (hl - edge[0]) * k2, outR = r.left + (hr + edge[1]) * k2;
        const roomL = outL >= 250, roomR = window.innerWidth - outR >= 250, right = s ? roomR || !roomL : !roomL && roomR;
        if (roomL || roomR) return { x: right ? outR : outL, y: r.top + rowY(k) * k2, side: right ? 'right' : 'left', label: it.name, value: tb.node, text: tb.text };
        return { x: r.left + x * k2, y: r.top + (rowY(k) - pitch / 2 + 2) * k2, label: it.name, value: tb.node, text: tb.text };
      },
      () => { hot = -1; svg.classList.remove('is-hover'); items.forEach((x) => [x.nm, ...x.lab, x.dif].forEach((n2) => n2.classList.remove('is-on'))); render(); },
      true);

    if (scene) inView = !!scene.inView;   // 앞 카드가 화면에 보이고 있었으면 바로 움직입니다
    onSize(plot, layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); if (W) layout(W, H); });
    // 화면에 처음 보일 때 재생합니다. 화면 밖에 있는 동안은 멈춰 둡니다.
    const start = () => { if (!seen) { seen = true; if (!live) play(); } };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        if (!card.isConnected) { io.disconnect(); return; }
        inView = es[es.length - 1].isIntersecting;
        if (!inView && moving) { settle(); render(); }   // 화면 밖에서는 다 옮겨 간 장면으로 둡니다
        if (!inView && !still()) { items.forEach((it) => { it.u = want; it.wait = 0; }); render(); }   // 넘어가던 줄도 고른 보기에 둡니다
        if (inView) start();
        kick();
      }, { threshold: 0.3 });
      io.observe(card);
    } else { inView = true; start(); }
  });
