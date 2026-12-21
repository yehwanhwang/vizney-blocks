// Guard: the mechanical half of the card checks, run by build.mjs before anything is written (also `node build.mjs --check`).
// It reads the assembled card code and the sources, and stops the build with one line per failure. What it checks:
//   1. 자립성: no external resource but the font files of the card's @font-face block (no http(s) URL, <link>, @import, url(), import).
//   2. 색: raw colors only in tokens.css. White and translucent black (tooltip ink, shadows) are the only exceptions.
//   3. 토큰: every var(--vzb-*) is declared in tokens.css or set by the card itself; prefix --vzb- on every custom property.
//   4. 높이: the min-height rule of each chart card (.vzb-card[data-vzb="<id>"]) is one of 1 · 1.5 · 2 units as a floor
//      (max(var(--vzb-unit) * N, 100%), so the card fills a taller slot) and matches TIER
//      (2 when not listed); the controls are drawn bare at the height of the control (min-height: 0), and only they are.
//   5. 충돌: every selector is scoped (contains "vzb"), no element ids, no globals (window.x =); the code is one IIFE.
//   6. 접근성: a card that reacts to the pointer also takes the keyboard. Motion plays whatever the reduced-motion setting (v0.59).
//   7. 데이터: the example JSON parses, labels and values have the same length, and no field the card computes is written in.
//   8. 메타: every meta.json card has its .js and .json, no orphan source file, uses are known parts, and the card id is the card
//      name in lower case with hyphens (Bump Race → bump-race), so the name on the gallery and the address always agree.
//      A chart card's name begins with its chart type (the id of its group in meta.json: Bar Overflow is a bar chart) and the
//      rest names its motion (v0.60), so the name says both what is drawn and what moves.
//   9. 문구: every Korean string a card can show goes through tx() in core.js, every tx() key has an English entry in EN and every
//      EN entry is used, so "lang": "en" leaves no Korean behind. The won notations (조 · 억 · 만 · 원) are the only bare Korean.
//  10. 영어: every card has its English example (src/variants/<id>.en.json, with "lang": "en") and its English wording
//      (meta.en.json: when and rules of the same count; every chart type: name, and intro and guide where the Korean has them).
//  11. 움직임: motion values only from tokens.css (v0.70). In card CSS a transition takes its times and curves from the --vzb-*
//      motion tokens (0s and keywords are fine), and no cubic-bezier() or linear() is written by hand in CSS or in a card script;
//      keyframe animations and delays set on their own (transition-delay) are choreography and may keep their own times. The CSS times and curves in tokens.css (--vzb-*-t · -e) are the ones
//      core.js works out from the springs, and the defaults in core.js (MOTION) are the token values.
//  12. 문법: every script source (core.js, the shared parts and each card) parses (v0.74). The build pastes the sources into the
//      card code as text, so without this a stray bracket ships a card that draws nothing.
//  13. 서식: shape follows the page (v0.81). In card CSS every border-radius is 0 or reads a corner token (--vzb-radius for the card
//      and floating parts, --vzb-radius-mark for data marks, --vzb-radius-control for controls); dots that are round by nature are
//      listed in ROUND. A focus ring reads var(--vzb-focus, var(--vzb-primary)). A card script sets no rx by hand: it reads the corner
//      with len(card, 'radius-mark', default), so the SVG it draws follows the same token as the CSS.
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HEX = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;
const COLOR_OK = /^#f{3}$|^#f{6}$|^rgba\(\s*255\s*,\s*255\s*,\s*255\s*,|^rgba\(\s*(27\s*,\s*27\s*,\s*27|17\s*,\s*24\s*,\s*39)\s*,/i;
// Selectors whose roundness is the shape itself (a dot, a burst particle, a 1px text mark), not a corner a brand would square.
const ROUND = new Set(['.vzb-key.is-dot', '.vzb-dl-burst i', '.vzb-sm-hit', '.vzb-ps-cell.is-now::after']);
const COMPUTED = ['delta', 'change', 'share', 'pct', 'percent', 'ratio', 'rate', 'total', 'sum', 'rank'];
// Known gaps the guard reports as warnings instead of failing: card id → why, to be fixed as a card change.
const KNOWN = {};

