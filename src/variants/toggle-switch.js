  // Toggle Switch: 한 가지를 켜고 끄는 컨트롤입니다(전년 비교 보기, 취소 주문 제외, 누적으로 보기). 카드 머리 없이 조작부만 그립니다.
  // 이름(label)과 스위치가 한 줄이고, 줄 어디를 눌러도 켜고 끕니다. value는 처음 상태(true · false)이고 비우면 꺼짐입니다.
  // 값이 바뀌면 카드에서 vzb-change 이벤트(bubbles, detail: { name, value: true · false })를 보내고, data-vzb-value에도 적습니다.
  // 움직임: 손잡이가 켠 쪽으로 미끄러져 자리를 잡고(Settle), 트랙은 손잡이가 지나간 만큼 글자색으로 차며, 다 가면 손잡이 안에 체크가 그어집니다.
  // 색만 바뀌면 어느 쪽이 켜짐인지 헷갈리지만, 손잡이가 간 방향과 차오른 트랙, 체크가 '켰다'를 말해 줍니다. 끄면 체크가 먼저 지워지고 손잡이가 돌아갑니다.
  // 누르는 동안 손잡이가 갈 쪽으로 살짝 늘어났다가 놓으면 튀고(Press · Pop), 손잡이를 잡고 끌면 손을 따라옵니다(Follow). 값은 놓을 때 한 번만 바뀝니다.
  // 키보드: Space · Enter로 켜고 끄고, 오른쪽 화살표는 켜기, 왼쪽 화살표는 끄기입니다.
  // 카드를 감싼 요소에 data-vzb-loop가 있으면(갤러리) 손을 대기 전까지 켜고 끄기를 되풀이해 보입니다.
  mount('toggle-switch', (card, d) => {
    let on = d.value === true || d.value === 'true';
    const name = String(d.label || d.title || tx(d, '보기'));
    const wrap = el('div', 'vzb-ts'), btn = el('button', 'vzb-ts-btn'), track = el('span', 'vzb-ts-track'), fill = el('span', 'vzb-ts-fill'), knob = el('span', 'vzb-ts-knob'), say = el('p', 'vzb-sr');
    btn.type = 'button';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('data-vzb-input', '');
    btn.append(el('span', 'vzb-ts-tx', name), track);
    const check = svgEl('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }), tick = svgEl('path', { d: 'M3.6 8.4 6.6 11.3 12.4 4.9', pathLength: '1' });
    check.append(tick);
    knob.append(check);
    track.append(fill, knob);
    track.setAttribute('aria-hidden', 'true');
    say.setAttribute('aria-live', 'polite');
    wrap.append(btn, say);
    card.append(wrap);

    function paint() { btn.setAttribute('aria-checked', String(on)); }
    function emit(quiet) {
      card.setAttribute('data-vzb-value', JSON.stringify(on));
      if (quiet) return;
      say.textContent = tx(d, on ? '%s 켬' : '%s 끔', name);
      card.dispatchEvent(new CustomEvent('vzb-change', { bubbles: true, detail: { name: d.name || '', value: on } }));
    }

    // 손잡이의 자리(sp.x: 0 꺼짐 ~ 1 켜짐)와 눌림(pz: 0~1)을 스프링으로 옮깁니다. 손잡이는 값이 아니라 손이 닿는 것이라 Settle · Follow · Pop을 씁니다.
    const M = motion(card), [SK, SC] = M.pair('settle'), [FK, FC] = M.pair('follow'), [PK, PC] = M.pair('pop'), PRESS = M.ms('press') || 1;
    const PAD = 3, GROW = 6, sp = { x: on ? 1 : 0, v: 0 }, pz = { x: 0, v: 0 };
    let W = 0, H = 0, K = 0, drag = null, down = false, raf = 0, stamp0 = 0, idle = 0;
    function render() {
      if (!W) return;
      const run = W - 2 * PAD - K, p = sp.x, g = GROW * Math.max(0, pz.x);   // 누르는 동안 손잡이가 갈 쪽으로 늘어납니다
      const toR = !on, left = PAD + run * Math.max(0, Math.min(1, p)) - (toR ? 0 : g) * 1;
      const kw = K + g;
      knob.style.transform = `translateX(${(Math.max(PAD - g, Math.min(W - PAD - kw, left)) - PAD).toFixed(2)}px)`;
      knob.style.width = kw.toFixed(2) + 'px';
      // 트랙은 손잡이가 지나간 만큼(왼쪽 끝 ~ 손잡이 가운데) 글자색으로 찹니다. 꺼짐 자리에서는 비어 있고, 떠나는 첫걸음에서 흐려졌다 또렷해집니다.
      const reach = Math.max(0, Math.min(1, p)), mid = PAD + run * reach + (K / 2 + (K / 2 + PAD) * reach);   // 다 가면 손잡이 오른쪽까지 덮어 트랙이 모두 찹니다
      fill.style.clipPath = `inset(0 ${Math.max(0, W - mid).toFixed(2)}px 0 0 round ${(Math.min(len(card, 'radius-control', 16), H / 2)).toFixed(2)}px)`;
      fill.style.opacity = Math.min(1, reach / 0.18).toFixed(3);
      // 체크는 손잡이가 켜짐 쪽 끝에 거의 닿았을 때 그어지고, 끌 때는 먼저 지워집니다.
      tick.style.strokeDashoffset = (1 - Math.max(0, Math.min(1, (p - 0.62) / 0.38))).toFixed(3);
    }
    const busy = () => !!drag || down || Math.abs(sp.x - (on ? 1 : 0)) > 0.002 || Math.abs(sp.v) > 0.02 || Math.abs(pz.x) > 0.01 || Math.abs(pz.v) > 0.05;
    let to = on ? 1 : 0;
    function tickF(stamp) {
      raf = 0;
      if (!card.isConnected) return;
      const dt = stamp0 ? Math.min(64, stamp - stamp0) : 16;
      stamp0 = stamp;
      if (drag && drag.moved) springTo(sp, to, FK, FC, dt); else springTo(sp, to, SK, SC, dt);
      if (down) pz.x = Math.min(1, pz.x + dt / PRESS); else springTo(pz, 0, PK, PC, dt);
      if (!busy() && Math.abs(sp.x - to) < 0.002) { sp.x = to; sp.v = 0; pz.x = 0; pz.v = 0; stamp0 = 0; render(); return; }
      render();
      raf = requestAnimationFrame(tickF);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tickF); };
    function set(v) {
      to = v ? 1 : 0;
      if (v !== on) { on = v; paint(); emit(); }
      kick();
    }
    onSize(track, (w, h) => {
      W = w; H = h || track.clientHeight; K = H - 2 * PAD;
      render();
    });

    // 누르기와 끌기: 손잡이 위에서 4px 넘게 움직이면 끌기로 보고 손잡이가 손을 따라옵니다. 놓은 자리에서 가까운 쪽으로 정합니다.
    btn.addEventListener('pointerdown', (e) => {
      if (e.button || !W) return;
      idle = performance.now() + 6000;
      down = true;
      const r = track.getBoundingClientRect(), inTrack = e.clientX >= r.left - 6 && e.clientX <= r.right + 6;
      drag = { id: e.pointerId, x0: e.clientX, moved: false, track: inTrack, grab: e.clientX - r.left - (PAD + (W - 2 * PAD - K) * sp.x) };
      btn.setPointerCapture(e.pointerId);
      kick();
    });
    btn.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || !drag.track) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x0) < 4) return;
      drag.moved = true;
      down = false;
      btn.classList.add('is-drag');
      const r = track.getBoundingClientRect();
      to = Math.max(0, Math.min(1, (e.clientX - r.left - drag.grab - PAD) / (W - 2 * PAD - K)));
      kick();
    });
    const drop = (e, cancel) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null; down = false;
      btn.classList.remove('is-drag');
      set(cancel ? on : moved ? to > 0.5 : !on);
    };
    btn.addEventListener('pointerup', (e) => drop(e, false));
    btn.addEventListener('pointercancel', (e) => drop(e, true));
    btn.addEventListener('click', (e) => { if (e.detail === 0) set(!on); });   // 마우스 · 터치는 pointerup에서 정했으므로, 키보드(Space · Enter)가 낸 click만 받습니다
    btn.addEventListener('keydown', (e) => {
      const v = { ArrowRight: true, ArrowUp: true, ArrowLeft: false, ArrowDown: false }[e.key];
      if (v === undefined) return;
      e.preventDefault();
      idle = performance.now() + 6000;
      set(v);
    });
    paint();
    emit(true);

    // 갤러리(data-vzb-loop): 화면에 보이는 동안, 손을 대기 전과 손을 뗀 지 6초 뒤부터 켜고 끄기를 되풀이합니다.
    if (card.closest('[data-vzb-loop]')) {
      let seen = true;
      if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; }).observe(card);
      const timer = setInterval(() => {
        if (!card.isConnected) { clearInterval(timer); return; }
        if (!seen || drag || performance.now() < idle || btn.matches(':hover')) return;
        down = true;
        kick();
        setTimeout(() => { down = false; set(!on); }, 140);
      }, 2000);
    }
  });
