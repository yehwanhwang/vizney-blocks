(() => {
  'use strict';
  // window.VZB: site(공개 주소), base(언어별 경로: 영어 '' · 한국어 '/ko'), t(이 스크립트가 적는 문구),
  // index([{ id, name, catName(차트 종류), when, url(첫 화면의 그 카드 타일) }]), parts(카드가 함께 쓰는 공통 부품 원문),
  // code({ 카드 id: [그 카드만의 글자, 또는 parts의 번호, …] }), prompt({ 카드 id: 프롬프트 복사에서 코드 앞에 붙는 머리말 }).
  // v1.13: 공통 부품은 페이지에 한 번만 싣고, 카드 코드는 여기서 이어 붙여 원래 코드 그대로 되돌립니다(build.mjs의 packCode).
  const V = window.VZB || {};
  const parts = V.parts || [];
  const code = Object.fromEntries(Object.entries(V.code || {}).map(([id, seq]) => [id, Array.isArray(seq) ? seq.map((s) => (typeof s === 'number' ? parts[s] : s)).join('') : seq]));
  const index = V.index || [];
  const SITE = V.site || 'https://blocks.vizney.com';
  const BASE = V.base || '';
  const T = Object.assign({ copied: '복사됨', linkCopied: '링크 복사됨', promptCopied: '프롬프트 복사됨', toLight: '밝은 바탕으로 보기', toDark: '어두운 바탕으로 보기', sub: '<b>주황 줄</b>의 데이터(JSON)만 바꾸면 됩니다. 나머지는 그대로 둡니다.', blocked: '복사가 막혀 있습니다. 코드를 선택해 두었으니 Ctrl+C(⌘+C)로 복사하세요.', none: '찾는 카드가 없습니다.' }, V.t);
  const current = {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // Vizney 공통 머리글(블로그 머리글과 같은 동작). 768px 이상: 메뉴 줄에 다 들어가지 않는 항목은 블로그(Ghost)처럼
  // 오른쪽 끝의 … 버튼 아래로 옮깁니다. 767px 이하: 햄버거가 전체 화면 메뉴를 엽니다.
  const head = $('.vz-head');
  if (head) {
    const menu = $('.vz-menu', head), nav = $('.vz-nav', head), more = $('.vz-more', head), drop = $('.vz-drop', head);
    const moreBtn = more && $('button', more), burger = $('.vz-burger', head);
    const wide = window.matchMedia('(min-width: 768px)');
    const items = $$(':scope > li:not(.vz-more)', nav);
    const setMore = (open) => { if (!more) return; more.classList.toggle('is-open', open); moreBtn.setAttribute('aria-expanded', String(open)); };
    const fit = () => {
      if (!more) return;
      setMore(false);
      items.forEach((li) => nav.insertBefore(li, more));
      more.hidden = true;
      if (!wide.matches) return;
      const room = () => nav.scrollWidth <= menu.clientWidth;
      if (room()) return;
      more.hidden = false;
      for (let k = items.length - 1; k > 0 && !room(); k--) drop.prepend(items[k]);
    };
    if (moreBtn) {
      moreBtn.addEventListener('click', (e) => { e.stopPropagation(); setMore(!more.classList.contains('is-open')); });
      document.addEventListener('click', (e) => { if (!more.contains(e.target)) setMore(false); });
      more.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMore(false); moreBtn.focus(); } });
    }
    const setOpen = (open) => {
      document.body.classList.toggle('vz-open', open);
      burger.setAttribute('aria-expanded', String(open));
    };
    if (burger) {
      burger.addEventListener('click', () => setOpen(!document.body.classList.contains('vz-open')));
      head.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('vz-open')) { setOpen(false); burger.focus(); } });
    }
    const onWidth = () => { if (wide.matches) setOpen(false); fit(); };
    wide.addEventListener('change', onWidth);
    window.addEventListener('resize', fit, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    fit();
  }

  // 카드 찾기 창: 머리글의 돋보기나 ⌘K(Ctrl K)로 엽니다.
  const qdlg = $('#q-dlg'), qbtn = $('.vz-search');
  const openSearch = () => {
    if (!qdlg || qdlg.open) return;
    document.body.classList.remove('vz-open');
    qdlg.showModal();
    const q = $('#q');
    q.focus();
    q.select();
  };
  if (qdlg) {
    if (qbtn) qbtn.addEventListener('click', openSearch);
    qdlg.addEventListener('click', (e) => { if (e.target === qdlg) qdlg.close(); });
    // 카드를 골라 닫을 때는 돋보기로 포커스를 돌려놓지 않고 그 타일로 갑니다(v1.13). 돌려놓으면 맨 위의 돋보기로 화면이 되돌아갑니다.
    // 창이 닫히며 브라우저가 포커스를 돋보기로 되돌리므로, 닫힌 뒤(close 이벤트)에 갑니다.
    qdlg.addEventListener('close', () => {
      const q = $('#q'), tile = qdlg.vzbGo;
      qdlg.vzbGo = null;
      q.value = '';
      q.dispatchEvent(new Event('input'));
      if (tile) jumpTo(tile); else if (qbtn) qbtn.focus();
    });
  }

  // 카드 그리기: 코드 그대로 붙입니다. 사이트는 --vzb-font를 VZ Sans로 두므로 카드의 @font-face(Spoqa 파일)는 받지 않습니다(v0.81).
  function mount(host, src) {
    host.replaceChildren();
    const range = document.createRange();
    range.selectNodeContents(host);
    host.append(range.createContextualFragment(src));
  }

  // 카드 JSON의 한 필드만 바꿉니다(바탕). 값이 없으면 필드를 빼 기본값으로 둡니다.
  const pretty = (data) => JSON.stringify(data, null, 2)
    .replace(/\[\n\s+([^\[\]{}]*?)\n\s+\]/g, (m, inner) => `[${inner.split(/,\n\s+/).join(', ')}]`)
    .replace(/\{\n\s+([^\[\]{}]*?)\n\s+\}/g, (m, inner) => `{ ${inner.split(/,\n\s+/).join(', ')} }`);
  function withField(src, field, value) {
    return src.replace(/(<script type="application\/json">\n)([\s\S]*?)(\n<\/script>)/, (m, a, body, b) => {
      const data = JSON.parse(body), out = {};
      // 이미 있는 필드는 제자리에서 값만 바꾸고, 없는 필드는 format(없으면 subtitle) 뒤에 넣습니다.
      if (field in data && value !== undefined) { data[field] = value; return a + pretty(data) + b; }
      const after = 'format' in data ? 'format' : 'subtitle';
      for (const k of Object.keys(data)) {
        if (k === field) continue;
        out[k] = data[k];
        if (k === after && value !== undefined) out[field] = value;
      }
      if (value !== undefined && !(field in out)) out[field] = value;
      return a + pretty(out) + b;
    });
  }
  // 갤러리 타일: 카드는 복사되는 그대로(예시 데이터의 제목과 부제) 그립니다. 바탕은 어둡게(Vizney 검정) 시작하고
  // 카드 오른쪽 위 단추로 타일마다 밝게 바꿀 수 있습니다. 복사하는 코드는 예시 데이터 그대로에 보이는 바탕만 따라갑니다("theme": "dark").
  // 카드 이름은 카드 아래에 있습니다.
  function setTheme(tile, dark) {
    const id = tile.dataset.gal, host = $('[data-mount]', tile), btn = $('[data-act="theme"]', tile);
    tile.classList.toggle('is-dark', dark);
    current[id] = dark ? withField(code[id], 'theme', 'dark') : code[id];
    if (tile.vzbShown) { mount(host, current[id]); fitTile(tile); }
    btn.setAttribute('aria-label', dark ? T.toLight : T.toDark);
    btn.title = dark ? T.toLight : T.toDark;
  }
  // 갤러리 타일에서만 컨트롤을 보기 좋게 가운데에 둡니다(복사하는 코드와는 상관없습니다).
  // Range Slider: 가만히 있을 때는 레일만 타일 가운데에 두고, 끄는 동안 분포 창이 뜨면 창 높이만큼 위를 비워 창과 레일을 한 덩어리로 가운데에 둡니다(site.css).
  // Download Button: 펼쳐진 단추 전체가 가운데에 오도록, 펼칠 때 아이콘을 늘어나는 폭의 절반만큼 반대쪽으로 옮깁니다(site.css).
  // Date Picker: 닫혀 있을 때는 단추만 타일 가운데에 두고, 달력이 열리면 달력 높이만큼 아래를 비워 단추가 달력과 함께 위로 올라가게 합니다(site.css).
  // Select Menu도 같습니다(목록이 열리면 단추가 위로 올라갑니다).
  // 열림은 카드의 .vzb-dp.is-open · .vzb-sm.is-open으로 알고, 비울 높이는 --gt-dp-pad에 적어 둡니다. 실제 화면에 붙인 카드는 제자리에서 열립니다.
  // 타일 칸(400px)은 단추와 펼친 달력 · 목록이 다 들어가는 높이라, 펼쳐도 타일 아래 줄(이름 · 복사 단추)을 덮지 않습니다.
  // 그래도 비울 높이는 타일 칸의 높이를 넘지 않게 자릅니다. 넘으면 타일이 길어져 같은 줄의 옆 타일까지 함께 길어지기 때문입니다.
  function fitTile(tile) {
    const host = $('[data-mount]', tile);
    const fit = () => {
      const pop = $('.vzb-sl-pop', host), menu = $('.vzb-dl-menu', host), cal = $('.vzb-dp-pop, .vzb-sm-pop', host);   // Date Picker의 달력 · Select Menu의 목록
      if (pop) host.style.setProperty('--gt-sl-pad', `${pop.offsetHeight + 6}px`); else host.style.removeProperty('--gt-sl-pad');
      if (cal) {
        const box = host.closest('.gt-box'), btn = $('.vzb-dp-btn, .vzb-sm-btn', host);
        const room = Math.max(0, (box ? box.clientHeight : 400) - (btn ? btn.offsetHeight : 40));
        host.style.setProperty('--gt-dp-pad', `${Math.min(cal.offsetHeight + 8, room)}px`);
      } else host.style.removeProperty('--gt-dp-pad');
      if (menu) tile.style.setProperty('--gt-dl-shift', `${Math.max(0, menu.scrollWidth - menu.offsetHeight) / 2}px`);
    };
    // 문서를 읽는 동안에는 카드가 그리기를 DOMContentLoaded까지 미루므로(core.js의 mount), 그 뒤에 잽니다.
    // 읽는 중에 재면 달력 · 분포 창이 아직 없어 비울 높이가 비고, 달력이 타일 밖으로 넘칩니다.
    const later = () => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(fit), { once: true }) : requestAnimationFrame(fit));
    later();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  }
  // v1.13: 타일은 화면에 다가올 때(위아래 한 화면 남짓 앞) 그립니다. 처음부터 23장을 모두 그리면 휴대폰에서 첫 화면이 늦게 준비되기 때문입니다.
  // 틀의 높이는 카드를 그리기 전과 같아(424px), 그리는 순간 아래 내용이 밀리지 않습니다. 복사하는 코드는 그리기 전에도 준비돼 있습니다.
  function reveal(tile) {
    if (tile.vzbShown) return;
    tile.vzbShown = true;
    mount($('[data-mount]', tile), current[tile.dataset.gal]);
    fitTile(tile);
  }
  const near = 'IntersectionObserver' in window
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); reveal(e.target); } }), { rootMargin: '1000px 0px' })
    : null;
  $$('.gt[data-gal]').forEach((tile) => {
    if (!code[tile.dataset.gal]) return;
    setTheme(tile, tile.classList.contains('is-dark'));
    if (near) near.observe(tile); else reveal(tile);
  });

  // 복사
  const say = $('#say');
  const announce = (text) => { if (say) { say.textContent = ''; setTimeout(() => { say.textContent = text; }, 30); } };
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* 아래 방식으로 */ }
    const ta = el('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  // show: 단추에 적을 말이 알릴 말(label)과 다를 때. 타일의 복사 단추는 짧아서 '복사됨'만 적고, 글자가 바뀌어도 폭이 달라지지 않게 그동안 폭을 묶어 둡니다.
  function done(btn, label, show) {
    announce(label);
    if (!btn) return;
    if (!btn.dataset.html) btn.dataset.html = btn.innerHTML;
    if (show) btn.style.width = `${btn.getBoundingClientRect().width}px`;
    btn.textContent = show || label;
    btn.classList.add('is-done');
    clearTimeout(btn.vzbTimer);
    btn.vzbTimer = setTimeout(() => { btn.innerHTML = btn.dataset.html; btn.classList.remove('is-done'); btn.style.width = ''; }, 1500);
  }
  const linkOf = (id) => `${SITE}${BASE}/cards/${id}.txt`;
  const nameOf = (id) => (index.find((x) => x.id === id) || {}).name || id;

  // 코드 창: 복사가 막힌 곳에서 코드 복사를 누르면 코드를 골라 둔 채 엽니다. 줄 번호를 달고, 데이터 JSON 줄은 옅은 주황 바탕에 색을 넣고, 나머지는 옅게 둡니다.
  const dlg = $('#dlg'), dlgTitle = $('#dlg-title'), dlgSub = $('#dlg-sub'), dlgCode = $('#dlg-code');
  const dlgLink = $('[data-act="dlg-link"]');
  let dlgId = null, dlgText = '';
  const escH = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const colorJson = (s) => s.replace(/("(?:[^"\\]|\\.)*")(\s*:)?|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b/g,
    (m, str, colon, n, lit) => (str ? (colon ? `<b class="k">${str}</b>${colon}` : `<span class="s">${str}</span>`) : `<span class="n">${n || lit}</span>`));
  function paint(text) {
    let inData = false, first = -1;
    dlgCode.innerHTML = text.split('\n').map((line, i) => {
      let cls = 'ln', body = escH(line);
      if (inData && /^<\/script>/.test(line)) inData = false;
      if (inData) {
        cls += ' is-data';
        if (first < 0) first = i;
        body = colorJson(body);
      } else if (i < 4 && /^\s*<!-{2}|^\s{5}\S/.test(line)) cls += ' is-head';   // 카드 코드 맨 위의 주석(버전 · 주소 · 붙이는 법)
      if (/<script type="application\/json">\s*$/.test(line)) inData = true;
      return `<span class="${cls}"><i>${i + 1}</i>${body}</span>`;
    }).join('');
    return first;
  }
  function show({ title, id, sub, text, link }) {
    dlgId = link ? id : null;
    dlgText = text;
    dlgTitle.replaceChildren(title);
    if (id) dlgTitle.append(el('code', null, id));
    dlgSub.innerHTML = sub;
    if (dlgLink) dlgLink.hidden = !link;
    const first = paint(text);
    if (!dlg.open) dlg.showModal();
    const line = first >= 0 ? dlgCode.children[first] : null;
    dlgCode.scrollTop = line ? Math.max(0, line.offsetTop - 56) : 0;
  }
  function openCode(id, blocked) {
    show({ title: nameOf(id), id, sub: blocked ? T.blocked : T.sub, text: current[id] || code[id] || '', link: true });
    if (blocked) {
      const sel = window.getSelection(), r = document.createRange();
      r.selectNodeContents(dlgCode);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  }

  // 타일의 단추: 바탕 전환, 프롬프트 복사(규칙과 쓰는 법을 앞에 붙인 카드 코드), 코드 복사. 코드 창의 단추: 복사, AI용 링크, 닫기.
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const id = t.dataset.id, act = t.dataset.act;
    if (act === 'copy-llms') {   // 제목 옆 단추: llms.txt 주소를 복사한다. 복사가 막히면 링크대로 그 파일을 연다.
      e.preventDefault();
      t.style.minWidth = `${t.offsetWidth}px`;
      if (await copyText(`${SITE}${BASE}/llms.txt`)) done(t, T.linkCopied); else location.href = t.href;
      return;
    }
    if (act === 'theme') { const tile = t.closest('.gt'); setTheme(tile, !tile.classList.contains('is-dark')); }
    else if (act === 'copy-code' || act === 'copy-prompt') {
      const body = current[id] || code[id];
      const ok = await copyText(act === 'copy-code' ? body : (V.prompt || {})[id] + body);
      if (ok) done(t, act === 'copy-code' ? T.copied : T.promptCopied, T.copied);
      else if (act === 'copy-code') openCode(id, true);
    } else if (act === 'dlg-copy') {
      if (await copyText(dlgText)) done(t, T.copied);
    } else if (act === 'dlg-link') {
      if (dlgId && await copyText(linkOf(dlgId))) done(t, T.linkCopied);
    } else if (act === 'dlg-close') dlg.close();
  });
  if (dlg) dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k' && qdlg) { e.preventDefault(); openSearch(); }
  });

  // 질문으로 고르기(v1.12): 질문을 누르면 그 카드 타일로 부드럽게 내려가 가운데에 두고, 노랑 링을 잠깐 둘러 눈이 닿게 합니다.
  // 포커스도 타일로 옮겨, 키보드로 고른 사람은 다음 Tab이 그 타일의 단추로 갑니다. 스크립트가 없으면 보통 링크로 갑니다.
  // 카드 찾기에서 고른 카드도 같은 길로 갑니다(v1.13).
  function jumpTo(tile) {
    history.replaceState(null, '', `#${tile.id}`);
    tile.tabIndex = -1;
    tile.scrollIntoView({ behavior: 'smooth', block: 'center' });
    tile.focus({ preventScroll: true });
    $$('.gt.is-asked').forEach((x) => x.classList.remove('is-asked'));
    void tile.offsetWidth;
    tile.classList.add('is-asked');
    const end = (e) => { if (e.animationName !== 'gt-asked') return; tile.classList.remove('is-asked'); tile.removeEventListener('animationend', end); };   // 카드 안의 다른 애니메이션이 끝난 것은 세지 않습니다
    tile.addEventListener('animationend', end);
  }
  $$('.ask-list a[data-ask]').forEach((a) => a.addEventListener('click', (e) => {
    const tile = document.getElementById(a.dataset.ask);
    if (!tile) return;
    e.preventDefault();
    jumpTo(tile);
  }));

  // 카드 찾기: 이름 · id · 차트 종류 · 쓰임 설명에서 찾고, 이름이 맞는 카드를 먼저 둡니다. 고르면 첫 화면의 그 카드 타일로 갑니다.
  const q = $('#q'), pop = $('#q-pop');
  if (q && pop) {
    const kbd = $('.search kbd');
    if (kbd && !/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) kbd.textContent = 'Ctrl K';
    // 이름과 단어 첫머리가 맞는 카드를 먼저 둡니다(v1.13). 글자가 단어 가운데에만 맞는 카드(rank → 'shrank')는 맨 뒤로 갑니다.
    // 한국어는 조사가 붙으므로(순위를) 단어 첫머리로 맞추면 됩니다.
    const norm = (s) => String(s || '').toLowerCase().replace(/[\s\-·_]/g, '');
    const words = (s) => String(s || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const starts = (ws, ts) => ts.every((t) => ws.some((w) => w.startsWith(t)));
    const rows = index.map((x) => ({ x, n: norm(x.name), i: norm(x.id), c: norm(x.catName), w: norm(x.when), nw: words(x.name), cw: words(x.catName), ww: words(x.when) }));
    let hits = [], sel = -1;
    const find = (s) => {
      const t = norm(s), ts = words(s);
      if (!t) return [];
      const rank = (r) => (r.n.startsWith(t) || r.i.startsWith(t) ? 0 : ts.length && starts(r.nw, ts) ? 1 : r.n.includes(t) || r.i.includes(t) ? 2
        : ts.length && starts(r.cw, ts) ? 3 : ts.length && starts(r.ww, ts) ? 4 : r.c.includes(t) || r.w.includes(t) ? 5 : 9);
      return rows.map((r) => [rank(r), r]).filter(([k]) => k < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).map(([, r]) => r.x);
    };
    const close = () => { pop.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); };
    const go = (url) => {
      close();
      const tile = document.getElementById(url.split('#')[1] || '');
      if (!tile) { if (qdlg && qdlg.open) qdlg.close(); location.href = url; return; }
      if (qdlg && qdlg.open) { qdlg.vzbGo = tile; qdlg.close(); } else jumpTo(tile);
    };
    const render = () => {
      pop.replaceChildren(...(hits.length ? hits.map((r, k) => {
        const li = el('li');
        li.id = `q-${k}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(k === sel));
        const a = el('a');
        a.href = r.url;
        a.tabIndex = -1;
        a.append(el('b', null, r.name), el('span', null, r.catName), el('small', null, r.when));
        a.addEventListener('mousedown', (ev) => ev.preventDefault());
        a.addEventListener('click', (ev) => { ev.preventDefault(); go(r.url); });
        li.append(a);
        return li;
      }) : [el('li', 'none', T.none)]));
      pop.hidden = false;
      q.setAttribute('aria-expanded', 'true');
      if (sel >= 0) q.setAttribute('aria-activedescendant', `q-${sel}`); else q.removeAttribute('aria-activedescendant');
    };
    q.addEventListener('input', () => { hits = find(q.value); sel = hits.length ? 0 : -1; if (q.value.trim()) render(); else close(); });
    q.addEventListener('focus', () => { if (q.value.trim()) render(); });
    q.addEventListener('keydown', (e) => {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
        e.preventDefault();
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
        render();
        const on = $(`#q-${sel}`);
        if (on) on.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && sel >= 0) {
        e.preventDefault();
        go(hits[sel].url);
      } else if (e.key === 'Escape' && !pop.hidden && q.value) { e.preventDefault(); q.value = ''; close(); }
    });
  }
})();