// Strings and tx() calls in a card script. Walks the source once, keeping track of comments, the three string kinds and `${}` inside
// template literals, and returns every string literal with whether it is inside a tx(…) call (a ternary of keys counts) and
// which quote it uses. Keys are single-quoted literals inside tx(); any other Korean is a card word that bypasses tx().
export function wordsOf(src) {
  const out = [];
  let i = 0;
  const code = (inExpr) => {   // reads code to the end, or (inside `${…}`) to its closing brace, tracking tx() spans
    let tx = 0, depth = 0, brace = 0;
    while (i < src.length) {
      const c = src[i], c2 = src.slice(i, i + 2);
      if (c2 === '//') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c2 === '/*') { i = src.indexOf('*/', i + 2) + 2; continue; }
      if (c === "'" || c === '"' || c === '`') { str(c, tx > 0); continue; }
      if (c === '/' && /(?:[(,=:?!&|[{;]|\breturn|\btypeof)\s*$/.test(src.slice(Math.max(0, i - 20), i))) { i++; while (i < src.length && src[i] !== '/') { if (src[i] === '\\') i++; i++; } i++; continue; }   // a regex literal
      if (/\btx\($/.test(src.slice(Math.max(0, i - 3), i + 1))) { tx += 1; depth += 1; i++; continue; }
      if (c === '(') depth += tx ? 1 : 0;
      if (c === ')' && tx) { depth -= 1; if (!depth) tx = 0; }
      if (c === '{') brace += 1;
      if (c === '}') { if (brace) brace -= 1; else if (inExpr) return; }
      i++;
    }
  };
  const str = (q, inTx) => {
    let s = '';
    i++;
    while (i < src.length && src[i] !== q) {
      if (src[i] === '\\') { s += src[i] + src[i + 1]; i += 2; continue; }
      if (q === '`' && src.slice(i, i + 2) === '${') { i += 2; out.push({ q, inTx, text: s }); code(true); i++; s = ''; continue; }
      s += src[i++];
    }
    i++;
    out.push({ q, inTx, text: s });
  };
  code(false);
  return out;
}

export function guard({ root, cats, parts, partCss, partJs, tokens, tier, snippets, snippetsEn, en, fontFace }) {
  const fails = [], warns = [];
  const fail = (where, msg) => fails.push(`${where}: ${msg}`);
  const warn = (msg) => warns.push(msg);
  const src = (p) => readFileSync(join(root, p), 'utf8');
  const vdir = join(root, 'src/variants');
  const all = cats.flatMap((c) => c.variants.map((v) => ({ ...v, cat: c.id })));
  const ids = new Set(all.map((v) => v.id));
  const isControl = (v) => v.cat === 'control';

  // 9. card words: Korean only through tx(), every key in EN, every EN entry used
  const core = src('src/core.js');
  const enStart = core.indexOf('const EN = {'), enEnd = core.indexOf('\n  };', enStart) + 5;
  if (enStart < 0 || enEnd < 5) fail('src/core.js', 'const EN = { … }; 번역표가 없다');
  const EN = enStart < 0 ? {} : new Function(`${core.slice(enStart, enEnd)} return EN;`)();
  const usedKeys = new Set();
  const wordFiles = [['src/core.js', core.slice(0, enStart) + core.slice(enEnd)], ...parts.map((p) => [`src/${p}.js`, partJs[p]]), ...all.map((v) => [`src/variants/${v.id}.js`, src(`src/variants/${v.id}.js`)])];
  for (const [file, text] of wordFiles) {
    if (!text) continue;
    for (const w of wordsOf(text)) {
      if (w.inTx && w.q === "'" && /[가-힣%]/.test(w.text)) {   // a key: Korean, or a bare pattern like '%s%p'
        usedKeys.add(w.text);
        if (!(w.text in EN)) fail(file, `tx() 문구 '${w.text}'의 영어가 core.js의 EN에 없다`);
      } else if (/[가-힣]/.test(w.text.replace(/[조억만원]/g, ''))) fail(file, `카드에 보이는 한국어 '${w.text}'가 tx()를 거치지 않는다. "lang": "en"이면 영어가 나오게 tx(d, '…')로 적는다`);
    }
  }
  for (const k of Object.keys(EN)) if (!usedKeys.has(k)) fail('src/core.js', `EN의 '${k}'를 쓰는 카드가 없다. 표에서 지운다`);

  // 10. English: example data and wording for every card (build.mjs passes en; --check alone may not)
  const enCats = (en && en.cats) || {}, enCards = (en && en.cards) || {};
  for (const c of en ? cats : []) {
    const e = enCats[c.id];
    if (!e || !e.name) { fail('meta.en.json', `${c.id}의 영어 이름(name)이 없다`); continue; }
    if (c.intro && !e.intro) fail('meta.en.json', `${c.id}.intro가 없다`);
    if (c.guide && (!e.guide || !e.guide.name || !e.guide.url)) fail('meta.en.json', `${c.id}.guide의 name과 url이 없다`);
  }
  for (const v of en ? all : []) {
    const e = enCards[v.id];
    if (!e) fail('meta.en.json', `${v.id}의 영어(when · rules)가 없다`);
    else {
      if (!e.when) fail('meta.en.json', `${v.id}.when이 없다`);
      if (!Array.isArray(e.rules) || e.rules.length !== v.rules.length) fail('meta.en.json', `${v.id}.rules는 한국어와 같은 ${v.rules.length}개여야 한다`);
    }
    const p = join(vdir, `${v.id}.en.json`);
    if (!existsSync(p)) { fail(v.id, 'src/variants/<id>.en.json(영어 예시 데이터)이 없다'); continue; }
    try {
      const d = JSON.parse(readFileSync(p, 'utf8'));
      if (d.lang !== 'en') fail(`src/variants/${v.id}.en.json`, '"lang": "en"이 있어야 카드 안 문구가 영어가 된다');
      if (/[가-힣]/.test(JSON.stringify(d))) fail(`src/variants/${v.id}.en.json`, '영어 예시에 한국어가 있다');
    } catch (e) { fail(`src/variants/${v.id}.en.json`, `읽지 못한다: ${e.message}`); }
  }
  for (const id of Object.keys(enCards)) if (!ids.has(id)) fail('meta.en.json', `${id}는 meta.json에 없는 카드다`);

  // 8. meta.json ↔ files
  for (const v of all) {
    const slug = String(v.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (v.id !== slug) fail(v.id, `카드 id는 카드 이름을 소문자와 하이픈으로 적은 것이어야 한다(${v.name} → ${slug})`);
    if (v.cat !== 'control' && !slug.startsWith(`${v.cat}-`)) fail(v.id, `차트 카드의 이름은 차트 종류(${v.cat})로 시작하고 그 뒤에 움직임을 적는다(예: Bar Overflow)`);
    if (!existsSync(join(vdir, `${v.id}.js`))) fail(v.id, 'src/variants/<id>.js가 없다');
    if (!existsSync(join(vdir, `${v.id}.json`))) fail(v.id, 'src/variants/<id>.json(예시 데이터)이 없다');
    if (!v.when) fail(v.id, 'meta.json에 when(언제 쓰는지)이 없다');
    if (!v.rules || !v.rules.length) fail(v.id, 'meta.json에 rules(규칙과 이유)가 없다');
    for (const u of v.uses || []) if (!parts.includes(u)) fail(v.id, `uses에 모르는 부품 "${u}"`);
  }
  for (const f of readdirSync(vdir)) {
    const m = f.match(/^(.+?)(\.en)?\.(js|json|css)$/);
    if (!m || ['meta.json', 'meta.en.json'].includes(f)) continue;
    if (!ids.has(m[1])) fail(`src/variants/${f}`, 'meta.json에 없는 카드의 파일이다');
  }
  // 5. 충돌: a card's own class names (vzb-<prefix>, vzb-<prefix>-*) belong to that card alone. Two cards on one page share one
  // stylesheet, so the same class in two cards lets the later card's rule restyle the earlier card (v0.98: Bullet Fill and
  // Butterfly Fold both used vzb-bf-, and the gallery drew Butterfly Fold's legend with Bullet Fill's 8px swatch).
  const common = readdirSync(join(root, 'src')).filter((f) => /\.(css|js)$/.test(f)).map((f) => src(`src/${f}`)).join('\n');
  const shared = new Set([...common.matchAll(/vzb-[a-z0-9]+/g)].map((m) => m[0]));
  const owner = {};
  for (const v of all) {
    if (!existsSync(join(vdir, `${v.id}.css`))) continue;
    const sel = src(`src/variants/${v.id}.css`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^}]*\}/g, '\n');
    for (const p of new Set([...sel.matchAll(/\.(vzb-[a-z0-9]+)/g)].map((m) => m[1]))) {
      if (shared.has(p)) continue;
      if (owner[p]) fail(v.id, `클래스 .${p}(-*)를 ${owner[p]}도 정의한다. 한 페이지에 두 카드를 두면 뒤 카드의 CSS가 앞 카드를 덮으므로, 카드마다 다른 접두어를 쓴다`);
      else owner[p] = v.id;
    }
  }

  // Source-file checks (2, 3, 5, 6): tokens.css is the only place for raw colors.
  const declared = new Set([...tokens.matchAll(/(--vzb-[\w-]+)\s*:/g)].map((m) => m[1]));
  const files = [
    ...parts.flatMap((p) => [[`src/${p}.css`, partCss[p]], [`src/${p}.js`, partJs[p]]]),
    ['src/base.css', src('src/base.css')], ['src/core.js', src('src/core.js')],
    ...all.flatMap((v) => [[`src/variants/${v.id}.js`, src(`src/variants/${v.id}.js`)], existsSync(join(vdir, `${v.id}.css`)) ? [`src/variants/${v.id}.css`, src(`src/variants/${v.id}.css`)] : null]),
  ].filter((x) => x && x[1]);
  const setByCode = new Set();
  for (const [file, text] of files) {
    // custom properties a card sets itself (style="--vzb-c:…", setProperty('--vzb-c'), or a declaration in its CSS)
    for (const m of text.matchAll(/(--vzb-[\w-]+)\s*:/g)) setByCode.add(m[1]);
    for (const m of text.matchAll(/setProperty\(\s*'(--vzb-[\w-]+)'/g)) setByCode.add(m[1]);
    for (const m of text.matchAll(/(?<![\w-])(--(?!vzb-)[a-z][\w-]*)\s*:/g)) fail(file, `사용자 변수는 --vzb-로 시작한다: ${m[1]}`);
    const noComments = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const [i, line] of noComments.split('\n').entries()) {
      if (!HEX.test(line)) continue;
      for (const c of line.match(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\([^)]*\)/g) || []) {
        if (!COLOR_OK.test(c)) fail(`${file}:${i + 1}`, `토큰 밖의 색 ${c}. 색은 src/tokens.css의 --vzb-* 변수로만 쓴다`);
      }
    }
    if (file.endsWith('.css')) {
      // Every selector is scoped to the cards.
      for (const m of noComments.replace(/@media[^{]*\{/g, '').matchAll(/(^|[}{;])\s*([^{}@;]+?)\s*\{/g)) {
        for (const sel of m[2].split(',')) {
          const s = sel.trim();
          if (s && !/vzb/.test(s) && !/^(from|to|\d+%)$/.test(s)) fail(file, `카드 밖에 미치는 선택자 "${s}". 모든 선택자에 vzb가 들어가야 다른 페이지와 충돌하지 않는다`);
        }
      }
    } else {
      // Fixed element ids clash when the same card is pasted twice; generated ones (`vzb-ar${…}`) are fine.
      if (/getElementById|\bid\s*[:=]\s*['"][^'"]/.test(noComments)) fail(file, '카드 안에서 고정된 요소 id를 쓰지 않는다. 같은 카드 두 장이 한 페이지에 있으면 겹친다');
      if (/\bwindow\.\w+\s*=[^=]/.test(noComments)) fail(file, '전역(window.x =)에 쓰지 않는다');
      // Information shown only on hover (a tooltip) must also be reachable by keyboard: interact() from chart.js or a keydown handler.
      if (/\b(pointer|mouse)(enter|move|over)/.test(noComments) && /showTip\(/.test(noComments) && !/\binteract\(|keydown/.test(noComments)) {
        const id = file.match(/variants\/(.+)\.js$/)?.[1];
        if (id && KNOWN[id]) warn(`${file}: 툴팁을 마우스로만 연다 (알려진 예외: ${KNOWN[id]})`);
        else fail(file, '툴팁을 포인터로만 열지 않는다. interact()나 keydown으로 키보드에서도 같은 값을 보여준다');
      }
    }
  }
  // 11. motion: times and curves only from the motion tokens
  for (const [file, text] of files) {
    const body = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (file.endsWith('.css')) {
      for (const m of body.matchAll(/(?<![\w-])(transition(?:-duration)?|animation)\s*:\s*([^;{}]+)/g)) {
        const bare = m[2].replace(/calc\((?:[^()]|\([^()]*\))*\)/g, '').replace(/var\([^()]*\)/g, '');
        if (/cubic-bezier\(|linear\(/.test(bare)) fail(file, `${m[1]}에 손으로 적은 곡선이 있다(${m[2].trim().slice(0, 60)}). 곡선은 움직임 토큰(--vzb-settle-e · --vzb-pop-e · --vzb-move-e)이나 ease-in · ease-out으로 쓴다`);
        if (m[1] !== 'animation' && /(?<![\w.-])(?!0m?s\b)\d*\.?\d+m?s\b/.test(bare)) fail(file, `${m[1]}에 손으로 적은 시간이 있다(${m[2].trim().slice(0, 60)}). 시간은 움직임 토큰(--vzb-fade · --vzb-press · --vzb-*-t)으로 쓴다`);
      }
    } else if (file !== 'src/core.js' && /cubic-bezier\(|linear\(/.test(body)) fail(file, '스크립트에 손으로 적은 곡선(cubic-bezier · linear)이 있다. motion(card)의 css() · curve()나 ease-out을 쓴다');
  }
  // 13. format: corners and focus rings read the tokens, scripts read corners with len()
  for (const [file, text] of files) {
    const body = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (file.endsWith('.css')) {
      for (const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const sel = m[1].trim().replace(/\s+/g, ' ');
        for (const r of m[2].matchAll(/(?<![\w-])border-radius\s*:\s*([^;]+)/g)) {
          const v = r[1].trim();
          if (v !== '0' && !/var\(--vzb-radius/.test(v) && !ROUND.has(sel)) fail(file, `${sel}의 모서리 ${v}를 손으로 적었다. --vzb-radius(카드 · 떠 있는 창) · --vzb-radius-mark(데이터 표시) · --vzb-radius-control(조작부)을 var(…, 기본값)으로 읽는다`);
        }
        if (/:focus/.test(sel) && /var\(--vzb-primary\)/.test(m[2].replace(/var\(--vzb-focus,\s*var\(--vzb-primary\)\)/g, ''))) fail(file, `${sel}의 포커스가 --vzb-primary를 바로 읽는다. var(--vzb-focus, var(--vzb-primary))로 쓴다`);
      }
    } else if (/\brx\s*:\s*\d/.test(body)) fail(file, "SVG 모서리(rx)를 손으로 적었다. len(card, 'radius-mark', 기본값)으로 읽는다");
  }
  {
    const core = src('src/core.js'), fn = (name) => { const i = core.indexOf(`  function ${name}(`), j = core.indexOf('\n  }\n', i); return i < 0 || j < 0 ? '' : core.slice(i, j + 4); };
    const val = (name) => (tokens.match(new RegExp(`--vzb-${name}:\\s*([^;]+);`)) || [])[1]?.trim();
    const defs = core.match(/const MOTION = \{([^}]*)\}/);
    if (!fn('springAt') || !fn('springCss') || !defs) fail('src/core.js', '움직임 값의 기본값(MOTION)과 springAt · springCss가 있어야 한다');
    else {
      const springCss = new Function(`${fn('springAt')}\n${fn('springCss')}\nreturn springCss;`)();
      for (const m of defs[1].matchAll(/(\w+):\s*'([^']*)'/g)) if (val(m[1]) !== m[2]) fail('src/core.js', `MOTION.${m[1]}('${m[2]}')이 tokens.css의 --vzb-${m[1]}(${val(m[1])})과 다르다`);
      for (const n of ['settle', 'pop', 'move']) {
        const [t, e] = springCss(...(val(n) || '').split(/\s+/).map(Number));
        if (val(`${n}-t`) !== t || val(`${n}-e`) !== e) fail('src/tokens.css', `--vzb-${n}-t · -e가 --vzb-${n}(${val(n)})에서 계산한 값과 다르다. ${t} · ${e.slice(0, 40)}…`);
      }
    }
  }
  // 12. syntax: every script source parses (parsed only, never run)
  for (const [file, text] of files) {
    if (!file.endsWith('.js')) continue;
    try { new Function(text); } catch (e) { fail(file, `스크립트 문법 오류: ${e.message}`); }
  }
  const used = new Set(files.flatMap(([, t]) => [...t.matchAll(/var\(\s*(--vzb-[\w-]+)/g)].map((m) => m[1])));
  for (const name of used) if (!declared.has(name) && !setByCode.has(name)) fail('src', `var(${name})을 쓰지만 tokens.css에도, 카드 코드에도 선언이 없다`);

  // 4. height: the card's own min-height rule must give TIER[id] (default 2) units; a control's must be 0.
  const allCss = files.filter(([f]) => f.endsWith('.css')).map(([f, t]) => [f, t.replace(/\/\*[\s\S]*?\*\//g, '')]);
  let fill = true;
  const unitOf = (decl) => {
    if (/min-height\s*:\s*0\s*(;|$)/.test(decl)) return 0;
    const m = decl.match(/min-height\s*:\s*(max\(\s*)?(?:calc\(\s*)?var\(--vzb-unit\)(?:\s*\*\s*([\d.]+))?(\s*,\s*100%\s*\))?/);
    if (m && !(m[1] && m[3])) fill = false;   // the unit is a floor: max(var(--vzb-unit) * N, 100%), so the card fills a taller slot
    return m ? Number(m[2] || 1) : null;
  };
  for (const v of all) {
    let exact = null;
    for (const [, t] of allCss) {
      for (const m of t.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const u = unitOf(m[2]);
        if (u != null && m[1].split(',').some((s) => s.trim() === `.vzb-card[data-vzb="${v.id}"]`)) exact = u;
      }
    }
    const got = exact ?? 1.5;   // base.css gives 1.5 units to a card without its own rule
    const want = isControl(v) ? 0 : v.id in tier ? tier[v.id] : 2;
    if (got === 0 && !isControl(v)) fail(v.id, '조작부 높이(0)는 컨트롤만 쓴다. 차트 카드는 1 · 1.5 · 2단위 중 하나로 둔다');
    else if (![0, 1, 1.5, 2].includes(got)) fail(v.id, `높이 ${got}단위는 없다. 1 · 1.5 · 2 중 하나로 둔다`);
    else if (got !== want) fail(v.id, `CSS의 높이는 ${got}단위인데 build.mjs TIER는 ${want}단위다. 둘을 맞춘다`);
  }
  if (!fill) fail('src', '카드 높이는 min-height: max(var(--vzb-unit) * N, 100%)로 적는다. 단위는 바닥이고, 놓인 자리가 더 높으면 카드가 그 높이를 채운다');

  // Snippet checks (1, 5, 7) on the code people copy, in both languages.
  for (const [v, code, where] of [...all.map((v) => [v, snippets[v.id], `ko/cards/${v.id}.txt`]), ...all.map((v) => [v, (snippetsEn || {})[v.id], `cards/${v.id}.txt`])]) {
    if (!code) continue;
    // Comments (the header, tokens.css notes, JS notes) may name addresses; only live references count.
    const body = code.replace(fontFace, '').replace(/<!--[\s\S]*?-->/, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of body.matchAll(/https?:\/\/[^\s"'`)]+/g)) if (m[0] !== 'http://www.w3.org/2000/svg') fail(where, `외부 주소 ${m[0]}. 카드는 @font-face의 글꼴 파일 말고 아무것도 밖에서 가져오지 않는다`);
    if (/<link\b|@import\b|\burl\((?!#)|^\s*import\s/m.test(body)) fail(where, '외부 리소스(<link>, @import, url(), import)를 쓰지 않는다. url(#id)로 카드 안 요소를 가리키는 것은 괜찮다');
    const scripts = [...body.matchAll(/<script(?![^>]*application\/json)[^>]*>/g)].length;
    if (scripts !== 1 || !/<script>\n\(\(\) => \{\n\s+'use strict';/.test(body)) fail(where, '스크립트는 IIFE 하나여야 다른 카드와 변수가 섞이지 않는다');
    const json = body.match(/<script type="application\/json">\n([\s\S]*?)\n<\/script>/);
    if (!json) { fail(where, '데이터 JSON 블록이 없다'); continue; }
    let d;
    try { d = JSON.parse(json[1]); } catch (e) { fail(where, `예시 JSON을 읽지 못한다: ${e.message}`); continue; }
    if (isControl(v) ? !d.label : !d.title) fail(where, isControl(v) ? '예시 JSON에 label(화면 낭독기가 읽는 이름)이 없다' : '예시 JSON에 title이 없다');   // 컨트롤은 제목을 그리지 않고 label을 읽습니다
    const n = Array.isArray(d.labels) ? d.labels.length : null;
    if (n != null) {
      if (Array.isArray(d.values) && d.values.length !== n) fail(where, `labels ${n}개, values ${d.values.length}개. 길이를 맞추고 없는 기간은 null로 둔다`);
      for (const s of Array.isArray(d.series) ? d.series : []) if (Array.isArray(s.values) && s.values.length !== n) fail(where, `labels ${n}개, series "${s.name}"의 values ${s.values.length}개`);
    }
    for (const k of Object.keys(d)) if (COMPUTED.includes(k.toLowerCase())) fail(where, `예시 JSON의 "${k}"는 카드가 계산하는 값이다. JSON에 적지 않는다`);
    for (const row of Array.isArray(d.rows) ? d.rows : []) for (const k of Object.keys(row)) if (['share', 'pct', 'delta', 'change'].includes(k.toLowerCase())) fail(where, `rows의 "${k}"는 카드가 계산하는 값이다`);
  }

  for (const w of warns) console.warn(`guard warning: ${w}`);
  if (fails.length) throw new Error(`가드 ${fails.length}건 실패:\n${fails.map((f) => `  - ${f}`).join('\n')}`);
  return all.length;
}
