// Builds Vizney Blocks: one self-contained snippet per card, the public site in docs/ (GitHub Pages at blocks.vizney.com:
// the home page with the gallery, a page and a plain-text copy per card, llms.txt for AI tools and tokens.css, in English at /
// and in Korean at /ko/), and the skill for coding agents in skills/vizney-blocks/ (installed with
// `npx skills add yehwanhwang/vizney-blocks`), which is also an OpenDesign plugin. The site embeds a renamed subset of
// Spoqa Han Sans Neo (VZ Sans).
// v0.56: the cards of the earlier direction, the chart pages, the purpose index, the one-page gallery and the old /en/ copies
// are gone. The cards are the ones on the gallery, and a card id is its name in lower case with hyphens (Bump Race → bump-race).
// v0.60: a chart card is named for its chart type and its motion (Bar Overflow, Waffle Flip, Bump Race); a control keeps the
// plain name people search for (Date Picker, Period Stepper, Range Slider, Filter Chips, Toggle Switch, Download Button).
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { guard } from './guard.mjs';

const root = new URL('.', import.meta.url).pathname;
const r = (p) => readFileSync(join(root, p), 'utf8');
const FONT_DIR = process.env.SPOQA_DIR;
const VERSION = 'v1.18';
const SITE = 'https://blocks.vizney.com';
const REPO = 'https://github.com/yehwanhwang/vizney-blocks';
const GUIDE = { ko: 'https://kr.vizney.com/chart-guide/', en: 'https://www.vizney.com/chart-guide/' };
// The Vizney blog, the home of every Vizney line (Korean readers go to kr.vizney.com), and the sister line.
const BLOG = { ko: 'https://kr.vizney.com/', en: 'https://www.vizney.com/' };
const STYLES = 'https://styles.vizney.com/';
const NOTICE = '© 2026 Vizney · MIT License';
// People outside Vizney who contributed cards or fixes (GitHub ids). They are thanked in one line of the site footer and in the README;
// the cards themselves carry no byline, because every card is reworked to the house rules after it is merged.
const CONTRIBUTORS = ['oladimeji09'];
// The card's font (v0.81): an @font-face for the Spoqa Han Sans Neo files on jsDelivr (the same files spoqa.github.io's CSS points to)
// under the name Vizney Blocks Sans, the first name in --vzb-font. A browser fetches a face only when some text is drawn in it, so a
// page that changes --vzb-font makes no outside request at all. The earlier <link> to that CSS went out on every page, whatever the font.
// The files come from jsDelivr's npm path at a pinned version (v1.11): Claude artifacts take fonts from cdn.jsdelivr.net/npm/ but not
// from /gh/, and a pinned version cannot change under a card that was already copied. The files are the same bytes as the repo's Subset.
const FONT_SRC = 'https://cdn.jsdelivr.net/npm/spoqa-han-sans@3.3.0/Subset/SpoqaHanSansNeo/SpoqaHanSansNeo-';
const FONT_FACE = [[400, 'Regular'], [500, 'Medium'], [700, 'Bold']].map(([w, n]) => `@font-face { font-family: 'Vizney Blocks Sans'; font-weight: ${w}; src: local('Spoqa Han Sans Neo ${n}'), url(${FONT_SRC}${n}.woff2) format('woff2'), url(${FONT_SRC}${n}.woff) format('woff'); }`).join('\n');

// ---------- Snippets ----------
// Korean is the source (tokens.css, meta.json, <id>.json). English overlays tokens.en.css (same declarations, English notes),
// meta.en.json (chart type and card wording) and <id>.en.json (example data with "lang": "en", which switches the words the
// card itself prints). The card code is one and the same in both languages.
const tokensBy = { ko: r('src/tokens.css').trim(), en: r('src/tokens.en.css').trim() };
const tokens = tokensBy.ko;
const baseCss = r('src/base.css').trim();
const core = r('src/core.js').trimEnd();
// Shared parts a card can use: chart (tooltip, pointer and keyboard), slider (the two-thumb range slider) and roll (rolling digits).
const parts = ['chart', 'slider', 'roll'];
const opt = (p) => (existsSync(join(root, p)) ? r(p) : '');
const partCss = Object.fromEntries(parts.map((p) => [p, opt(`src/${p}.css`).trim()]));
const partJs = Object.fromEntries(parts.map((p) => [p, opt(`src/${p}.js`).trimEnd()]));
const cats = JSON.parse(r('src/variants/meta.json'));
const EN = JSON.parse(r('src/variants/meta.en.json'));
const vp = (id, ext) => `src/variants/${id}.${ext}`;

const css = (v, lang = 'ko') => [tokensBy[lang], baseCss, ...v.uses.map((u) => partCss[u] || ''), existsSync(join(root, vp(v.id, 'css'))) ? r(vp(v.id, 'css')).trim() : '']
  .filter(Boolean).join('\n');
const js = (v) => [core, ...v.uses.map((u) => partJs[u] || ''), r(vp(v.id, 'js')).trimEnd()].filter(Boolean).join('\n\n');
// Flat arrays and small objects stay on one line so the data reads like a table.
const json = (data) => JSON.stringify(data, null, 2)
  .replace(/\[\n\s+([^\[\]{}]*?)\n\s+\]/g, (m, inner) => `[${inner.split(/,\n\s+/).join(', ')}]`)
  .replace(/\{\n\s+([^\[\]{}]*?)\n\s+\}/g, (m, inner) => `{ ${inner.split(/,\n\s+/).join(', ')} }`);
const card = (id, data) => `<div class="vzb-card" data-vzb="${id}">
<script type="application/json">
${json(data)}
</script>
</div>`;
const tail = (v) => `<script>
(() => {
  'use strict';
${js(v)}
})();
</script>
`;

const PASTE = {
  ko: '<body> 안 원하는 자리에 붙여 넣으면 그려집니다. 데이터는 아래 JSON만 바꾸세요.',
  en: 'Paste anywhere inside <body> and it draws itself. Change only the JSON below ("lang": "en" keeps the card\'s own words in English).',
};

// The English snippet of a card differs from the Korean one only in the header, the token notes and the example data.
function snippet(v, cat, lang = 'ko') {
  const base = lang === 'en' ? SITE : `${SITE}/ko`;
  return `<!-- Vizney Blocks ${VERSION} · ${cat.name} · ${v.name} (${v.id})
     ${base}/cards/${v.id}.html · ${NOTICE}
     ${PASTE[lang]} -->
<style>
${FONT_FACE}
${css(v, lang)}
</style>
${card(v.id, JSON.parse(r(vp(v.id, lang === 'en' ? 'en.json' : 'json'))))}
${tail(v)}`;
}

// meta.json groups the cards by chart type (the chart names of the Vizney chart guide) plus the controls.
const built = cats.map((cat) => ({ ...cat, variants: cat.variants.map((v) => ({ ...v, cat: cat.id, code: snippet(v, cat) })) }));
const enCat = (c) => ({ ...c, ...(EN.cats[c.id] || {}) });
const builtEn = cats.map((cat) => { const c = enCat(cat); return { ...c, variants: cat.variants.map((v) => ({ ...v, ...(EN.cards[v.id] || {}), cat: cat.id, code: snippet(v, c, 'en') })) }; });
// Guard (guard.mjs): self-containment, colors only from tokens, heights, scoping, accessibility hooks, example data,
// meta ↔ files, ids that match the names, card words through tx() and the English files. `node build.mjs --check` runs only this and needs no font.
// Chart cards are 2 units tall (1 unit = 168px) unless listed here with 1 or 1.5; the controls are drawn bare (no head or
// frame) at the height of the control itself.
const TIER = { 'area-brush': 1.5 };
const checked = guard({
  root, cats, parts, partCss, partJs, tokens, tier: TIER, fontFace: FONT_FACE, en: EN,
  snippets: Object.fromEntries(built.flatMap((c) => c.variants.map((v) => [v.id, v.code]))),
  snippetsEn: Object.fromEntries(builtEn.flatMap((c) => c.variants.map((v) => [v.id, v.code]))),
});
console.log(`guard: ${checked} cards pass`);
const stripNotes = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
if (stripNotes(tokensBy.ko) !== stripNotes(tokensBy.en)) throw new Error('src/tokens.en.css: the declarations must match src/tokens.css (only the notes differ)');
if (process.argv.includes('--check')) process.exit(0);
const variants = built.flatMap((cat) => cat.variants);
const isControl = (v) => v.cat === 'control';
const SKILL_CMD = 'npx skills add yehwanhwang/vizney-blocks';

// ---------- Languages ----------
// Everything a page says, in both languages. A locale (L) carries its cards, addresses and strings, and every page part
// takes one. English is the main site: its pages, card code, llms.txt and tokens.css are at / and the Korean ones at /ko/.
// The home page's description, also its meta description.
const GDESC = {
  ko: '움직임으로 더 잘 읽히는 차트와 대시보드 컨트롤입니다. 한도를 넘긴 값, 뒤바뀐 순위처럼 변화를 보여 주기도 하고, 짚을 곳에 눈이 가게 하기도 합니다. 카드 하나가 HTML 조각 하나라서, 직접 붙여 쓰거나 AI에게 건네 화면을 그리게 할 수 있고, 바꿀 것은 JSON 값뿐입니다.',
  en: 'Charts and dashboard controls that read better in motion: some show a change, such as a limit crossed or a rank overtaken, and some draw the eye to where it matters. Each card is one HTML snippet: paste it in yourself or hand it to an AI to build the screen, and change only the JSON.',
};
// Step 3 of "How to use": the shortest page script that redraws a chart from a control (the same pattern as CONNECT below).
// The step cards are narrow (27 characters of code at 1280px), so the lines are broken by hand.
const STEP3 = (note) => `document.addEventListener(
  'vzb-change', (e) =&gt; {
  const src = document
    .querySelector(
      '#spend script');
  const d = JSON.parse(
    src.textContent);
  // ${note}
  d.values =
    totals(e.detail.value);
  src.textContent =
    JSON.stringify(d);
});`;
// v1.16: the same code with its lines left whole, for a step wide enough to hold them (site.css picks one by the width of the step).
const STEP3_ROOMY = (note) => `document.addEventListener('vzb-change', (e) =&gt; {
  const src =
    document.querySelector('#spend script');
  const d = JSON.parse(src.textContent);
  // ${note}
  d.values = totals(e.detail.value);
  src.textContent = JSON.stringify(d);
});`;
const WORDS = {
  ko: {
    html: 'ko', og: 'ko_KR', other: { lang: 'en', label: 'English' },
    skip: '본문으로 건너뛰기', menu: '주 메뉴', more: '더 보기', find: '카드 찾기', found: '찾은 카드',
    footFont: '글꼴 VZ Sans(Spoqa Han Sans Neo 부분 글꼴)', footThanks: '기여', footNav: '바닥글', footBlog: '블로그', footContact: '문의',
    copy: '복사', aiLink: 'AI용 링크', close: '닫기', gTitle: 'Blocks', gDesc: GDESC.ko, sponsor: '후원', aiCopy: 'AI용 링크 복사', toLight: '밝은 바탕으로 보기', gAria: '카드 갤러리', askTitle: '질문으로 고르기', tPrompt: '프롬프트 복사', tCode: '코드 복사', tPromptS: '프롬프트', tCodeS: '코드', codeText: '코드(텍스트)',
    usageTitle: '쓰는 법', usageSub: '설치할 것은 없습니다. 카드 하나가 스타일, 데이터, 스크립트를 모두 담은 HTML 조각입니다.',
    step1: '복사해서 붙이기', step1p: '카드의 <b>코드 복사</b>를 눌러 HTML의 &lt;body&gt; 안 원하는 자리에 붙여 넣습니다.',
    step2: 'JSON만 바꾸기', step2p: '카드 안 JSON의 값만 바꿉니다. 넘친 양, 비중, 순위는 카드가 계산합니다.', step2code: '"limit": 40000000,\n"labels": ["25.11", …],\n"values": [34200000, …]',
    step3: '컨트롤과 잇기', step3p: '컨트롤은 값이 바뀌면 <code>vzb-change</code> 이벤트를 보냅니다. 그 값으로 차트 카드 안 JSON의 글자를 바꾸면 카드가 다시 그려집니다. 아래의 <code>#spend</code>는 차트 카드 코드를 감싼 요소입니다.', step3code: STEP3('고른 값으로 다시 계산'), step3roomy: STEP3_ROOMY('고른 값으로 다시 계산'),
    step4: 'AI에게 맡기기', step4p: '채팅 AI에는 카드의 <b>프롬프트 복사</b>로 규칙과 코드를 함께 붙여 넣습니다. 주소를 열 수 있는 AI에는 llms.txt 주소를 주고, 코딩 에이전트에는 스킬을 설치합니다.', step4code: (base) => `blocks.vizney.com${base}/\n  llms.txt\n\nnpx skills add\n  yehwanhwang/vizney-blocks`,
    fields: '공통 필드와 배치',
    fieldList: [
      ['title', '무엇의 값인지. 차트 카드의 머리에 적습니다.'], ['subtitle', '기간과 기준. 무엇을 언제 기준으로 보는지 적습니다.'],
      ['format', '<code>krw</code> 원 단위 값을 만·억·조로(10만 원 미만은 87,324원처럼 원 단위 그대로), <code>eok</code> 억 단위 값, <code>usd</code> 달러 값을 $745.6K·$1.2M처럼, <code>count</code> 개수(<code>unit</code>에 단위), <code>pct</code> 비율(증감은 %p), <code>days</code> 일수'],
      ['decimals', '숫자의 소수 자릿수. 비우면 카드가 정합니다.'],
      ['better', '<code>up</code>, <code>down</code>, <code>neutral</code>. 늘어난 것과 줄어든 것 가운데 어느 쪽이 좋은지 정합니다.'],
      ['labels', '기간 이름. <code>values</code>와 같은 길이로 적고, 값이 없는 기간은 값을 <code>null</code>로 둡니다.'],
      ['theme', '<code>dark</code>면 Vizney 검정 바탕에 노랑을 첫째 색으로 그립니다. 비우면 흰 바탕에 파랑입니다.'],
      ['lang', '<code>en</code>이면 카드가 직접 적는 문구(초과, 대비, 툴팁)가 영어가 됩니다. 비우면 한국어입니다.'],
      ['label', '컨트롤에서 화면 낭독기가 읽는 이름. 컨트롤은 제목을 그리지 않으므로 꼭 적습니다.'],
      ['name', '컨트롤이 보내는 이벤트의 <code>detail.name</code>. 어느 컨트롤이 바뀌었는지 가릅니다.'],
    ],
    grid: '여러 장을 한 줄에', gridp: '카드는 배치를 맡지 않습니다. 감싸는 요소에 격자를 주면 폭에 맞춰 줄이 바뀝니다. 차트 카드의 폭은 340px 이상으로 두고, 가로로 길게 읽는 차트에는 두 칸이나 전체 폭을 주세요. 지금 있는 차트 카드는 높이가 모두 2단위(336px)라 한 줄에 섞어도 높이가 맞습니다. 컨트롤은 틀이 없으므로 차트 위 필터 줄에 그대로 놓습니다.', gridNote: '차트 카드 여러 장',
    tokensTitle: '내 화면에 맞추기', tokensP: (tokens) => `카드 코드는 고치지 않고 :root의 변수만 적으면, 모든 카드가 그 화면의 색 · 서체 · 모서리를 따릅니다. 움직임과 계산, 키보드 조작은 그대로입니다. 변수마다 바뀌는 곳은 <a href="${tokens}">tokens.css</a>에 있습니다.`,
    fitSteps: ['화면에서 다섯 값을 잽니다: 패널 바탕색, 글자색, 강조색, 서체, 모서리.', '<code>:root</code>에 옮깁니다. 회색 단계와 배지 · 툴팁 색은 바탕 · 글자색에서 따라옵니다. 어두운 화면도 <code>theme</code>은 비웁니다.', '색 바탕 위 컨트롤은 JSON에 <code>"theme": "dark"</code>를 적고, 그 줄의 <code>.vzb-card</code>에 바탕 · 글자색만 적습니다.', '글자 대비가 모자라면 카드가 콘솔에 알립니다. <code>--vzb-font</code>를 바꾸면 밖으로 요청이 나가지 않습니다.'],
    fitMore: '움직임(튀는 정도, 빠르기, 시작 전의 뜸)도 같은 목록의 변수로 바꿉니다. Vizney 검정 바탕은 카드마다 JSON에 <code>"theme": "dark"</code>를 적습니다.',
    notesTitle: '알아 둘 것',
    notes: ['차트 카드는 화면에 보이면 한 번 재생하고 마지막 장면에서 멈춥니다. Sankey Trace만 고르기 전까지 노드를 차례로 짚습니다(`"tour": false`로 끕니다). 움직임이 데이터의 뜻이라 운영체제의 동작 줄이기 설정과 상관없이 재생합니다.', '카드 안 JSON의 글자가 바뀌면 그 카드만 다시 그립니다. 이때는 처음부터 재생하지 않고, Bar Overflow · Bar Unstack · Waterfall Pull의 막대와 Funnel Stretch의 물은 화면에 있던 자리에서 새 자리로 옮겨 가고, Waffle Flip은 달라진 칸만 뒤집히고, Bump Race는 선이 새 순위 자리로, Butterfly Fold는 막대가 새 길이와 줄로, Donut Tick은 조각이 새 크기로, Line Cross는 선이 새 높이로, Heatmap Slice는 막대가 새 길이로, Sankey Trace는 노드와 띠가 새 자리와 폭으로, Heatmap Ripple은 칸의 숫자가 새 값으로, Area Brush는 선이 새 높이로, Treemap Drill은 칸이 새 자리와 크기로, Scatter Spotlight는 점과 추세선이 새 자리로, Gauge Sweep는 호와 목표 눈금이 새 각도로, Box Plot Peek는 상자와 수염이 새 높이로 옮겨 갑니다.', '카드는 HTML에 그대로 붙이는 조각입니다. innerHTML로 넣으면 카드의 스크립트가 실행되지 않습니다.'],
    notesAll: (u) => `카드마다의 규칙과 컨트롤을 잇는 법은 <a href="${u}">llms.txt</a>에 모두 있습니다.`,
    homeTitle: 'Vizney Blocks · 움직임으로 읽는 차트와 대시보드 컨트롤', homeDesc: GDESC.ko,
    // site.js
    js: { copied: '복사됨', linkCopied: '링크 복사됨', promptCopied: '프롬프트 복사됨', toLight: '밝은 바탕으로 보기', toDark: '어두운 바탕으로 보기', sub: '<b>주황 줄</b>의 데이터(JSON)만 바꾸면 됩니다. 나머지는 그대로 둡니다.', blocked: '복사가 막혀 있습니다. 코드를 선택해 두었으니 Ctrl+C(⌘+C)로 복사하세요.', none: '찾는 카드가 없습니다.' },
  },
  en: {
    html: 'en', og: 'en_US', other: { lang: 'ko', label: '한국어' },
    skip: 'Skip to content', menu: 'Main menu', more: 'More', find: 'Find a card', found: 'Cards found',
    footFont: 'Font VZ Sans (a subset of Spoqa Han Sans Neo)', footThanks: 'Contributions', footNav: 'Footer', footBlog: 'Blog', footContact: 'Contact',
    copy: 'Copy', aiLink: 'AI link', close: 'Close', gTitle: 'Blocks', gDesc: GDESC.en, sponsor: 'Sponsor', aiCopy: 'Copy AI link', toLight: 'Show on light', gAria: 'Card gallery', askTitle: 'Start from a question', tPrompt: 'Copy prompt', tCode: 'Copy code', tPromptS: 'Prompt', tCodeS: 'Code', codeText: 'Code (text)',
    usageTitle: 'How to use', usageSub: 'Nothing to install. One card is an HTML snippet that carries its own styles, data and script.',
    step1: 'Copy and paste', step1p: 'Press <b>Copy code</b> on a card and paste it anywhere inside the &lt;body&gt; of your HTML.',
    step2: 'Change only the JSON', step2p: 'Edit the values in the card’s JSON. The card computes the amount over the limit, the shares and the ranks.', step2code: '"limit": 40000,\n"labels": ["Nov \'25", …],\n"values": [34200, …]',
    step3: 'Connect a control', step3p: 'A control sends a <code>vzb-change</code> event when its value changes. Rewrite the JSON text inside a chart card from that value and the card draws again. <code>#spend</code> below is an element wrapped around the chart card code.', step3code: STEP3('from the picked values'), step3roomy: STEP3_ROOMY('from the picked values'),
    step4: 'Hand it to an AI', step4p: 'Paste a card’s <b>Copy prompt</b> (rules and code together) into a chat AI. Give llms.txt to an AI that can open addresses, and install the skill in a coding agent.', step4code: (base) => `blocks.vizney.com${base}/\n  llms.txt\n\nnpx skills add\n  yehwanhwang/vizney-blocks`,
    fields: 'Common fields and layout',
    fieldList: [
      ['title', 'What the values are; the head of a chart card.'], ['subtitle', 'The period and the basis: what is measured, and as of when.'],
      ['format', '<code>usd</code> dollar amounts, shortened to $745.6K · $1.2M; <code>count</code> a count (its unit in <code>unit</code>); <code>pct</code> a percentage (changes in pp); <code>days</code> a number of days; <code>eok</code> and <code>krw</code> are Korean won notations (<code>krw</code> writes amounts under 100,000 won in full)'],
      ['decimals', 'Decimal places of the numbers. Left empty, the card decides.'],
      ['better', '<code>up</code>, <code>down</code>, <code>neutral</code>. Says whether more or less is the good direction.'],
      ['labels', 'Period names, the same length as <code>values</code>; use <code>null</code> as the value of a period without one.'],
      ['theme', '<code>dark</code> draws the card on Vizney black with yellow as the first color. Empty is white with blue.'],
      ['lang', '<code>en</code> makes the words the card prints itself English (over, vs, tooltips). Omit it for Korean.'],
      ['label', 'On a control, the name screen readers read. A control draws no title, so always write it.'],
      ['name', 'The <code>detail.name</code> of the events a control sends; it tells which control changed.'],
    ],
    grid: 'Several cards in a row', gridp: 'Cards do not lay themselves out. Give the wrapper a grid and the rows wrap to the width. Keep a chart card at least 340px wide, and give a chart that reads along a long axis two columns or the full width. Every chart card is now 2 units tall (336px), so a mixed row lines up. The controls have no frame, so put them as they are in a filter bar above the charts.', gridNote: 'several chart cards',
    tokensTitle: 'Match your screen', tokensP: (tokens) => `Leave the card code as it is and set :root variables, and every card takes the colors, type and corners of your screen. Motion, the numbers and keyboard use stay. What each variable paints is in <a href="${tokens}">tokens.css</a>.`,
    fitSteps: ['Measure five values on your screen: panel background, text color, accent, type and corners.', 'Put them on <code>:root</code>. The gray steps and the badge and tooltip colors follow the background and text. Leave <code>theme</code> empty, even on a dark screen.', 'For controls on a colored bar, write <code>"theme": "dark"</code> in their JSON and set only the background and text colors on that bar’s <code>.vzb-card</code>.', 'If text contrast falls short, the card says so in the console. With <code>--vzb-font</code> changed, nothing is requested from outside.'],
    fitMore: 'The motion (bounce, speed, the wait before a card starts) is set the same way, with variables in the same list. For Vizney’s black background, write <code>"theme": "dark"</code> in each card’s JSON.',
    notesTitle: 'Good to know',
    notes: ['A chart card plays once when it comes into view and stops on its last frame. Only Sankey Trace keeps pointing at its nodes in turn until the viewer picks one (`"tour": false` turns that off). The motion carries the data, so it plays whatever the reduced-motion setting of the system.', 'When the JSON text inside a card changes, only that card draws again, without playing from the start. The bars of Bar Overflow, Bar Unstack and Waterfall Pull and the water of Funnel Stretch move from where they are on screen to where the new values put them, in Waffle Flip only the cells that changed flip, in Bump Race the lines move to their new ranks, in Butterfly Fold the bars move to their new lengths and rows, in Donut Tick the slices move to their new sizes, in Line Cross the lines move to their new heights, in Heatmap Slice the bars move to their new lengths, in Sankey Trace the nodes and bands move to their new positions and widths, in Heatmap Ripple the numbers in the cells move to their new values, in Area Brush the line moves to its new heights, in Treemap Drill the tiles move to their new places and sizes, in Scatter Spotlight the dots and the trend line move to their new places, in Gauge Sweep the arc and the goal tick move to their new angles, and in Box Plot Peek the boxes and whiskers move to their new heights.', 'A card is a snippet pasted into the HTML as it is. Inserted with innerHTML, its script does not run.'],
    notesAll: (u) => `Every card’s rules and how to connect the controls are in <a href="${u}">llms.txt</a>.`,
    homeTitle: 'Vizney Blocks · Charts in motion and dashboard controls', homeDesc: GDESC.en,
    js: { copied: 'Copied', linkCopied: 'Link copied', promptCopied: 'Prompt copied', toLight: 'Show on light', toDark: 'Show on dark', sub: 'Change only the data (JSON) on the <b>orange lines</b>. Leave the rest as it is.', blocked: 'Copying is blocked here. The code is selected; press Ctrl+C (⌘+C) to copy it.', none: 'No card found.' },
  },
};
const locale = (lang) => {
  const base = lang === 'en' ? '' : '/ko';
  const cs = lang === 'en' ? builtEn : built;
  const vs = cs.flatMap((c) => c.variants);
  return {
    lang, base, cats: cs, variants: vs, charts: vs.filter((v) => !isControl(v)), controls: vs.filter(isControl), guide: GUIDE[lang], blog: BLOG[lang], t: WORDS[lang],
    byId: Object.fromEntries(vs.map((v) => [v.id, v])),
    cat: Object.fromEntries(cs.map((c) => [c.id, c])),
    llms: `${base}/llms.txt`, tokens: `${base}/tokens.css`,
  };
};
const KO = locale('ko'), ENL = locale('en');
const LOCALES = [ENL, KO];

// ---------- Page parts ----------
// Every part takes the locale L (cards, strings, addresses).
// The Vizney logo of the blog header (vizney_logo_w_v2.png, white, with the image's own padding), 3x of its 40px height.
const LOGO = readFileSync(join(root, 'page/vizney-logo.png'));
const FAVICON_V = createHash('sha1').update(readFileSync(join(root, 'page/favicon.png'))).digest('hex').slice(0, 10);
const LOGO_SRC = `/assets/vizney-logo.png?v=${createHash('sha1').update(LOGO).digest('hex').slice(0, 10)}`;
const siteMode = (L) => ({ logo: LOGO_SRC, file: (p) => `/${p}`, llms: L.llms, tokens: L.tokens });
// Card heights in units of 168px: a chart card is 2 units unless TIER says 1 or 1.5, and a control is 0 (bare, the height of the control).
const tierOf = (v) => (isControl(v) ? 0 : v.id in TIER ? TIER[v.id] : 2);
const tierPx = (v) => Math.round(tierOf(v) * 168);

const h = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (s) => String(s).replace(/`/g, '');
// Matching a page (v0.81): only :root variables change the look; motion, the numbers, the keyboard and the screen-reader text stay.
// One per language; rendered in llms.txt and the skill after CONNECT, and in short on the home page.
const FIT_CODE = {
  ko: `<style>
  :root {
    --vzb-card: #ffffff;        /* 바탕 */
    --vzb-ink: #17153a;         /* 글자. 회색 단계가 따라온다 */
    --vzb-primary: #4338ca;     /* 강조 */
    --vzb-font: 'Inter', sans-serif;
    --vzb-title-font: 'IBM Plex Mono', monospace;
    --vzb-title-case: uppercase;
    --vzb-radius: 0;            /* 카드 · 떠 있는 창 */
    --vzb-radius-control: 0;    /* 칩 · 단추 · 입력칸 · 손잡이 */
    --vzb-radius-mark: 0;       /* 막대 끝 · 와플 칸 · 말풍선 */
  }
  /* 인디고 필터 줄 위의 컨트롤: 그 컨트롤의 JSON은 "theme": "dark" */
  .filters .vzb-card { --vzb-card: #2a2670; --vzb-ink: #ffffff; }
</style>`,
  en: `<style>
  :root {
    --vzb-card: #ffffff;        /* background */
    --vzb-ink: #17153a;         /* text; the gray steps follow */
    --vzb-primary: #4338ca;     /* accent */
    --vzb-font: 'Inter', sans-serif;
    --vzb-title-font: 'IBM Plex Mono', monospace;
    --vzb-title-case: uppercase;
    --vzb-radius: 0;            /* card, floating parts */
    --vzb-radius-control: 0;    /* chips, buttons, inputs, thumbs */
    --vzb-radius-mark: 0;       /* bar ends, waffle cells, bubbles */
  }
  /* controls on an indigo filter bar: their JSON has "theme": "dark" */
  .filters .vzb-card { --vzb-card: #2a2670; --vzb-ink: #ffffff; }
</style>`,
};
const FIT = {
  ko: {
    title: '내 화면에 맞추기',
    intro: `카드 코드는 고치지 않고 :root의 --vzb-* 변수만 적어, 블록이 놓인 화면의 서식을 따르게 한다. 움직임 · 계산 · 키보드 조작 · 낭독 문구는 그대로이고 생김새(색 · 서체 · 모서리 · 그림자)만 바뀐다. 변수마다 칠하는 곳은 ${SITE}/ko/tokens.css 에 있다.`,
    list: [
      '화면에서 다섯 값을 잰다: 패널(카드) 바탕색, 본문 글자색, 강조색, 서체(본문과 제목), 모서리(카드 · 단추 · 막대 같은 작은 표시). 브라우저 개발자 도구의 계산된 스타일(background-color, color, font-family, border-radius)에서 읽는다.',
      '`:root`에 옮긴다: 바탕 `--vzb-card`, 글자 `--vzb-ink`, 강조 `--vzb-primary`, 서체 `--vzb-font`(제목이 다르면 `--vzb-title-font`), 모서리 `--vzb-radius`(카드 · 떠 있는 창) · `--vzb-radius-control`(칩 · 단추 · 입력칸 · 손잡이) · `--vzb-radius-mark`(막대 끝 · 와플 칸 · 말풍선 · 범례 견본). 각진 화면이면 셋 다 0이다.',
      '회색 단계(`--vzb-ink-2` · `--vzb-muted` · `--vzb-grid` · `--vzb-track` · `--vzb-other` · `--vzb-base`), 배지의 바탕과 글자, 툴팁 색은 바탕 · 글자 · 뜻 색을 섞어 만들어지므로 적지 않아도 따라온다. 화면과 다르게 보이는 것만 따로 적는다.',
      '필요하면 더한다: 테두리와 그림자(`--vzb-edge` · `--vzb-shadow`, 떠 있는 창은 `--vzb-shadow-float`), 제목 · 부제의 크기 · 굵기 · 대소문자 · 자간(`--vzb-title-size` · `-weight` · `-case` · `-tracking`, `--vzb-sub-*`), 증감 색(`--vzb-good` · `--vzb-bad`, 증감만 칠한다), 주의 색(`--vzb-alert`, 한도 초과 · 입력 오류), 포커스 링(`--vzb-focus`, 강조색이 바탕과 비슷할 때).',
      '어두운 화면이어도 theme은 비우고 `:root`에 어두운 바탕과 밝은 글자를 적는다. `"theme": "dark"`는 Vizney 검정 바탕을 고르는 값이라, 카드 안에서 같은 변수를 다시 정해 `:root` 값을 가린다.',
      '색 바탕 위의 컨트롤(인디고 필터 줄 등)은 그 컨트롤의 JSON에 `"theme": "dark"`를 적고, 그 줄의 `.vzb-card`에 바탕(`--vzb-card`, 그 줄의 색)과 글자(`--vzb-ink`), 필요하면 강조(`--vzb-primary`)만 적는다. 회색 단계는 그 두 색에서 따라온다.',
      '바뀌지 않는 것: 조작부 크기(40 · 44 · 32px, 손잡이 20px)와 글자 크기 단계는 변수로 열지 않는다. 제목 · 부제는 12px 밑으로 내려가지 않는다. 작은 견본(범례 · 체크 상자 · 개수 배지)은 적은 모서리가 커도 제 기본값보다 둥글게 그리지 않고, 와플 칸은 짧은 변의 1/4을 넘기지 않는다.',
      '확인: 바꾼 색으로 글자 대비가 4.5:1, 포커스 링이 3:1에 못 미치면 카드가 콘솔에 `Vizney Blocks: low contrast …` 한 줄로 알린다. 알린 변수를 고친다. `--vzb-font`를 바꾸면 카드는 밖으로 아무것도 요청하지 않는다(기본 글꼴일 때만 jsDelivr에서 Spoqa Han Sans Neo 파일을 받는다).',
    ],
    code: FIT_CODE.ko,
  },
  en: {
    title: 'Match your screen',
    intro: `Leave the card code as it is and set only --vzb-* variables on :root, so the blocks take the look of the screen they sit on. Motion, the numbers, keyboard use and the screen-reader text stay; only the look (colors, type, corners, shadows) changes. What each variable paints is in ${SITE}/tokens.css.`,
    list: [
      'Measure five values on the screen: the panel (card) background, the body text color, the accent, the type (body and titles), and the corners (cards, buttons, small marks such as bars). Read them from the computed styles in the browser dev tools (background-color, color, font-family, border-radius).',
      'Put them on `:root`: background `--vzb-card`, text `--vzb-ink`, accent `--vzb-primary`, type `--vzb-font` (and `--vzb-title-font` if titles differ), corners `--vzb-radius` (cards, floating parts) · `--vzb-radius-control` (chips, buttons, inputs, thumbs) · `--vzb-radius-mark` (bar ends, waffle cells, bubbles, legend keys). A square screen sets all three to 0.',
      'The gray steps (`--vzb-ink-2` · `--vzb-muted` · `--vzb-grid` · `--vzb-track` · `--vzb-other` · `--vzb-base`), badge backgrounds and text, and the tooltip colors are mixed from the background, the text and the meaning colors, so they follow without being set. Set only what still looks off.',
      'Add what you need: borders and shadows (`--vzb-edge` · `--vzb-shadow`, `--vzb-shadow-float` for floating parts), title and subtitle size, weight, case and letter-spacing (`--vzb-title-size` · `-weight` · `-case` · `-tracking`, `--vzb-sub-*`), change colors (`--vzb-good` · `--vzb-bad`, which paint changes only), the warning color (`--vzb-alert`: over a limit, a wrong input) and the focus ring (`--vzb-focus`, when the accent is close to the background).',
      'Even on a dark screen leave theme empty and set a dark background and light text on `:root`. `"theme": "dark"` picks the Vizney black background, so the card sets the same variables again inside itself and hides the `:root` values.',
      'For controls on a colored bar (an indigo filter bar), write `"theme": "dark"` in their JSON and set on that bar\'s `.vzb-card` only the background (`--vzb-card`, the bar\'s color), the text (`--vzb-ink`) and, if needed, the accent (`--vzb-primary`). The gray steps follow those two.',
      'What does not change: control sizes (40 · 44 · 32px, the 20px thumb) and the text size steps are not variables. Titles and subtitles never go under 12px. Small keys (legend keys, check boxes, count badges) are never drawn rounder than their own default, and waffle cells never past a quarter of their shorter side, however large the corner you set.',
      'Check: when a color you set leaves text under 4.5:1 or the focus ring under 3:1 against its background, the card says so in one console line, `Vizney Blocks: low contrast …`. Fix the variable it names. With `--vzb-font` changed the card requests nothing from outside (only the default font fetches the Spoqa Han Sans Neo files from jsDelivr).',
    ],
    code: FIT_CODE.en,
  },
};
const esc = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const ext = (href) => `href="${href}" target="_blank" rel="noopener"`;

const IC = {
  search: '<svg class="ic" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>',
  sun: '<svg class="ic ic-sun" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/></svg>',
  moon: '<svg class="ic ic-moon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1z"/></svg>',
  copy: '<svg class="ic" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="4.5" y="4.5" width="7.5" height="7.5" rx="1.5"/><path d="M9.5 4.5V3A1 1 0 0 0 8.5 2H3A1 1 0 0 0 2 3v5.5a1 1 0 0 0 1 1h1.5"/></svg>',
  prompt: '<svg class="ic" width="16" height="16" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 3.5A1.5 1.5 0 0 1 3.5 2h7A1.5 1.5 0 0 1 12 3.5v5A1.5 1.5 0 0 1 10.5 10H6.5L4 12v-2h-.5A1.5 1.5 0 0 1 2 8.5zM4.5 5h5M4.5 7h3"/></svg>',
  link: '<svg class="ic" width="16" height="16" viewBox="0 0 14 14" aria-hidden="true"><path d="M6 8a2.5 2.5 0 0 0 3.5 0l2-2A2.5 2.5 0 0 0 8 2.5l-.5.5M8 6a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 6 11.5l.5-.5"/></svg>',
  down: '<svg class="ic" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5L6 7.5l3-3"/></svg>',
};

// The header is the Vizney blog header (kr.vizney.com · www.vizney.com, Ghost Casper with the Stacked navigation), the
// common header of every Vizney site: Blocks and Styles use the same values, measured on the blog. 768px and up: two rows
// (80px with the globe and search on the left and the logo in the middle, a 1px rule, 56px with the menu); 767px and down:
// one 64px row (logo, globe, search, burger) and a full-screen menu. Only Vizney links in it, in the same tab.
const VIZNEY_NAV = {
  ko: { home: 'https://kr.vizney.com/', items: [['Trends', 'https://kr.vizney.com/trends/'], ['Chart Guide', 'https://kr.vizney.com/chart-guide/'], ['Blocks', 'https://blocks.vizney.com/ko/', true], ['Styles', 'https://styles.vizney.com/?lang=ko'], ['Tips & Tricks', 'https://kr.vizney.com/tips/'], ['Knowledge Base', 'https://kr.vizney.com/kb/'], ['Contact', 'https://kr.vizney.com/contact-us/']], other: 'Switch to English', otherLang: 'en' },
  en: { home: 'https://www.vizney.com/', items: [['Trends', 'https://www.vizney.com/trends/'], ['Chart Guide', 'https://www.vizney.com/chart-guide/'], ['Blocks', 'https://blocks.vizney.com/', true], ['Styles', 'https://styles.vizney.com/'], ['Tips & Tricks', 'https://www.vizney.com/tips/'], ['Knowledge Base', 'https://www.vizney.com/kb/'], ['Contact', 'https://www.vizney.com/contact-us/']], other: '한글로 보기', otherLang: 'ko' },
};
// The blog's icons: the globe of its language switch, the search of Ghost (20px, stroke 2) and Ghost's "more" dots.
const GLOBE = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>';
const LOUPE = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>';
const DOTS = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="currentColor" width="24" height="24" aria-hidden="true"><circle cx="8" cy="16" r="2.667"/><circle cx="16" cy="16" r="2.667"/><circle cx="24" cy="16" r="2.667"/></svg>';
// alt: the same page in the other language (the globe); the 404 page has none and links the English home page.
const header = (m, L, alt) => {
  const N = VIZNEY_NAV[L.lang];
  return `<header class="vz-head" id="top">
<div class="vz-in">
<div class="vz-tools"><a class="vz-icon vz-globe" href="${alt || `${SITE}/`}" hreflang="${N.otherLang}" title="${N.other}" aria-label="${N.other}">${GLOBE}</a><button class="vz-icon vz-search" type="button" aria-label="${L.t.find}" aria-haspopup="dialog" aria-controls="q-dlg">${LOUPE}</button></div>
<a class="vz-logo" href="${N.home}"><img src="${m.logo}" alt="Vizney" width="106" height="40"></a>
<button class="vz-burger" type="button" aria-label="${L.t.menu}" aria-expanded="false" aria-controls="vz-menu"></button>
<nav class="vz-menu" id="vz-menu" aria-label="Vizney"><ul class="vz-nav">
${N.items.map(([t, href, here]) => `<li><a href="${href}"${here ? ' aria-current="true"' : ''}>${h(t)}</a></li>`).join('\n')}
<li class="vz-more" hidden><button type="button" aria-label="${L.t.more}" aria-expanded="false" aria-controls="vz-drop">${DOTS}</button><ul class="vz-drop" id="vz-drop"></ul></li>
</ul></nav>
</div>
</header>
<dialog class="qdlg" id="q-dlg" aria-label="${L.t.find}">
<div class="search">${IC.search}<label class="sr" for="q">${L.t.find}</label><input id="q" type="search" placeholder="${L.t.find}" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="q-pop"><kbd aria-hidden="true">⌘K</kbd></div>
<ul class="search-pop" id="q-pop" role="listbox" aria-label="${L.t.found}" hidden></ul>
</dialog>`;
};

const footer = (m, L) => `<footer class="foot">
<div class="wrap foot-in">
<nav aria-label="${L.t.footNav}"><a ${ext(L.blog)}>${L.t.footBlog}</a><a ${ext(STYLES)}>Vizney Styles</a><a href="${m.llms}">llms.txt</a><a ${ext(REPO)}>GitHub</a>${SPONSOR ? `<a ${ext(SPONSOR)}>${L.t.sponsor}</a>` : ''}<a ${ext(`${L.blog}contact-us/`)}>${L.t.footContact}</a></nav>
<span>Vizney Blocks ${VERSION} · © 2026 <a ${ext(L.blog)}>Vizney</a> · MIT License</span>
<span>${L.t.footFont} · <a href="${m.file('OFL.txt')}">SIL Open Font License</a></span>
${CONTRIBUTORS.length ? `<span>${L.t.footThanks} · ${CONTRIBUTORS.map((id) => `<a ${ext(`https://github.com/${id}`)}>@${id}</a>`).join(' ')}</span>
` : ''}
</div>
</footer>`;

const dialog = (L) => `<dialog class="dlg" id="dlg" aria-labelledby="dlg-title" aria-describedby="dlg-sub">
<div class="dlg-hd">
<div><h2 id="dlg-title"></h2><p id="dlg-sub"></p></div>
<div class="acts"><button type="button" class="btn is-primary" data-act="dlg-copy">${IC.copy}${L.t.copy}</button><button type="button" class="btn" data-act="dlg-link">${IC.link}${L.t.aiLink}</button><button type="button" class="btn" data-act="dlg-close">${L.t.close}</button></div>
</div>
<pre class="code" id="dlg-code" tabindex="0"></pre>
</dialog>
<p class="sr" id="say" aria-live="polite"></p>`;

const skip = (L) => `<a class="skip" href="#main">${L.t.skip}</a>`;

// Home (v0.45, v0.49): the title area of a Vizney blog category page (title and description, sized from the blog), then a
// gallery of blocks. Each tile holds the live card as it is copied (its head shows the title of the example data); under it
// come the block name with the light/dark switch on its right (v0.53) and two copy buttons, so a button always belongs to the
// block above it. Every tile has the height of a 2-unit card, and a lower block sits in the middle of it.
// v0.52: the controls are drawn bare (no head, no frame) in the middle of the tile, like the units of a motion gallery.
// v0.49: the gallery is built one block at a time. v0.56: the gallery is the whole list; a card that is not here does not exist.
// Blocks that move (data-vzb-loop) replay on the first screen instead of stopping at the end.
const GALLERY = ['bar-overflow', 'waffle-flip', 'bump-race', 'waterfall-pull', 'funnel-stretch', 'butterfly-fold', 'date-picker', 'range-slider', 'filter-chips', 'select-menu', 'download-button', 'donut-tick', 'line-cross', 'segment-toggle', 'heatmap-slice', 'bar-unstack', 'sankey-trace', 'heatmap-ripple', 'area-brush', 'treemap-drill', 'scatter-spotlight', 'gauge-sweep', 'box-plot-peek', 'period-stepper', 'toggle-switch'];
const LOOP = new Set(GALLERY);
// v0.53: tile widths follow the block. On the 3-column gallery a chart that reads along a long axis (13 months, a 5 × 20 waffle)
// takes 2 columns; a chart that reads better compact (a donut, a single figure) and every control take 1. The tiles are laid out
// so that rows alternate 2 + 1 and 1 + 2. A wide block left without a partner sits alone; narrow blocks left over go three to a row.
const SPAN = { 'bar-overflow': 2, 'waffle-flip': 2, 'bump-race': 2, 'waterfall-pull': 2, 'funnel-stretch': 2, 'butterfly-fold': 2, 'line-cross': 2, 'heatmap-slice': 2, 'bar-unstack': 2, 'sankey-trace': 3, 'heatmap-ripple': 2, 'treemap-drill': 2, 'scatter-spotlight': 2, 'box-plot-peek': 2 };
const wideOf = (id) => SPAN[id] === 2, fullOf = (id) => SPAN[id] === 3;
// v1.12: Start from a question. Above the gallery, the questions a dashboard reader asks, each with the chart card that answers
// it; pressing one goes to that tile. The wording is the same as Vizney's chart picker (Vizney project): when a question changes
// here, tell the Vizney project. Only chart cards, and every id must be in GALLERY.
const ASK = [
  ['funnel-stretch', 'Where do we lose people on the way?', '어느 단계에서 사람이 빠지나요?'],
  ['bump-race', 'Who climbed and who fell?', '누가 오르고 누가 내려갔나요?'],
  ['waterfall-pull', 'What moved the number from start to end?', '처음부터 끝까지 무엇이 숫자를 바꿨나요?'],
  ['waffle-flip', 'How much did our share change?', '우리 비중은 얼마나 달라졌나요?'],
  ['gauge-sweep', 'Will we reach the goal at this pace?', '지금 속도로 목표에 닿을까요?'],
  ['scatter-spotlight', 'Which ones are off the trend?', '추세에서 벗어난 것은 어디인가요?'],
  ['line-cross', 'When did one overtake the other?', '언제 순서가 뒤집혔나요?'],
  ['bar-overflow', 'Did we go over the limit?', '한도를 넘었나요?'],
];
if (ASK.some(([id]) => !GALLERY.includes(id))) throw new Error('build.mjs: every card in ASK must be in GALLERY');
// A block that spans the whole row (3) sits in a row of its own, right after the row that holds the block listed before it.
const ORDER = (() => {
  const list = GALLERY.filter((id) => !fullOf(id)), wide = list.filter(wideOf), narrow = list.filter((id) => !wideOf(id)), rows = [];
  for (let r = 0; wide.length || narrow.length; r++) {
    if (wide.length && narrow.length) rows.push(r % 2 ? [narrow.shift(), wide.shift()] : [wide.shift(), narrow.shift()]);
    else if (wide.length) rows.push([wide.shift()]);
    else rows.push(narrow.splice(0, 3));
  }
  GALLERY.forEach((id, k) => {
    if (!fullOf(id)) return;
    const prev = GALLERY.slice(0, k).reverse().find((x) => !fullOf(x));
    rows.splice(prev ? rows.findIndex((row) => row.includes(prev)) + 1 : 0, 0, [id]);
  });
  return rows.flat();
})();
// The title area: the title and the description at the left, two buttons at the right (laid out as on Vizney Styles).
// v1.14: Copy AI link is the yellow one and copies the address of llms.txt (without scripts it is a plain link to that file);
// How to use goes down to the usage section. Sponsor moved to the footer: the first yellow button on the page should be the thing
// a visitor came to do. SPONSOR may be left empty: then the footer has no Sponsor link.
const SPONSOR = 'https://github.com/sponsors/yehwanhwang';
const galleryHead = (L) => `<section class="wrap ghead" aria-labelledby="ghead-title">
<div class="ghead-copy">
<h1 id="ghead-title">${L.t.gTitle}</h1>
<p>${L.t.gDesc}</p>
</div>
<div class="ghead-acts">
<a class="btn is-primary is-lg" href="${L.base}/llms.txt" data-act="copy-llms">${L.t.aiCopy}</a>
<a class="btn is-lg" href="#usage">${L.t.usageTitle}</a>
</div>
</section>`;
const askRow = (L) => `<section class="wrap ask" aria-labelledby="ask-title">
<h2 id="ask-title">${L.t.askTitle}</h2>
<ul class="ask-list">
${ASK.map(([id, en, ko]) => `<li><a href="#${id}" data-ask="${id}"><span class="ask-q">${h(L.lang === 'en' ? en : ko)}</span><span class="ask-n">${h(L.byId[id].name)}</span></a></li>`).join('\n')}
</ul>
</section>`;
// v1.13: in one column (720px and narrower) a tile has no neighbor to line up with, so a control that opens nothing downward
// gets a short frame (240px, site.css .is-short) instead of 424px of empty black. Date Picker and Select Menu open a calendar or
// a list below the button and keep the full frame.
const DROPS = new Set(['date-picker', 'select-menu']);
const gallery = (m, L) => `<section class="wrap gal" id="cards" aria-label="${L.t.gAria}">
<ul class="gal-grid">
${ORDER.map((id) => {
    const v = L.byId[id];
    return `<li class="gt is-dark${tierOf(v) === 0 ? ` is-bare${DROPS.has(id) ? '' : ' is-short'}` : ''}${wideOf(id) ? ' is-wide' : ''}${fullOf(id) ? ' is-wide is-full' : ''}" id="${id}" data-gal="${id}" aria-labelledby="gt-${id}">
<div class="gt-box"><div class="gt-in">
<div class="gt-pv" data-mount="${id}"${LOOP.has(id) ? ' data-vzb-loop' : ''} style="min-height:${tierPx(v)}px"></div>
</div></div>
<div class="gt-meta"><span class="gt-name" id="gt-${id}">${h(v.name)}</span><button type="button" class="gt-theme" data-act="theme" data-id="${id}" aria-label="${L.t.toLight}" title="${L.t.toLight}">${IC.sun}${IC.moon}</button></div>
<div class="gt-acts"><button type="button" class="btn" data-act="copy-prompt" data-id="${id}" aria-label="${h(v.name)} ${L.t.tPrompt}" title="${L.t.tPrompt}">${IC.copy}<span>${L.t.tPromptS}</span></button><button type="button" class="btn" data-act="copy-code" data-id="${id}" aria-label="${h(v.name)} ${L.t.tCode}" title="${L.t.tCode}">${IC.copy}<span>${L.t.tCodeS}</span></button></div>
</li>`;
  }).join('\n')}
</ul>
</section>`;
if (GALLERY.length !== variants.length || GALLERY.some((id) => !KO.byId[id])) throw new Error('build.mjs: GALLERY must list every card in meta.json, and only those');

// How to use, under the gallery: four steps, then the common fields with layout, colors and a few things to know.
const usage = (m, L) => `<section class="wrap sec" id="usage" aria-labelledby="usage-title">
<div class="sec-hd"><div><h2 id="usage-title">${L.t.usageTitle}</h2><p>${L.t.usageSub}</p></div></div>
<ol class="steps">
<li class="step"><span class="num" aria-hidden="true">1</span><h3>${L.t.step1}</h3><p>${L.t.step1p}</p><pre class="snip">&lt;div class="vzb-card"
  data-vzb="${GALLERY[0]}"&gt;
  …
&lt;/div&gt;</pre></li>
<li class="step"><span class="num" aria-hidden="true">2</span><h3>${L.t.step2}</h3><p>${L.t.step2p}</p><pre class="snip">${L.t.step2code}</pre></li>
<li class="step"><span class="num" aria-hidden="true">3</span><h3>${L.t.step3}</h3><p>${L.t.step3p}</p><pre class="snip is-roomy">${L.t.step3roomy}</pre><pre class="snip is-tight">${L.t.step3code}</pre></li>
<li class="step"><span class="num" aria-hidden="true">4</span><h3>${L.t.step4}</h3><p>${L.t.step4p}</p><pre class="snip">${L.t.step4code(L.base)}</pre></li>
</ol>
<details class="fields">
<summary>${L.t.fields}${IC.down}</summary>
<div class="fields-in">
<dl>
${L.t.fieldList.map(([k, v]) => `<dt><code>${k}</code></dt><dd>${v}</dd>`).join('\n')}
</dl>
<div>
<h3>${L.t.grid}</h3>
<p>${L.t.gridp}</p>
<pre class="snip">&lt;div style="display:grid;
  grid-template-columns:
    repeat(auto-fit,
      minmax(min(100%, 340px), 1fr));
  gap:16px;"&gt;
  &lt;!-- ${L.t.gridNote} --&gt;
&lt;/div&gt;</pre>
<h3 class="fields-sub">${L.t.tokensTitle}</h3>
<p>${L.t.tokensP(m.tokens)}</p>
<ol class="fields-rules">
${L.t.fitSteps.map((x) => `<li>${x}</li>`).join('\n')}
</ol>
<pre class="snip">${FIT[L.lang].code.replace(/^<style>\n|\n<\/style>$/g, '').replace(/^  /gm, '')}</pre>
<p>${L.t.fitMore}</p>
<h3 class="fields-sub">${L.t.notesTitle}</h3>
<ul class="fields-rules">
${L.t.notes.map((x) => `<li>${x}</li>`).join('\n')}
</ul>
<p>${L.t.notesAll(`${SITE}${L.base}/llms.txt`)}</p>
</div>
</div>
</details>
</section>`;

// Copy prompt (v0.44): what a chat AI that cannot open links needs to draw with one card, in one paste. The head below goes in
// front of the card code: the request with a place for the user's content, how to use the card, when to use it and its rules
// (meta.json, as on the card), and the fields (the keys of the example JSON; common fields carry a short note). site.js adds the
// card code as it is shown on the tile, so the background picked there (theme) is kept.
const FIELD_NOTE = {
  ko: {
    title: '무엇의 값인지', subtitle: '기간과 기준', format: 'krw 원 단위 숫자 · eok 억 단위 숫자 · usd 달러 금액 · count 개수(단위는 unit) · pct 퍼센트 숫자(3.4는 3.4%) · days 일수',
    unit: 'count의 단위', decimals: '소수 자릿수. 비우면 카드가 정함', better: 'up · down · neutral, 어느 쪽이 좋은지',
    labels: '기간 이름. 값과 같은 길이로 적고, 값이 없는 기간의 값은 null', lang: 'en이면 카드가 직접 적는 문구가 영어. 비우면 한국어',
  },
  en: {
    title: 'what the values are', subtitle: 'the period and the basis', format: 'usd dollar amounts · count a count (its unit in unit) · pct a percentage (3.4 is 3.4%) · days a number of days · eok and krw are Korean won notations',
    unit: 'the unit of a count', decimals: 'decimal places; empty lets the card decide', better: 'up · down · neutral: which direction is good',
    labels: 'period names, the same length as the values; null for a period without a value', lang: 'en: the words the card prints itself in English; empty is Korean',
  },
};
// Cards whose fields mean something other than the common note.
const FIELD_OVERRIDE = {
  'bar-overflow': {
    ko: { title: '무엇의 값인지(예: 월별 광고비)', subtitle: '기간과 한도의 기준(예: 2025년 11월–2026년 11월, 월 예산 4,000만 원 대비)', limit: '모든 기간에 같은 한도(숫자 하나)', limitLabel: '한도선의 이름(예: 예산 · 처리 용량). 비우면 한도', labels: '기간 이름. 월별 추이는 13개월', values: '기간마다의 값(labels와 같은 개수)' },
    en: { title: 'what the values are (e.g. Monthly Ad Spend)', subtitle: 'the period and the basis of the limit (e.g. Nov 2025 – Nov 2026, against a $40K monthly budget)', limit: 'one limit for every period (a single number)', limitLabel: 'the name of the line (e.g. Budget, Capacity); Limit when empty', labels: 'the period names; 13 months for a monthly trend', values: 'the value of each period (as many as labels)' },
  },
  'waffle-flip': {
    ko: { title: '무엇의 비중인지(예: 시장 점유율)', subtitle: '기준과 두 기간(예: 판매 대수 기준, 2025년 → 2026년)', periods: '[앞 기간, 뒤 기간]의 이름. 하나만 적으면 그 기간의 칸만 그린다', focus: '짚을 항목의 이름. 비우면 첫 항목', items: '항목 2~4개. 항목마다 name과 values([앞 기간 값, 뒤 기간 값], 비중이 아니라 원래 값)' },
    en: { title: 'what the shares are of (e.g. Market Share)', subtitle: 'the basis and the two periods (e.g. by units sold, 2025 → 2026)', periods: 'the names of [the earlier period, the later period]; with one, the card draws that period only', focus: 'the name of the item to point at; the first item when empty', items: '2 to 4 items, each with name and values ([earlier value, later value], raw values, not shares)' },
  },
  'bump-race': {
    ko: { title: '무엇의 순위인지(예: 판매 순위)', subtitle: '순위의 기준과 기간(예: 월별 판매 수량 순위, 2025년 11월 – 2026년 11월)', labels: '기간 이름. 월별 추이는 13개월', focus: '짚을 항목의 이름. 비우면 첫 항목', items: '항목 2~8개. 항목마다 name과 values(기간마다의 값, labels와 같은 개수. 값이 없는 기간은 null)', better: 'up(비우면, 큰 값이 1위) · down(작은 값이 1위)' },
    en: { title: 'what is ranked (e.g. Top Sellers)', subtitle: 'the basis of the rank and the period (e.g. monthly rank by units sold, Nov 2025 – Nov 2026)', labels: 'the period names; 13 months for a monthly trend', focus: 'the name of the item to follow; the first item when empty', items: '2 to 8 items, each with name and values (one per period, as many as labels; null for a period without a value)', better: 'up (default: the largest value ranks 1) or down (the smallest value ranks 1)' },
  },
  'waterfall-pull': {
    ko: { title: '무엇의 값인지(예: 회원 수)', subtitle: '무엇을 보는지와 두 지점(예: 무엇이 늘리고 줄였나, 연초 → 연말)', items: '읽는 순서대로 적은 항목. 첫 항목은 시작 값({ name, value }), 증감 항목은 { name, value }(늘면 +, 줄면 -, 값이 없으면 null), 그때까지의 누계를 세울 자리(끝이나 중간 합계)에는 { name, total: true }(값은 카드가 계산한다). 이름은 막대 끝에 적으므로 짧게', compare: '끝 막대의 말풍선에 적을 것. 비우면 첫 항목 대비 증감, share면 첫 항목의 몇 %인지(손익의 이익률처럼)', better: 'up(비우면, 늘린 항목이 초록) · down(줄인 항목이 초록) · neutral(증감을 모두 첫째 색으로)', focus: '보통 비운다(원래 순서로 멈춘다). 처음 재생 뒤 끝 막대 앞으로 끌어와 둘 증감 항목의 name' },
    en: { title: 'what the values are (e.g. Members)', subtitle: 'what it shows and the two points (e.g. What changed it, Jan 1 → Dec 31)', items: 'the items in reading order: the first is the starting value ({ name, value }), a change is { name, value } (+ up, - down, null when it has no value), and { name, total: true } stands a running total at that point, at the end or as a subtotal (the card computes its value). Names are printed at the bar ends, so keep them short', compare: 'what the callout on the end bar adds: empty for the change against the first item, share for its share of the first item (like a margin on an income statement)', better: 'up (default: items that raise the value are green) · down (items that lower it are green) · neutral (every change in the first color)', focus: 'leave empty as a rule (the card stops in the original order); the name of a change to pull in front of the end bar after the first play' },
  },
  'funnel-stretch': {
    ko: { title: '무엇의 퍼널인지(예: 영업 퍼널)', subtitle: '처음 · 끝 단계와 기간(예: 리드에서 계약까지, 2026년 3분기)', items: '단계 2~6개를 순서대로. 단계마다 name과 value(그 단계까지 온 수). 첫 단계 대비 비율 · 단계별 전환율 · 전체 전환율은 카드가 계산한다. 이름은 단계 칸 아래에 적으므로 짧게', focus: '처음에 100으로 잴 단계의 name. 비우면 첫 단계', unit: '값 뒤에 붙는 말(예: 건)' },
    en: { title: 'what the funnel is (e.g. Sales Funnel)', subtitle: 'the first and last stages and the period (e.g. From lead to won deal, Q3 2026)', items: '2 to 6 stages in order, each with name and value (how many reached that stage); the card computes the share of the first stage, the stage-to-stage conversion rates and the overall conversion. Names sit under the stage cells, so keep them short', focus: 'the name of the stage to measure as 100% at first. The first stage when empty', unit: 'the word after the values (e.g. people)' },
  },
  'butterfly-fold': {
    ko: { title: '무엇을 견주는지(예: 카테고리별 주문 수)', subtitle: '두 그룹과 기준(예: 여성 · 남성 회원의 주문, 2026년 10월)', groups: '[왼쪽 그룹, 오른쪽 그룹]의 이름(예: 여성, 남성)', items: '항목 2~10개를 위에서 아래 순서로. 항목마다 name과 left · right(두 그룹의 값, 0 이상, 값이 없으면 null). 견주기가 목적이면 차이(left - right)가 큰 순서로 둔다. 합계 · 차이 · 배수 · 비중은 카드가 계산한다', unit: '값 뒤에 붙는 말(예: 건)' },
    en: { title: 'what is compared (e.g. Orders by Category)', subtitle: 'the two groups and the basis (e.g. Orders from women and men members, October 2026)', groups: 'the names of [the left group, the right group] (e.g. Women, Men)', items: '2 to 10 items, top to bottom, each with name, left and right (the two groups\' values, 0 or more, null for no value); to compare, order them by the difference (left - right), largest first; the card computes the totals, differences, ratios and shares', unit: 'the word after the values (e.g. orders)' },
  },
  'donut-tick': {
    ko: { title: '무엇의 구성비인지(예: 채널별 매출 비중)', subtitle: '기준과 시점(예: 매출 기준, 2026년 10월)', items: '항목 2~6개를 큰 순서로. 항목마다 name과 value(매출 · 주문 수 같은 원래 값, 0 이상). 비중은 카드가 계산한다. 작은 항목은 기타로 묶어 마지막에', focus: '짚을 항목의 name. 그 조각이 12시에 서고 첫째 데이터 색이 된다. 비우면 첫 항목', unit: '값 뒤에 붙는 말(예: 건). 툴팁과 표에 쓴다' },
    en: { title: 'what the whole is (e.g. Revenue by Channel)', subtitle: 'the basis and the point in time (e.g. Share of revenue, October 2026)', items: '2 to 6 items, largest first, each with name and value (the raw value such as revenue or orders, 0 or more); the card computes the shares. Group small items as Others and put it last', focus: 'the name of the item to point at: its slice stands at 12 o\'clock in the first data color. The first item when empty', unit: 'the word after a value (e.g. orders), used in the tooltip and the table' },
  },
  'heatmap-slice': {
    ko: { title: '무엇의 값인지(예: 요일 · 시간대별 주문)', subtitle: '값의 뜻과 기간(예: 시간당 주문 수, 최근 13주)', rows: '행 이름(예: 요일)', cols: '열 이름(예: 시간대)', values: '행마다 열 순서대로 적은 값의 배열(0 이상, 없는 칸은 null). 막대의 길이와 평균 대비는 카드가 계산한다', focus: '보통 비운다. 비우면 아무 칸도 짚지 않은 전체 장면(열 · 행마다의 평균 막대와 전체 평균)으로 시작한다. 특정 칸을 짚은 채로 시작할 때만 ["행 이름", "열 이름"]' },
    en: { title: 'what the values are (e.g. Orders by Hour)', subtitle: 'what a value means and the period (e.g. Orders per hour by weekday, last 13 weeks)', rows: 'the row names (e.g. weekdays)', cols: 'the column names (e.g. hours)', values: 'one array per row with the value of each column in order (0 or more, null for a missing cell); the card works out the bars and the comparison with the average', focus: 'leave empty as a rule: the card starts on the overall view with no cell picked (the average of each column and row as bars, and the overall average). Only to start with a cell picked, ["row name", "column name"]' },
  },
  'line-cross': {
    ko: { title: '무엇의 값인지(예: 월별 주문 수)', subtitle: '견주는 두 항목과 기간(예: 앱 · 웹, 2025년 11월 – 2026년 11월)', labels: '기간 이름. 월별 추이는 13개월', focus: '짚을 항목의 name. 그 선이 첫째 데이터 색이 되고 머리의 큰 숫자가 그 항목의 마지막 값이 된다. 비우면 첫 항목', items: '항목 2개. 항목마다 name과 values(기간마다의 값, labels와 같은 개수, 없는 기간은 null). 엇갈린 자리와 차이는 카드가 계산한다', better: '배지와 툴팁의 차이 색: up(비우면, 많을수록 좋음) · down(적을수록 좋음) · neutral(회색)' },
    en: { title: 'what the values are (e.g. Monthly Orders)', subtitle: 'the two items compared and the period (e.g. App vs. web, Nov 2025 – Nov 2026)', labels: 'the period names; 13 months for a monthly trend', focus: 'the name of the item to follow: its line takes the first data color and the large number in the header is its last value. The first item when empty', items: '2 items, each with name and values (the value of each period, as many as labels, null for a missing period); the card finds the crossovers and computes the difference', better: 'the color of the difference in the badge and the tooltip: up (default, more is better), down (less is better) or neutral (gray)' },
  },
  'bar-unstack': {
    ko: { title: '무엇의 값인지(예: 요금제별 월 매출)', subtitle: '기준과 기간(예: 구독 매출 기준, 2025년 11월 – 2026년 11월)', labels: '기간 이름. 월별 추이는 13개월', series: '계열 2~3개를 아래부터 쌓는 순서로. 계열마다 name과 values(기간마다의 값, labels와 같은 개수, 없는 값은 null). 합계 · 증감 · 눈금은 카드가 계산한다', focus: '처음부터 바닥에 내려 둘 계열의 name. 비우면 모두 쌓은 장면에서 시작한다(권장)', better: '배지의 색: up(비우면, 늘면 초록) · down(줄면 초록) · neutral(색 없음)', unit: '값 뒤에 붙는 말(예: 건). format이 krw · usd면 비운다' },
    en: { title: 'what the values are (e.g. Monthly Revenue by Plan)', subtitle: 'the basis and the period (e.g. Subscription revenue, Nov 2025 – Nov 2026)', labels: 'the period names; 13 months for a monthly trend', series: '2 to 3 series in stacking order from the bottom, each with name and values (the value of each period, as many as labels, null for a missing value); the card computes the totals, the change and the scale', focus: 'the name of a series to start on the baseline; when empty the card starts fully stacked (recommended)', better: 'the color of the badge: up (when empty, green when it grows), down (green when it shrinks), neutral (no color)', unit: 'the word after the values (e.g. orders); leave it empty with format krw or usd' },
  },
  'sankey-trace': {
    ko: { title: '무엇의 흐름인지(예: 매출이 온 곳과 간 곳)', subtitle: '단계의 이름과 기간(예: 판매 채널, 카테고리, 쓰임 · 2026년 3분기)', links: '흐름 목록. 흐름마다 source(출발 노드 이름) · target(도착 노드 이름) · value(그 흐름의 양, 0 이상). 노드 · 열 · 노드의 값 · 몫은 카드가 계산한다. 같은 열의 노드는 links에 처음 나온 순서대로 위에서 아래로 놓이므로 보여 줄 순서로 적는다. 가운데 열의 노드마다 들어오는 흐름과 나가는 흐름이 여럿이어야 짚었을 때 볼 것이 생긴다. 되돌아가는 흐름은 오류이고, 이름은 노드 옆에 적으므로 짧게', focus: '처음부터 짚어 머물 노드의 이름. 적으면 차례로 짚지 않는다(보통은 비운다)', tour: 'false로 적으면 고르기 전에 노드를 차례로 짚지 않고 전체 장면에 멈춘다. 옆 카드를 읽는 데 방해가 될 때만 적는다', unit: 'format이 count일 때 값 뒤에 붙는 말(예: 건)' },
    en: { title: 'what flows (e.g. Where Revenue Came From and Went)', subtitle: 'the stages and the period (e.g. Sales channel, category and use · Q3 2026)', links: 'the flows, each with source (the name of the node it leaves), target (the name of the node it enters) and value (how much flows, 0 or more); the card works out the nodes, the columns, the values of the nodes and the shares. Nodes of one column stand top to bottom in the order they first appear in links, so list them in the order you want. Each node in the middle needs several inflows and several outflows for a pick to have something to show. A flow that loops back is an error, and names sit beside the nodes, so keep them short', focus: 'the name of a node to start and stay picked, which also stops the round (usually left out)', tour: 'false stops the card from pointing at the nodes in turn before a pick and rests it on the whole scene; set it only where the round would distract from the cards beside it', unit: 'with format count, the word after the values (e.g. orders)' },
  },
  'heatmap-ripple': {
    ko: { title: '무엇의 값인지(예: 카테고리 · 지역별 이익률)', subtitle: '기준과 기간(예: 매출 대비 이익, 2026년 3분기)', rows: '행 이름(예: 카테고리). 같은 이름이 같은 행이다', cols: '열 이름(예: 지역). 이름은 칸 위에 12px로 적으므로 짧게', values: '행마다 열 순서대로 값(없는 칸은 null). 모든 칸이 같은 단위의 한 가지 값이어야 칸끼리 견줄 수 있다. 순위 · 높은 칸과 낮은 칸의 수 · 색의 단계는 카드가 계산한다', focus: '처음부터 기준으로 짚어 둘 칸 ["행 이름", "열 이름"]. 비우면 아무 칸도 짚지 않은 전체 장면(보통은 비운다)', unit: 'format이 count일 때 값 뒤에 붙는 말(예: 건)' },
    en: { title: 'what the values are (e.g. Profit Margin by Category and Region)', subtitle: 'the basis and the period (e.g. Profit as a share of sales, Q3 2026)', rows: 'the row names (e.g. categories); a row with the same name is the same row', cols: 'the column names (e.g. regions); they are printed at 12px above the cells, so keep them short', values: 'for each row, the values in column order (null for a missing cell). Every cell must hold the same measure in the same unit, or the cells cannot be compared; the card works out the rank, how many cells are higher and lower, and the color steps', focus: 'the cell to start as the reference, ["row name", "column name"]; leave it out to start with nothing picked (the usual choice)', unit: 'with format count, the word after the values (e.g. orders)' },
  },
  'area-brush': {
    ko: { title: '무엇의 값인지(예: 월별 신규 가입자)', subtitle: '값의 기준과 기간(예: 가입 완료 기준, 2025년 11월 – 2026년 11월)', labels: '기간 이름. 월별 추이는 13개월', values: '기간마다의 값(labels와 같은 개수, 모두 숫자). 마지막 값이 머리의 큰 숫자가 된다. 증감 · 최고 · 최저 · 끌어 고른 구간의 합계는 카드가 계산한다', format: '비우면 숫자. pct면 구간의 합계 대신 평균을 적는다', unit: '값 뒤에 붙는 말(예: 명)', better: '배지의 증감 색: up(비우면, 늘수록 좋음) · down(줄수록 좋음) · neutral(회색)', compare: '배지 뒤에 적는 말(예: 지난달). 비우면 앞 기간의 이름' },
    en: { title: 'what the values are (e.g. New Users by Month)', subtitle: 'what a value means and the period (e.g. Completed sign-ups, Nov 2025 – Nov 2026)', labels: 'the period names; 13 months for a monthly trend', values: 'the value of each period (as many as labels, all numbers); the last value is the large number in the header; the card computes the change, the highest, the lowest and the total of a dragged range', format: 'a plain number when empty; with pct the range shows the average instead of the total', unit: 'the word after a value (e.g. users)', better: 'the color of the change in the badge: up (default, more is better), down (less is better) or neutral (gray)', compare: 'the text after the badge (e.g. last month); the name of the previous period when empty' },
  },
  'treemap-drill': {
    ko: { title: '무엇의 구성인지(예: 카테고리별 매출)', subtitle: '기준과 기간(예: 결제 완료 주문 기준, 최근 30일)', items: '그룹 2~8개를 큰 순서로. 그룹마다 name과 children(세부 항목 { name, value }, value는 건수 · 매출 같은 0 이상의 원래 값). 칸은 모두 10~30개가 읽기 좋다. children이 없는 항목은 그 하나가 칸 하나(value를 적는다). 그룹의 합계 · 비중 · 칸의 자리는 카드가 계산한다', focus: '짚을 그룹의 name. 그 그룹의 칸만 첫째 데이터 색이 된다. 비우면 가장 큰 그룹', unit: '값 뒤에 붙는 말(예: 건)' },
    en: { title: 'what the whole is made of (e.g. Revenue by Category)', subtitle: 'the basis and the period (e.g. Paid orders, last 30 days)', items: '2 to 8 groups, largest first, each with name and children (the parts, { name, value }, where value is the raw value of 0 or more such as orders or revenue); 10 to 30 tiles in all read well. An item without children is one tile (give it a value). The card computes the group totals, the shares and the places of the tiles', focus: 'the name of the group to point at: only its tiles take the first data color. The largest group when empty', unit: 'the word after a value (e.g. orders)' },
  },
  'scatter-spotlight': {
    ko: { title: '무엇의 관계인지(예: 주문 금액과 배달 시간)', subtitle: '점이 무엇이고 기간이 언제인지(예: 매장별 평균, 최근 30일)', xLabel: '가로축의 이름(예: 주문 금액)', yLabel: '세로축의 이름(예: 배달 시간)', xFormat: '가로 값의 서식: eok · krw · usd · pct · days, 비우면 숫자(xUnit으로 단위). xUnit · xDecimals도 있다', yFormat: '세로 값의 서식(xFormat과 같음). yUnit · yDecimals도 있다', points: '점 25~60개. 점마다 name · x · y(숫자)와, 세 번째 값을 점의 크기로 보일 때만 size(0 이상). 눈금 · 추세선 · 넘친 점과 넘친 양은 카드가 계산한다', band: '추세선 위아래 띠의 반폭(y와 같은 단위, 예: 10이면 ±10분). 띠를 넘친 점만 빨강. 비우면 추세선에서 벗어난 거리의 표준편차 두 배', bandLabel: '띠의 이름(추세선 오른쪽 끝에 적힘). 비우면 추세선', focus: '재생이 끝난 뒤 짚어 둘 점의 name(안내선과 축의 값). 보통 비운다', sizeLabel: 'size의 이름(예: 월 주문 수). 비우면 크기', sizeUnit: 'size 뒤에 붙는 말(예: 건)' },
    en: { title: 'what the relationship is (e.g. Delivery Time vs Order Value)', subtitle: 'what a dot is and the period (e.g. Average per store, last 30 days)', xLabel: 'the name of the horizontal axis (e.g. Order value)', yLabel: 'the name of the vertical axis (e.g. Delivery time)', xFormat: 'the format of the horizontal values: eok, krw, usd, pct or days, empty for a plain number (the unit goes in xUnit); xUnit and xDecimals also exist', yFormat: 'the format of the vertical values (as xFormat); yUnit and yDecimals also exist', points: '25 to 60 dots, each with name, x and y (numbers) and, only to show a third value as the size of the dot, size (0 or more); the card computes the scales, the trend line, the dots outside the band and how far they go', band: 'the half-width of the band around the trend line, in the units of y (e.g. 10 for ±10 min); only the dots outside it turn red; empty for twice the standard deviation of the distances from the trend', bandLabel: 'the name of the band, written at the right end of the trend line; Trend when empty', focus: 'the name of a dot to keep pointed at (guides and axis values) after the play; usually empty', sizeLabel: 'the name of size (e.g. Monthly orders); Size when empty', sizeUnit: 'the word after size (e.g. orders)' },
  },
  'gauge-sweep': {
    ko: { title: '무엇의 게이지인지(예: 월 매출)', subtitle: '기준과 기간(예: 온라인 스토어 기준, 11월 18일까지)', value: '지금 값(숫자). 걸러서 남은 값이 없으면 null', min: '범위의 시작(호의 왼쪽 끝)', max: '범위의 끝(호의 오른쪽 끝, min보다 큼)', goal: '목표(숫자). 비우면 목표 눈금 없이 범위의 몇 %인지만 적는다', goalLabel: '눈금 옆에 적는 말(예: 목표 · 예산). 비우면 목표', zones: '나쁨 · 보통 · 좋음 띠 2~4개. 구간마다 { to(그 구간의 위 끝, 오름차순), tone(bad · near · good) }. 마지막 구간은 max까지. 비우면 띠 없음', period: '기간 도중의 값일 때 { done(지난 날 수), total(기간의 날 수), unit(day(비우면) · week · month) }. 지금 속도로 닿을 값(값 × total ÷ done)과 목표와의 차이는 카드가 계산한다. 매출처럼 쌓이는 값에만 적고, 비율에는 적지 않는다. 비우면 다 끝난 기간의 값으로 본다', compare: 'period가 없을 때 배지에 견줄 값 { label(예: 지난달), value }. 비우면 배지 없음', better: 'up(비우면) · down(줄어들수록 좋음, 목표 이하면 달성). 차이와 배지의 색이 따른다' },
    en: { title: 'what the gauge is of (e.g. Monthly Revenue)', subtitle: 'the basis and the period (e.g. Online store sales, through November 18)', value: 'the current value (a number); null when nothing is left after filtering', min: 'the start of the range (the left end of the arc)', max: 'the end of the range (the right end of the arc, above min)', goal: 'the goal (a number); when empty there is no goal tick and only the position in the range is written', goalLabel: 'the word beside the tick (e.g. Goal, Budget); Goal when empty', zones: '2 to 4 poor, fair and good bands, each { to (the upper end of the band, ascending), tone (bad, near or good) }; the last band runs to max; no bands when empty', period: 'for a value partway through its period, { done (days passed), total (days in the period), unit (day by default, week or month) }; the card computes where the value lands at this pace (value × total ÷ done) and its gap to the goal; write it only for a value that builds up, such as revenue, never for a rate; when empty the value is taken as a finished period', compare: 'without period, the value the badge compares with { label (e.g. last month), value }; no badge when empty', better: 'up (default) or down (less is better, met when at or under the goal); the color of the gap and the badge follows' },
  },
  'box-plot-peek': {
    ko: { title: '무엇의 분포인지(예: 카테고리별 주문 금액)', subtitle: '값의 뜻과 기간(예: 배송 완료된 주문, 최근 90일)', groups: '그룹 2~8개. 그룹마다 name과 values(주문 금액 같은 원래 값의 배열, 2개 이상). 사분위 · 수염(1.5 × IQR) · 이상치는 카드가 계산한다. 이미 계산한 값이면 values 대신 min · q1 · median · q3 · max(수염의 끝)와 선택으로 outliers(배열) · n', focus: '짚을 그룹의 name. 그 그룹이 첫째 색이 되고, 처음에 그 그룹의 점(원래 값)이 나와 있다. 비우면 사분위 범위가 가장 넓은 그룹', unit: '값 뒤에 붙는 말(예: 건). 비우면 format을 따른다' },
    en: { title: 'what is distributed (e.g. Order Value by Category)', subtitle: 'what a value means and the period (e.g. Delivered orders, last 90 days)', groups: '2 to 8 groups, each with name and values (an array of raw values such as order totals, at least 2); the card computes the quartiles, the whiskers (1.5 × IQR) and the outliers. For values already computed, write min, q1, median, q3, max (the whisker ends) and optionally outliers (an array) and n instead of values', focus: 'the name of the group to point at: it takes the first color and its dots (the raw values) are out at first. The group with the widest IQR when empty', unit: 'the word after a value (e.g. orders); the format decides when empty' },
  },
  'date-picker': {
    ko: { label: '화면 낭독기가 읽는 이름(예: 주문일). 화면에는 그리지 않는다', name: '값이 바뀔 때 보내는 vzb-change 이벤트의 detail.name', min: '데이터가 있는 첫날(YYYY-MM-DD). 그 앞은 고를 수 없다. 비우면 제한 없음', max: '데이터가 있는 마지막 날(YYYY-MM-DD). "today"면 보는 사람의 오늘. 빠른 선택의 기준일이고, 비우면 오늘이 기준일', value: '처음 기간 ["시작", "끝"](YYYY-MM-DD, 끝일 포함). 비우면 기준일까지 30일', presets: '빠른 선택 칩: last7 · last30 · month · lastmonth · quarter · year · all 가운데 세 개 안팎', mode: '날짜 하나를 고를 때만 "day"(value도 날짜 하나)', align: '화면 오른쪽 끝에 둘 때 "end"' },
    en: { label: 'the name screen readers read (e.g. Order date); not drawn on screen', name: 'detail.name of the vzb-change event sent when the value changes', min: 'the first date with data (YYYY-MM-DD); earlier dates cannot be picked; empty for no limit', max: 'the last date with data (YYYY-MM-DD), or "today" for the viewer\'s today; the reference date of the quick picks, today when empty', value: 'the starting period ["start", "end"] (YYYY-MM-DD, end included); empty means the 30 days up to the reference date', presets: 'quick-pick chips: about three of last7, last30, month, lastmonth, quarter, year, all', mode: '"day" only to pick a single date (value is then one date)', align: '"end" when it sits at the right end of the screen' },
  },
  'period-stepper': {
    ko: { label: '화면 낭독기가 읽는 이름(예: 보고 월). 화면에는 그리지 않는다', name: '값이 바뀔 때 보내는 vzb-change 이벤트의 detail.name', unit: '한 칸의 크기: day · week(일~토) · month · quarter · year. 비우면 month', min: '데이터가 있는 첫날(YYYY-MM-DD). 그 앞 기간으로는 넘어가지 않는다. 비우면 제한 없음', max: '데이터가 있는 마지막 날(YYYY-MM-DD). "today"면 보는 사람의 오늘. 그 뒤 기간으로는 넘어가지 않는다', value: '처음 기간 안의 아무 날짜(YYYY-MM-DD). 비우면 max(비우면 오늘)가 든 기간' },
    en: { label: 'the name screen readers read (e.g. Report month); not drawn on screen', name: 'detail.name of the vzb-change event sent when the value changes', unit: 'the size of one step: day, week (Sunday to Saturday), month, quarter or year; month when empty', min: 'the first date with data (YYYY-MM-DD); the control does not step to earlier periods; empty for no limit', max: 'the last date with data (YYYY-MM-DD), or "today" for the viewer\'s today; the control does not step to later periods', value: 'any date inside the starting period (YYYY-MM-DD); empty starts at the period that holds max (today when empty)' },
  },
  'range-slider': {
    ko: { label: '화면 낭독기가 읽는 이름(예: 주문 금액). 화면에는 그리지 않는다', name: '값이 바뀔 때 보내는 vzb-change 이벤트의 detail.name', min: '고를 수 있는 가장 작은 값', max: '고를 수 있는 가장 큰 값', step: '끌기 · 화살표로 옮기는 한 칸의 크기. 비우면 범위를 100칸쯤으로 나눈다. 직접 친 값은 칸에 맞추지 않는다', value: '[시작, 끝]. 비우면 전체 범위', counts: 'min~max를 같은 폭으로 나눈 칸마다의 개수(분포 막대). 없어도 된다', noun: '개수 뒤에 붙는 말(예: 건). 비우면 행' },
    en: { label: 'the name screen readers read (e.g. order value); not drawn on screen', name: 'detail.name of the vzb-change event sent when the value changes', min: 'the smallest value that can be picked', max: 'the largest value that can be picked', step: 'the step for dragging and the arrow keys; empty splits the range into about 100 steps; typed values are not snapped to it', value: '[start, end]; empty is the whole range', counts: 'the number of records in each equal-width bin from min to max (the distribution bars); optional', noun: 'the word after the count (e.g. orders); rows when empty' },
  },
  'filter-chips': {
    ko: { label: '화면 낭독기가 읽는 칩 묶음의 이름(예: 채널). 화면에는 그리지 않는다', name: '값이 바뀔 때 보내는 vzb-change 이벤트의 detail.name', options: '고를 항목의 이름들. 8개 안팎', value: '처음 고른 항목들. 비우면 모두', all: '전체 칩의 이름. 비우면 전체, 빈 글자면 전체 칩을 두지 않는다' },
    en: { label: 'the name screen readers read for the chips (e.g. Channel); not drawn on screen', name: 'detail.name of the vzb-change event sent when the value changes', options: 'the names of the items to pick, about 8', value: 'the items picked at first; empty picks all', all: 'the name of the All chip; empty means All, an empty string leaves the chip out' },
  },
  'toggle-switch': {
    ko: { label: '켜고 끌 것의 이름(예: 전년 비교 보기). 스위치 왼쪽에 그리고 화면 낭독기도 읽는다', name: '값이 바뀔 때 보내는 vzb-change 이벤트의 detail.name', value: '처음 상태(true · false). 비우면 꺼짐' },
    en: { label: 'the name of what it turns on and off (e.g. Compare to last year); drawn left of the switch and read by screen readers', name: 'detail.name of the vzb-change event sent when the value changes', value: 'the starting state (true or false); off when empty' },
  },
  'segment-toggle': {
    ko: { label: '화면 낭독기가 읽는 이름(예: 단위). 화면에는 그리지 않는다', name: '값이 바뀔 때 보내는 vzb-change 이벤트의 detail.name', options: '고를 항목의 이름들. 2~5개, 한두 낱말로 짧게', value: '처음 고른 항목의 이름. 비우면 첫 항목' },
    en: { label: 'the name screen readers read (e.g. Unit); not drawn on screen', name: 'detail.name of the vzb-change event sent when the value changes', options: 'the names of the items to pick: 2 to 5, a word or two each', value: 'the name of the item picked at first; the first item when empty' },
  },
  'select-menu': {
    ko: { label: '화면 낭독기가 읽는 이름(예: 지역). 화면에는 그리지 않는다', name: '값이 바뀔 때 보내는 vzb-change 이벤트의 detail.name', options: '고를 항목들. 이름 글자나 { "name", "count" }(count는 그 항목의 데이터 양, 줄마다 막대로 보인다). 수십 개까지', value: '처음 고른 항목들. 비우면 모두(mode가 one이면 이름 하나)', all: '모두 골랐을 때 단추에 적는 말. 비우면 전체', noun: '화면 낭독기가 count 뒤에 읽는 말(예: 건)', mode: '하나만 고를 때만 "one"', align: '화면 오른쪽 끝에 둘 때 "end"' },
    en: { label: 'the name screen readers read (e.g. Country); not drawn on screen', name: 'detail.name of the vzb-change event sent when the value changes', options: 'the items to pick, as names or { "name", "count" } (count is how much data the item holds, shown as a bar on its row); up to a few dozen', value: 'the items picked at first; empty picks all (one name when mode is one)', all: 'what the button reads when everything is picked; All when empty', noun: 'the word screen readers read after count (e.g. orders)', mode: '"one" only to pick a single item', align: '"end" when it sits at the right end of the screen' },
  },
  'download-button': {
    ko: { name: 'vzb-download 이벤트의 detail.name', target: '내려받을 카드의 data-vzb(예: bar-overflow). 페이지에서 처음 만나는 그 카드', filename: '파일 이름. 확장자는 형식에 따라 붙는다(예: monthly-ad-spend)', formats: '받을 형식들: csv · json · png. 비우면 셋 다', label: '화면 낭독기가 읽는 단추 이름(예: 월별 광고비 내려받기). 비우면 내려받기', align: 'start(비우면) · end. end면 아이콘을 놓인 자리의 오른쪽 끝에 두고 왼쪽으로 펼친다' },
    en: { name: 'detail.name of the vzb-download event', target: 'the data-vzb of the card to download (e.g. bar-overflow); the first such card on the page', filename: 'the file name; the extension follows the format (e.g. monthly-ad-spend)', formats: 'the formats: csv, json, png; empty means all three', label: 'the name screen readers read for the button (e.g. Download monthly ad spend); Download when empty', align: 'start (default) or end; end puts the icon at the right end of its slot and opens to the left' },
  },
};
const promptHead = (v, L) => {
  const en = L.lang === 'en';
  const keys = Object.keys(JSON.parse(r(vp(v.id, en ? 'en.json' : 'json'))));
  const N = FIELD_NOTE[L.lang];
  const O = (FIELD_OVERRIDE[v.id] || {})[L.lang] || {};
  const noted = keys.filter((k) => O[k] || N[k]).map((k) => `- ${k}: ${O[k] || N[k]}`);
  Object.keys(O).filter((k) => !keys.includes(k)).forEach((k) => noted.push(`- ${k}: ${O[k]}`));   // fields the example leaves out
  noted.push(en ? '- theme: optional; dark draws the card on Vizney black with yellow as the first color, empty is white' : '- theme: dark면 Vizney 검정 바탕에 노랑을 첫째 색으로 그린다. 비우면 흰 바탕');
  const rules = v.rules.map((x) => `- ${plain(x)}`).join('\n');
  return en ? `Draw the following with the Vizney Blocks card below (${v.name}).

[Write what to draw here: what the values are, the period, the values]

How to use
- Paste the card code at the bottom as it is inside <body> and change only the values in <script type="application/json">. Do not edit <style> or <script>.
- Give amounts as raw values. The amount over a limit, shares, ranks, changes and totals are computed by the card, so do not write them in the JSON.
- To use the same card several times, paste the whole card code again and change each JSON.
- If the values are not given above, ask for them first; do not make them up.

When to use this card
- ${plain(v.when)}

Rules and reasons
${rules}

Values to change (JSON)
- The keys of the example JSON in the card code are the reference: ${keys.join(', ')}
${noted.join('\n')}
- Add a field the example lacks only when it is named above.

If this card does not fit, pick another one: ${SITE}/llms.txt

--- Card code (Vizney Blocks ${VERSION} · MIT) ---
` : `아래 Vizney Blocks 카드(${v.name})로 다음 내용을 그려 줘.

[여기에 그릴 내용을 적으세요: 무엇의 값인지, 기간, 값]

쓰는 법
- 맨 아래 카드 코드를 그대로 <body> 안에 붙이고, <script type="application/json">의 값만 바꾼다. <style>과 <script>는 고치지 않는다.
- 금액은 가공하지 않은 원래 값으로 넣는다. 넘친 양, 비중, 순위, 증감, 합계는 카드가 계산하므로 JSON에 적지 않는다.
- 같은 카드를 여러 장 쓰면 카드 코드 전체를 다시 붙이고 JSON만 각각 바꾼다.
- 위에 값이 없으면 지어내지 말고 먼저 물어본다.

이 카드를 쓰는 때
- ${plain(v.when)}

규칙과 이유
${rules}

바꿀 값(JSON)
- 카드 코드 안 예시 JSON의 키가 기준이다: ${keys.join(', ')}
${noted.join('\n')}
- 예시에 없는 필드는 위에 적힌 것만 더한다.

이 카드가 맞지 않으면 다른 카드를 고른다: ${SITE}/ko/llms.txt

--- 카드 코드 (Vizney Blocks ${VERSION} · MIT) ---
`;
};

// v1.13: every card carries the same shared parts (font faces, tokens, base.css, core.js, chart · slider · roll), about 70% of
// its code. The page sends each shared part once (VZB.parts) and each card as a list of its own text and part numbers (VZB.code),
// and site.js joins them back. The joined code is checked here to be the card code to the letter, so what is copied never changes.
const packCode = (codes, lang) => {
  const pieces = [...new Set([FONT_FACE, tokensBy[lang], baseCss, core, ...parts.flatMap((p) => [partCss[p], partJs[p]])])]
    .filter((s) => s && s.length >= 200).sort((a, b) => b.length - a.length);
  const used = pieces.filter((p) => Object.values(codes).filter((c) => c.includes(p)).length > 1);
  const code = Object.fromEntries(Object.entries(codes).map(([id, src]) => {
    let seq = [src];
    used.forEach((p, k) => { seq = seq.flatMap((s) => (typeof s !== 'string' ? [s] : s.split(p).flatMap((x, i) => (i ? [k, x] : [x])))); });
    seq = seq.filter((s) => s !== '');
    if (seq.map((s) => (typeof s === 'number' ? used[s] : s)).join('') !== src) throw new Error(`build.mjs: packed code of ${id} does not join back`);
    return [id, seq];
  }));
  return { parts: used, code };
};

// Page data for site.js: the search index (each card leads to its tile on the home page), the words site.js prints, and the
// code (packed, see packCode) and the prompt head of the cards this page shows.
const data = (ids, L) => `<script>window.VZB = ${esc({
  site: SITE,
  base: L.base,
  t: L.t.js,
  index: GALLERY.map((id) => L.byId[id]).map((v) => ({ id: v.id, name: v.name, catName: L.cat[v.cat].name, when: plain(v.when), url: `${L.base}/#${v.id}` })),
  ...packCode(Object.fromEntries(ids.map((id) => [id, L.byId[id].code])), L.lang),
  prompt: Object.fromEntries(ids.map((id) => [id, promptHead(L.byId[id], L)])),
})};</script>`;

// ---------- Site pages (docs/) ----------
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// alt: the same page in the other language, for the hreflang links (English is the default for other languages).
const head = ({ title, desc, path, extra = '', L = KO, alt }) => `<!doctype html>
<html lang="${L.t.html}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${attr(title)}</title>
<meta name="description" content="${attr(desc)}">
<link rel="canonical" href="${SITE}${path}">
${alt ? `<link rel="alternate" hreflang="${L.lang}" href="${SITE}${path}">\n<link rel="alternate" hreflang="${L.t.other.lang}" href="${SITE}${alt}">\n<link rel="alternate" hreflang="x-default" href="${SITE}${L.lang === 'en' ? path : alt}">\n` : ''}<link rel="icon" href="/favicon.png?v=${FAVICON_V}" type="image/png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${FAVICON_V}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Vizney Blocks">
<meta property="og:locale" content="${L.t.og}">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/${L.lang === 'ko' ? 'og-ko.png' : 'og.png'}">
<meta name="twitter:card" content="summary_large_image">
${extra}</head>`;
// Asset versions are filled in once the font is built (the font depends on every character the pages use).
const assets = '<link rel="preload" href="/assets/fonts/vz-sans-400.woff?v=__FONT_V__" as="font" type="font/woff" crossorigin>\n<link rel="stylesheet" href="/assets/site.css?v=__CSS_V__">\n';
const sitePage = ({ title, desc, path, body, ids, robots, L, alt }) => {
  const m = siteMode(L);
  return `${head({ title, desc, path, L, alt, extra: (robots ? `<meta name="robots" content="${robots}">\n` : '') + assets })}
<body>
${skip(L)}
${header(m, L, alt)}
${body}
${footer(m, L)}
${dialog(L)}
${data(ids, L)}
<script src="/assets/site.js?v=__JS_V__"></script>
</body>
</html>
`;
};

const pages = {};
for (const L of LOCALES) {
  const m = siteMode(L), other = L.lang === 'ko' ? ENL : KO;
  pages[`${L.base.slice(1)}${L.base ? '/' : ''}index.html`] = sitePage({
    title: L.t.homeTitle,
    desc: L.t.homeDesc,
    path: `${L.base}/`,
    L, alt: `${other.base}/`,
    ids: GALLERY,
    body: `<main id="main">
${galleryHead(L)}
${askRow(L)}
${gallery(m, L)}
${usage(m, L)}
</main>`,
  });
}
// GitHub Pages serves one 404 page for every address, so it is English (the main site) with a Korean line. Addresses of the
// cards and chart pages removed in v0.56 land here.
pages['404.html'] = sitePage({
  title: 'Page not found · Vizney Blocks',
  desc: ENL.t.homeDesc,
  path: '/404.html',
  robots: 'noindex',
  ids: [],
  L: ENL,
  body: `<main id="main" class="wrap hero lost">
<p class="eyebrow">404</p>
<h1>Page not found</h1>
<p class="lede">The address may have changed, or the page is gone. Every card is on the home page.</p>
<div class="cta"><a class="btn is-primary is-lg" href="/">See the cards</a></div>
<p class="hint" lang="ko">페이지를 찾을 수 없습니다. 주소가 바뀌었거나 없어진 페이지입니다. 카드는 모두 <a href="/ko/">한국어 첫 화면</a>에 있습니다.</p>
</main>`,
});

const siteCss = r('page/site.css').trim();
const siteJs = r('page/site.js').trim();

// ---------- Font: every character a page or a card can render, plus digits and number signs ----------
mkdirSync(join(root, 'build'), { recursive: true });
const chars = new Set([...Object.values(pages), siteJs].join('').replace(/\\u003c/g, '<'));
for (const c of '0123456789.,+-–%()[]/:·×…→←↑↓↗ ') chars.add(c);
for (let c = 0x20; c < 0x7f; c++) chars.add(String.fromCharCode(c));
writeFileSync(join(root, 'build/chars.txt'), [...chars].filter((c) => c >= ' ').join(''));
if (!FONT_DIR) throw new Error('Set SPOQA_DIR to Original/SpoqaHanSansNeo of github.com/spoqa/spoqa-han-sans (SpoqaHanSansNeo-{Regular,Medium,Bold}.ttf)');
// SOURCE_DATE_EPOCH pins the font's modified timestamp so a rebuild with the same characters gives byte-identical woff files
// (and so docs/ does not change when the cards did not).
console.log(execFileSync('python3', ['-I', join(root, 'tools/font.py'), FONT_DIR, join(root, 'build/chars.txt'), join(root, 'build')], { env: { ...process.env, SOURCE_DATE_EPOCH: '0' } }).toString().trim());
const W = [400, 500, 700];
const woff = Object.fromEntries(W.map((w) => [w, readFileSync(join(root, `build/vz-sans-${w}.woff`))]));
const face = (src) => W.map((w) => `@font-face{font-family:'VZ Sans';font-style:normal;font-weight:${w};font-display:swap;src:${src(w)} format('woff');}`).join('\n');
const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 10);

// ---------- docs/: the public site ----------
const docs = join(root, 'docs');
rmSync(docs, { recursive: true, force: true });
mkdirSync(join(docs, 'cards'), { recursive: true });
mkdirSync(join(docs, 'ko/cards'), { recursive: true });
mkdirSync(join(docs, 'assets/fonts'), { recursive: true });
const fontV = hash(Buffer.concat(W.map((w) => woff[w])));
for (const w of W) writeFileSync(join(docs, `assets/fonts/vz-sans-${w}.woff`), woff[w]);
const cssOut = `${face((w) => `url(fonts/vz-sans-${w}.woff?v=${fontV})`)}\n${siteCss}\n`;
writeFileSync(join(docs, 'assets/site.css'), cssOut);
writeFileSync(join(docs, 'assets/site.js'), `${siteJs}\n`);
writeFileSync(join(docs, 'assets/vizney-logo.png'), LOGO);
const V = { __FONT_V__: fontV, __CSS_V__: hash(cssOut), __JS_V__: hash(siteJs) };
for (const [path, html] of Object.entries(pages)) {
  mkdirSync(dirname(join(docs, path)), { recursive: true });
  writeFileSync(join(docs, path), html.replace(/__(FONT|CSS|JS)_V__/g, (k) => V[k]));
}

// One page per card (the snippet on a plain background, for embedding) and the same snippet as plain text for AI tools:
// English at /cards/<id>.html and .txt, Korean at /ko/cards/.
const cardCss = `<style>body{margin:0;background:#eef0f4;font:14px/1.6 'Spoqa Han Sans Neo','Noto Sans KR',sans-serif;color:#4a4a4a}main{box-sizing:border-box;max-width:var(--w,640px);margin:0 auto;padding:40px 16px 24px}p{margin:16px 2px 0;font-size:13px}a{color:#1b1b1b}</style>\n`;
for (const L of LOCALES) {
  const other = L.lang === 'ko' ? ENL : KO;
  for (const c of L.cats) {
    for (const v of c.variants) {
      const path = `${L.base}/cards/${v.id}.html`;
      writeFileSync(join(docs, L.base, 'cards', `${v.id}.txt`), v.code);
      writeFileSync(join(docs, path), `${head({ title: `${v.name} · Vizney Blocks`, desc: `${c.name} · ${v.name}. ${plain(v.when)}`, path, L, alt: `${other.base}/cards/${v.id}.html`, extra: cardCss })}
<body>
<main style="--w:640px">
${v.code}
<p><a href="${L.base}/#${v.id}">Vizney Blocks</a> · <a href="${v.id}.txt">${L.t.codeText}</a> · ${NOTICE}</p>
</main>
</body>
</html>
`);
    }
  }
}

// ---------- How to use the cards: shared by llms.txt and the skill, in both languages, so they never disagree ----------
const GRID = 'display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap:16px';
const namesOf = (vs) => vs.map((v) => v.name).join(' · ');
// Chart card heights by unit, from TIER.
const HEIGHTS = (lang) => {
  const by = {};
  for (const v of KO.charts) (by[tierOf(v)] = by[tierOf(v)] || []).push(v.name);
  const units = Object.keys(by).map(Number).sort((a, b) => a - b);
  if (units.length === 1) return lang === 'en' ? `every chart card is now ${units[0]} units (${units[0] * 168}px)` : `지금 있는 차트 카드는 모두 ${units[0]}단위(${units[0] * 168}px)다`;
  const low = units.filter((u) => u !== 2);
  return lang === 'en' ? `${low.map((u) => `${by[u].join(' · ')} ${u === 1 ? '1 unit' : `${u} units`}`).join(', ')}, the other chart cards 2 units` : `${low.map((u) => `${by[u].join(' · ')} ${u}단위`).join(', ')}, 나머지 차트 카드는 2단위다`;
};
// from: where the card code came from; at: where each card's own rules are.
const RULES = (from, at, lang = 'ko') => (lang === 'en' ? [
  `Paste the card code ${from} as it is and change only the JSON values. Do not edit the styles or the script. To use the same card several times, paste the whole card code again and change each JSON.`,
  `A card fills its slot. Its width is the width of the slot, and a chart card is at least 1, 1.5 or 2 units tall (1 unit = 168px, --vzb-unit; ${HEIGHTS('en')}). Where the slot is taller (an element with a set height that holds only the card, or a grid row stretched by a taller neighbor) the card grows to that height and the picture uses the extra room. A wrapper with only a min-height leaves the card at its unit height. The controls (${namesOf(ENL.controls)}) draw only the control, with no card head or frame, at the height of the control itself. Their background is left empty, so with Vizney's colors set "theme" to match where they sit ("dark" on a dark background); on a colored bar see "${FIT.en.title}".`,
  `For several cards, give the wrapper a grid: ${GRID}. Keep a chart card at least 340px wide. A chart that reads along a long axis (13 months of bars, the 20 cells across a waffle, rank lines) reads better with two columns or the full width. Put the controls as they are in a filter bar above the charts or in the page header.`,
  `Match the page with the --vzb-* variables on :root, never by editing the card: background --vzb-card, text --vzb-ink, accent --vzb-primary, type --vzb-font and --vzb-title-*, corners --vzb-radius · --vzb-radius-control · --vzb-radius-mark (steps in "${FIT.en.title}"). The variable list and what each one paints are in ${SITE}/tokens.css (the same content as the :where(:root) block in the card code). "theme" in a card's JSON picks Vizney's own background: empty is white with blue as the first data color, "dark" is Vizney black with yellow. To match your own screen, light or dark, leave it empty.`,
  `The motion has roles, and each role has one value in the same variable list. Things you touch: --vzb-follow (held by the pointer, no overshoot), --vzb-settle (let go, opened or widened: one small overshoot), --vzb-pop (a released button, a picked item, a surfacing label: a clear bounce), --vzb-fade and --vzb-press (times). Things that carry a value: --vzb-move, which never overshoots, because a height or a position is the value and a bounce would show a wrong value for a moment. Rhythm: --vzb-lead (the wait before a card starts), --vzb-seq (the time items share out when they move in turn) and --vzb-rest (the pause before a loop). A spring is written 'stiffness damping'; for CSS transitions use the ready-made time and curve, such as transition: transform var(--vzb-pop-t) var(--vzb-pop-e). When you add elements of your own around the cards (KPI tiles, tables, tabs), move them with the same variables and keep the rule: a value never bounces.`,
  `Common fields: title (what the values are), subtitle (the period and the basis), format (usd dollar amounts, shortened to $745.6K · $1.2M · count a count, with its unit in unit · pct a percentage (3.4 is 3.4%), changes in pp · days a number of days · eok and krw are Korean won notations), decimals (decimal places; empty lets the card decide), better (up · down · neutral), labels (period names, the same length as the values; null for a period without a value), lang (en: the words the card prints itself in English), theme. Controls: label (the name screen readers read; not drawn on screen) and name (detail.name of the control's events). Each card's own fields are in the example JSON of its code and ${at}.`,
  'The amount over a limit, shares, ranks, changes and totals are computed by the card, so do not write them in the JSON. Give amounts as raw values, not rounded or divided into thousands or millions.',
  'A chart card plays once when it comes into view and stops on its last frame. The still frame reads correctly by itself. The motion carries the data, so cards play whatever the reduced-motion setting of the system. A mouse-over or keyboard focus during playback does not pause it: the card runs straight to its last frame, because a half-drawn chart has nothing to read. Bump Race alone pauses on the period it is showing, since every period there is a complete ranking. A replay button or player sits on the card. A wrapper with data-vzb-loop makes the card repeat; a card that keeps moving makes its neighbours hard to read, so use that only on a showcase such as a gallery. The one exception is Sankey Trace: its whole scene is grey bands, so until the viewer picks something it points at its middle nodes in turn; `"tour": false` rests it on the whole scene.',
  'A card is a snippet pasted into the HTML document as it is. Inserted with innerHTML or React\'s dangerouslySetInnerHTML, the card\'s <script> does not run.',
] : [
  `${from} 카드 코드를 그대로 붙여 넣고 JSON 값만 바꾼다. 스타일과 스크립트는 고치지 않는다. 같은 카드를 여러 장 쓸 때는 카드 코드를 통째로 다시 붙여 넣고 각 JSON만 바꾼다.`,
  `카드는 놓인 자리를 채운다. 폭은 자리의 폭이고, 차트 카드의 높이는 1 · 1.5 · 2단위(1단위 168px, --vzb-unit) 가운데 하나가 바닥이다(${HEIGHTS('ko')}). 자리가 그보다 높으면(높이가 정해진 요소 안에 카드만 두었거나, 격자 줄이 옆 카드에 맞춰 늘어났을 때) 카드가 그 높이까지 늘어나고, 늘어난 만큼 그림이 커진다. 감싼 요소에 min-height만 있으면 단위 높이 그대로다. 컨트롤(${namesOf(KO.controls)})은 카드 머리와 틀 없이 조작부만 그리고, 높이는 조작부 자체의 높이다. 바탕을 비워 두므로 Vizney 색으로 쓸 때는 theme을 놓을 자리의 바탕에 맞춘다(어두운 바탕이면 "dark"). 색 바탕 위라면 "${FIT.ko.title}"를 따른다.`,
  `여러 장은 감싸는 요소에 격자를 준다: ${GRID}. 차트 카드는 340px보다 좁히지 않는다. 가로로 길게 읽는 차트(13개월 막대, 가로 20칸 와플, 순위 선)는 두 칸이나 전체 폭을 주면 더 잘 읽힌다. 컨트롤은 차트 위 필터 줄이나 머리글에 그대로 놓는다.`,
  `화면의 서식은 카드를 고치지 않고 :root의 --vzb-* 변수로 맞춘다: 바탕 --vzb-card, 글자 --vzb-ink, 강조 --vzb-primary, 서체 --vzb-font와 --vzb-title-*, 모서리 --vzb-radius · --vzb-radius-control · --vzb-radius-mark(순서는 "${FIT.ko.title}"). 변수 목록과 칠하는 곳은 ${SITE}/ko/tokens.css 에 있다(카드 코드의 :where(:root) 블록과 같은 내용). JSON의 theme은 Vizney의 바탕을 고른다. 비우면 흰 바탕에 파랑이 첫째 데이터 색이고, "dark"면 Vizney 검정 바탕에 노랑이다. 내 화면 색에 맞출 때는 밝든 어둡든 비운다.`,
  `움직임에는 역할이 있고, 역할마다 값이 하나씩 같은 변수 목록에 있다. 손이 닿는 것: --vzb-follow(끄는 동안 손에 붙음, 넘침 없음), --vzb-settle(놓이거나 열리거나 넓어질 때 살짝 넘쳤다 자리를 잡음), --vzb-pop(놓인 단추 · 고른 항목 · 떠오르는 말풍선이 뚜렷이 튐), --vzb-fade와 --vzb-press(시간). 값을 나타내는 것: --vzb-move. 넘치지 않는다. 높이나 자리가 곧 값이라, 튀면 잠깐 틀린 값을 보이기 때문이다. 리듬: --vzb-lead(카드가 시작하기 전의 뜸), --vzb-seq(항목이 차례로 움직일 때 나눠 쓰는 전체 시간), --vzb-rest(되풀이 전의 쉼). 스프링은 '세기 잦아듦' 두 숫자로 적고, CSS 전환에는 미리 계산된 시간과 곡선을 쓴다(예: transition: transform var(--vzb-pop-t) var(--vzb-pop-e)). 카드 둘레에 직접 만드는 요소(KPI 타일, 표, 탭)도 같은 변수로 움직이고, '값은 튀지 않는다'는 규칙을 지킨다.`,
  `공통 필드: title(무엇의 값인지), subtitle(기간과 기준), format(krw 원 단위 숫자를 만·억·조로 줄여 적음. 10만 원 미만은 87,324원처럼 원 단위 그대로 · eok 억 단위 숫자 · usd 달러 금액을 $745.6K·$1.2M처럼 · count 개수, 단위는 unit · pct 퍼센트 숫자(3.4는 3.4%), 증감은 %p · days 일수), decimals(소수 자릿수, 비우면 카드가 정함), better(up · down · neutral), labels(기간 이름, 값과 같은 길이. 값이 없는 기간은 값을 null로), lang(en이면 카드가 직접 적는 문구가 영어), theme. 컨트롤: label(화면 낭독기가 읽는 이름. 화면에는 그리지 않음), name(컨트롤이 보내는 이벤트의 detail.name). 카드마다의 필드는 카드 코드의 예시 JSON과 ${at}에 있다.`,
  '넘친 양, 비중, 순위, 증감, 합계는 카드가 계산하므로 JSON에 적지 않는다. 금액은 미리 반올림하거나 천·백만 단위로 나누지 않고 원래 값을 넣는다.',
  '차트 카드는 화면에 보이면 한 번 재생하고 마지막 장면에서 멈춘다. 멈춘 장면만으로 바르게 읽힌다. 움직임이 데이터의 뜻이라 운영체제의 동작 줄이기 설정과 상관없이 재생한다. 재생 중에 마우스를 올리거나 키보드로 포커스하면 멈추지 않고 곧바로 마지막 장면까지 간다. 덜 그려진 차트에는 읽을 값이 없기 때문이다. Bump Race만 보이던 기간에서 멈춘다. 기간마다가 다 그려진 순위이기 때문이다. 다시 보기 단추나 재생 단추를 둔다. 감싼 요소에 data-vzb-loop를 붙이면 되풀이하지만, 계속 움직이는 카드는 옆 카드를 읽기 어렵게 하므로 갤러리 같은 전시 화면에만 쓴다. Sankey Trace만 예외다. 전체 장면이 회색 띠뿐이라, 보는 사람이 고르기 전까지 가운데 노드를 차례로 짚는다. `"tour": false`로 적으면 전체 장면에 멈춘다.',
  '카드는 HTML 문서에 그대로 붙이는 조각이다. innerHTML이나 React의 dangerouslySetInnerHTML로 넣으면 카드의 <script>가 실행되지 않는다.',
]);
// Connecting controls and charts: the page script between them. The example is the one the plugin preview runs (DEMO below).
const CONNECT = {
  ko: {
    title: '컨트롤과 차트 잇기',
    intro: '컨트롤과 차트는 서로를 모른다. 페이지의 짧은 스크립트가 컨트롤의 이벤트를 받아 차트 카드의 JSON을 바꿔 적는다.',
    list: [
      '컨트롤은 값이 바뀔 때마다 카드에서 `vzb-change` 이벤트를 보낸다(위로 전달되므로 `document`에서 받는다). `detail`은 `{ name, value }`이고 `name`은 그 컨트롤 JSON의 `name`이다. Date Picker와 Period Stepper의 `value`는 `["시작", "끝"]` 날짜 글자(YYYY-MM-DD, 끝일 포함), Range Slider의 `value`는 `[시작, 끝]` 숫자, Filter Chips와 Select Menu의 `value`는 고른 항목을 `options` 순서대로 담은 배열(Select Menu가 `"mode": "one"`이면 이름 하나), Segment Toggle의 `value`는 고른 항목의 이름 하나, Toggle Switch의 `value`는 `true` · `false`다. 지금 값은 카드의 `data-vzb-value` 속성에도 JSON으로 적혀 있다.',
      '컨트롤은 처음 그릴 때는 이벤트를 보내지 않는다. 컨트롤의 `value`와 차트의 JSON을 처음부터 같은 조건으로 적는다.',
      '차트 카드는 안의 `<script type="application/json">` 글자가 바뀌면 그 카드만 다시 그린다. 페이지가 거르기 전의 전체 데이터를 들고 있다가, 이벤트를 받으면 거른 결과로 차트의 JSON을 만들어 바꿔 적는다. 다시 그린 카드는 처음부터 재생하지 않고, 보는 사람이 고른 기간과 항목은 그대로 둔다. Bar Overflow는 화면에 있던 막대가 그 자리와 높이에서 새 값으로 옮겨 간다. 같은 이름의 기간이 같은 막대이므로 거를 때 `labels`의 이름은 바꾸지 않는다. Bar Unstack도 막대와 조각이 같은 방식으로 옮겨 가고, 같은 이름의 계열이 같은 조각이므로 `series`의 이름도 바꾸지 않는다(보는 사람이 내려 둔 계열은 이어 간다). Funnel Stretch는 칸마다 물이 있던 높이에서 새 높이로 옮겨 가고, 알약의 비율과 칸 아래의 값이 물을 따라 바뀐다. 같은 자리의 같은 이름이 같은 단계이므로 거를 때 `items`의 단계와 순서는 그대로 두고 값만 바꾼다(단계의 수가 달라지면 옮겨 가지 않고 바로 그린다). Waterfall Pull은 막대마다 닿아 있던 높이에서 새 높이로 옮겨 가고, 잇는 점 · 막대 끝의 이름과 값 · 끝 막대의 말풍선이 따라가며, 보는 사람이 끝 막대 앞으로 끌어온 막대는 이어 간다. 이것도 같은 자리의 같은 이름이 같은 항목이므로 `items`의 항목과 순서는 그대로 두고 값만 바꾼다(항목의 수가 달라지면 바로 그린다). Waffle Flip은 고른 기간에서 달라진 칸만 차례로 뒤집히고, 큰 숫자 · 범례 · 증감 배지가 칸을 따라 바뀐다. 같은 이름의 항목이 같은 순서로 있어야 같은 칸이므로 `items`의 항목과 순서는 그대로 두고 값만 바꾼다(이름이나 순서가 달라지면 바로 그린다). Bump Race는 화면에 있던 선이 새 순위 자리로 옮겨 가고 이름표의 순위가 따라 바뀐다. 같은 이름의 항목이 같은 선이므로 거를 때 `items`의 이름은 바꾸지 않는다(새 항목은 제자리에서 나타나고 빠진 항목은 흐려지며 사라진다). `labels`가 달라지면 옮겨 가지 않고 바로 그린다. Butterfly Fold는 접고 펴지 않고 막대가 있던 길이에서 새 길이로 옮겨 가며, 막대 끝의 값과 합계가 함께 바뀐다. 같은 이름의 항목이 같은 줄이므로 `items`의 순서를 바꾸면 줄이 새 자리로 옮겨 간다(새 항목은 가운데에서 자라고 빠진 항목은 흐려지며 사라진다). `groups`가 달라지면 옮겨 가지 않고 바로 그린다. Donut Tick은 조각이 있던 크기에서 새 크기로 옮겨 가고, 짚은 조각은 가는 동안에도 12시에서 시작한다. 같은 이름의 항목이 같은 순서로 있어야 같은 조각이므로 거를 때 `items`의 항목과 순서는 그대로 두고 값만 바꾼다(항목이나 순서가 달라지면 바로 그린다). Line Cross는 선의 점마다 있던 높이에서 새 높이로 옮겨 가고, 엇갈린 자리의 고리는 가는 동안 두 선이 실제로 만나는 자리를 따라간다. 같은 이름의 항목이 같은 선이다(새 항목은 제자리에서 나타나고 빠진 항목은 흐려진다). `labels`가 달라지면 옮겨 가지 않고 바로 그린다. Heatmap Slice는 막대가 있던 길이에서 새 길이로, 칸이 있던 단계의 색에서 새 단계의 색으로 옮겨 가고, 보는 사람이 짚은 칸(짚지 않았으면 전체 장면)은 그대로 둔다. 거를 때 `rows`와 `cols`는 그대로 두고 `values`만 바꾼다(`rows`나 `cols`가 달라지면 바로 그린다). Sankey Trace는 노드가 있던 자리 · 높이에서, 띠가 있던 자리 · 폭에서 새 값으로 옮겨 가고 노드의 값이 따라 바뀐다. 같은 이름의 노드, 같은 출발 · 도착의 띠가 같은 그림이므로 거를 때는 `links`의 이름은 그대로 두고 값만 바꾼다(새 노드와 띠는 제자리에서 나타나고 빠진 것은 흐려지며, 열의 수가 달라지면 옮겨 가지 않고 바로 그린다). Heatmap Ripple은 칸의 숫자가 있던 값에서 새 값으로 옮겨 가고 색은 그 숫자를 따라 바뀌며, 보는 사람이 짚은 기준 칸은 이어 간다. 같은 이름의 행과 열이 같은 칸이므로 `rows`와 `cols`의 이름은 그대로 두고 값만 바꾼다(이름이 달라지면 바로 그린다). Area Brush는 선의 점마다 있던 높이에서 새 높이로 옮겨 가고, 머리의 숫자와 배지는 화면의 선 끝 높이를 따라 바뀐다. 같은 이름의 기간이 같은 점이므로 거를 때 `labels`의 이름은 바꾸지 않는다(`labels`가 달라지면 옮겨 가지 않고 바로 그린다). Treemap Drill은 칸이 있던 자리와 크기에서 새 자리와 크기로 옮겨 가고, 보는 사람이 들어간 그룹은 그대로 둔다. 같은 그룹 이름과 칸 이름이 같은 칸이므로 거를 때 이름은 바꾸지 않는다(새 칸은 제자리에서 자라고 빠진 칸은 흐려진다). 카드 크기가 달라지면 바로 그린다. Scatter Spotlight는 점 · 추세선 · 띠가 화면에 있던 자리에서 새 자리로 옮겨 가고, 넘친 점과 넘친 양이 화면을 따라 바뀌며, 새로 띠를 넘친 점만 한 번 깜빡인다. 같은 이름의 점이 같은 점이므로 거를 때 `points`의 `name`은 바꾸지 않는다(새 점은 제자리에서 나타나고 빠진 점은 흐려지며, 카드 크기가 달라지면 바로 그린다). Gauge Sweep는 호와 목표 눈금이 화면의 각도에서 새 값으로 옮겨 가고 가운데 숫자 · 차이 · 배지가 따라 바뀐다(`min` · `max`가 함께 바뀌어도 화면의 각도로 한 방향으로만 간다). Box Plot Peek는 상자 · 중앙값 · 수염이 화면의 높이에서 새 값으로 옮겨 가고 아래 줄의 숫자가 따라 바뀐다. 같은 이름의 그룹이 같은 상자이므로 거를 때 `groups`의 `name`은 바꾸지 않는다(새 그룹은 0의 자리에서 자라고 빠진 그룹은 흐려진다).',
      '걸러서 남은 것이 없으면 빈 배열을 준다. Bar Overflow · Bar Unstack · Area Brush는 `"labels": []`, Waffle Flip · Bump Race · Waterfall Pull · Funnel Stretch · Butterfly Fold · Donut Tick · Line Cross · Treemap Drill은 `"items": []`, Scatter Spotlight는 `"points": []`, Box Plot Peek는 `"groups": []`, Sankey Trace는 `"links": []`, Heatmap Slice와 Heatmap Ripple은 `"rows": []`(`cols`나 `values`가 빈 배열이어도 같다)이면 오류 대신 빈 화면을 그린다. Gauge Sweep는 `"value": null`이면 같은 빈 화면을 그린다.',
      '같은 종류의 카드를 두 장 쓰면 카드마다 id를 준 요소로 감싸고 그 id로 가려 쓴다(아래 예시의 `#spend`).',
      'Download Button은 `target`에 적은 종류(`data-vzb`)의 카드 가운데 페이지에서 처음 만나는 카드의 지금 JSON을 받는다. 그래서 컨트롤로 거른 뒤의 값이 그대로 내려간다. 받기 전에 `vzb-download` 이벤트(`detail: { name, target, format, filename, rows }`)를 보내고, 페이지가 `preventDefault()`를 부르면 파일을 만들지 않으므로 서버에서 원본을 받는 화면도 같은 단추를 쓸 수 있다.',
    ],
    code: `<div><!-- Filter Chips 카드 코드: "name": "channel" --></div>
<div id="spend"><!-- Bar Overflow 카드 코드 --></div>
<script>
// 페이지가 들고 있는 전체 데이터: 기간 이름과, 채널마다의 월별 값
const LABELS = ['25.11', '25.12', '26.01'];
const SPEND = { SNS: [8600000, 16200000, 9700000], 검색: [9500000, 10300000, 10100000] };
document.addEventListener('vzb-change', (e) => {
  if (e.detail.name !== 'channel') return;
  const picked = e.detail.value;   // 고른 채널들
  const src = document.querySelector('#spend .vzb-card script[type="application/json"]');
  const d = JSON.parse(src.textContent);
  d.labels = picked.length ? LABELS : [];   // 고른 것이 없으면 빈 배열: 카드가 빈 화면을 그린다
  d.values = d.labels.map((_, t) => picked.reduce((sum, c) => sum + SPEND[c][t], 0));
  src.textContent = JSON.stringify(d);   // 글자가 바뀌면 카드가 다시 그린다
});
</script>`,
  },
  en: {
    title: 'Connecting controls and charts',
    intro: 'Controls and charts do not know each other. A short page script takes a control\'s event and rewrites the chart card\'s JSON.',
    list: [
      'A control sends a `vzb-change` event from its card whenever its value changes (it bubbles, so listen on `document`). `detail` is `{ name, value }`, where `name` is the `name` in that control\'s JSON. Date Picker\'s and Period Stepper\'s `value` is `["start", "end"]` as date strings (YYYY-MM-DD, the end date included); Range Slider\'s `value` is `[from, to]` as numbers; Filter Chips\' and Select Menu\'s `value` is the picked items in the order of `options` (one name when Select Menu has `"mode": "one"`); Segment Toggle\'s `value` is the name of the picked item; Toggle Switch\'s `value` is `true` or `false`. The current value is also on the card, as JSON in its `data-vzb-value` attribute.',
      'A control sends nothing when it first draws. Write the control\'s `value` and the chart\'s JSON for the same starting condition.',
      'A chart card redraws by itself when the text of its `<script type="application/json">` changes. The page keeps the full data; on an event it filters the data, builds the chart\'s JSON from the result and writes it back. The redrawn card does not play from the start, and it keeps the period and the item the viewer picked. Bar Overflow moves the bars on screen from where they are to the new values; a period with the same name is the same bar, so keep the names in `labels` unchanged when you filter. Bar Unstack moves its bars and segments the same way, and a series with the same name is the same segment, so keep the names in `series` unchanged too (the series the viewer set on the baseline stays there). Funnel Stretch moves the water in each cell from where it stands to the new level, and the share on the pill and the value under the cell follow the water; a stage with the same name in the same place is the same stage, so keep the stages and their order in `items` and change only the values (when the number of stages changes, it draws at once). Waterfall Pull moves each bar from the level it reached to the new level, the dots, the name and value at each bar end and the bubble of the last bar follow, and a bar the viewer pulled in front of the end bar stays there; here too an item with the same name in the same place is the same item, so keep the items and their order in `items` and change only the values (when the number of items changes, it draws at once). Waffle Flip flips only the cells that differ in the picked period, one after another, and the big number, the legend and the change badge follow the cells; items with the same names in the same order are the same cells, so keep the items and their order in `items` and change only the values (when a name or the order changes, it draws at once). Bump Race moves the lines on screen to their new ranks, and the rank on each label follows; an item with the same name is the same line, so do not rename `items` when filtering (a new item appears in place and a removed one fades out). When `labels` change, it draws at once. Butterfly Fold does not fold again: the bars move from their length on screen to the new one, and the values at the bar ends and the totals change with them; an item with the same name is the same row, so reordering `items` moves the rows to their new places (a new item grows from the centre and a removed one fades out). When `groups` change, it draws at once. Donut Tick moves each slice from its size on screen to the new size, and the picked slice keeps starting at 12 o\'clock on the way; an item with the same name in the same order is the same slice, so keep the items and their order in `items` and change only the values (when the items or their order change, it draws at once). Line Cross moves every point of a line from its height on screen to the new height, and the ring on a crossover follows the place where the two lines actually meet on the way; an item with the same name is the same line (a new item appears in place and a removed one fades out). When `labels` change, it draws at once. Heatmap Slice moves the bars from their lengths on screen to the new lengths and the cells from their color steps to the new steps, and keeps the cell the viewer picked (or the overall view when none is picked). Keep `rows` and `cols` and change only `values` when filtering (when `rows` or `cols` change, it draws at once). Sankey Trace moves the nodes from their positions and heights on screen and the bands from their positions and widths to the new values, and the values of the nodes follow. A node with the same name and a band with the same source and target are the same drawing, so keep the names in `links` and change only the values when filtering (a new node or band appears in place and a removed one fades; when the number of columns changes, it draws at once). Heatmap Ripple moves the numbers in the cells from the values on screen to the new ones, the colors follow those numbers, and the reference cell the viewer picked is kept. A row and a column with the same name are the same cell, so keep the names in `rows` and `cols` and change only the values (when a name changes, it draws at once). Area Brush moves every point of the line from its height on screen to the new height, and the number and the badge in the header follow the height of the line end on screen; a period with the same name is the same point, so do not rename `labels` when filtering (when `labels` change, it draws at once). Treemap Drill moves each tile from its place and size on screen to the new ones and keeps the group the viewer went into; a tile with the same group name and tile name is the same tile, so keep the names when filtering (a new tile grows in place and a removed one fades out). When the card size changes, it draws at once. Scatter Spotlight moves the dots, the trend line and the band from where they stand on screen to their new places, the dots outside the band and how far they go follow the screen, and only a dot newly outside the band blinks once; a dot with the same name is the same dot, so keep each `name` in `points` when filtering (a new dot appears in place and a removed one fades; when the card size changes, it draws at once). Gauge Sweep moves the arc and the goal tick from their angles on screen to the new value, and the center number, the gap and the badge follow (the angle on screen goes one way even when `min` and `max` change too). Box Plot Peek moves the boxes, medians and whiskers from their heights on screen to the new values, and the numbers on the line below follow; a group with the same name is the same box, so keep each `name` in `groups` when filtering (a new group grows from 0 and a removed one fades out).',
      'When the filter leaves nothing, give an empty array. Bar Overflow, Bar Unstack and Area Brush draw an empty state for `"labels": []`, and Waffle Flip, Bump Race, Waterfall Pull, Funnel Stretch, Butterfly Fold, Donut Tick, Line Cross and Treemap Drill for `"items": []`, and Scatter Spotlight for `"points": []`, and Box Plot Peek for `"groups": []`, and Sankey Trace for `"links": []`, and Heatmap Slice and Heatmap Ripple for `"rows": []` (an empty `cols` or `values` does the same), instead of an error. Gauge Sweep draws the same empty state for `"value": null`.',
      'With two cards of the same kind on a page, wrap each in an element with an id and address it through that id (`#spend` in the example).',
      'Download Button downloads the current JSON of the first card on the page whose `data-vzb` is its `target`, so the file holds what the controls left on screen. Before that it sends a `vzb-download` event (`detail: { name, target, format, filename, rows }`); if the page calls `preventDefault()`, the card makes no file, so a screen that gets the source data from a server can use the same button.',
    ],
    code: `<div><!-- the Filter Chips card code, with "name": "channel" --></div>
<div id="spend"><!-- the Bar Overflow card code --></div>
<script>
// The full data the page holds: the period names and the monthly values of each channel.
const LABELS = ["Nov '25", "Dec '25", "Jan '26"];
const SPEND = { Social: [8600, 16200, 9700], Search: [9500, 10300, 10100] };
document.addEventListener('vzb-change', (e) => {
  if (e.detail.name !== 'channel') return;
  const picked = e.detail.value;   // the channels picked
  const src = document.querySelector('#spend .vzb-card script[type="application/json"]');
  const d = JSON.parse(src.textContent);
  d.labels = picked.length ? LABELS : [];   // nothing picked: an empty array, and the card draws its empty state
  d.values = d.labels.map((_, t) => picked.reduce((sum, c) => sum + SPEND[c][t], 0));
  src.textContent = JSON.stringify(d);   // the card redraws when this text changes
});
</script>`,
  },
};

// llms.txt: what the cards are, how to use them, every card with its plain-text code address and rules, and how to connect
// controls to charts. One per language.
const txt = (id, L) => `${SITE}${L.base}/cards/${id}.txt`;
const cardLine = (v, L) => { const c = L.cat[v.cat]; return `- [${v.name}](${txt(v.id, L)})${isControl(v) ? '' : ` · ${c.name}${c.guide ? ` (${c.guide.url})` : ''}`}: ${plain(v.when)} ${L.lang === 'en' ? 'Rules:' : '규칙:'} ${v.rules.map(plain).join(' ')}`; };
for (const L of LOCALES) {
  const en = L.lang === 'en', C = CONNECT[L.lang], F = FIT[L.lang];
  const llms = en ? `# Vizney Blocks

> Charts you read through their motion and the dashboard controls that go with them, as copy-paste HTML cards: ${L.charts.length} charts and ${L.controls.length} controls (${VERSION}). One card is an HTML snippet that bundles <style>, a JSON data block and <script>; paste it inside <body> and it draws itself. Change only the values in the card's <script type="application/json">. ${NOTICE}.

How to use:
- Pick a card by what it shows (the first sentences of each card below). The cards on this page are all there are; when none fits, draw that part yourself and say so, rather than bending a card. Card names describe the shape, not the metric, so put what the values are in the JSON title.
${RULES('from the links (.txt) below', 'in its rules below', 'en').map((x) => `- ${x}`).join('\n')}
- Coding agents can install the skill (the same cards and rules): ${SKILL_CMD}
- Gallery: ${SITE}/ · Korean: ${SITE}/ko/ (llms.txt: ${SITE}/ko/llms.txt) · Source: ${REPO}

## Charts

Each chart card belongs to a chart type of the Vizney chart guide (${L.guide}); its motion is what the data means, not decoration.

${L.charts.map((v) => cardLine(v, L)).join('\n')}

## Controls

${plain(L.cat.control.intro)}

${L.controls.map((v) => cardLine(v, L)).join('\n')}

## ${C.title}

${C.intro}

${C.list.map((x) => `- ${plain(x)}`).join('\n')}

\`\`\`html
${C.code}
\`\`\`

## ${F.title}

${F.intro}

${F.list.map((x) => `- ${plain(x)}`).join('\n')}

\`\`\`html
${F.code}
\`\`\`
` : `# Vizney Blocks

> 움직임으로 읽는 차트와 대시보드 컨트롤을 담은, 복사해 붙여 쓰는 HTML 카드: 차트 ${L.charts.length}종과 컨트롤 ${L.controls.length}종(${VERSION}). 카드 하나는 <style>, 데이터 JSON, <script>를 한데 묶은 HTML 조각이며, <body> 안에 붙여 넣으면 그려진다. 데이터는 카드 안 <script type="application/json">의 값만 바꾼다. ${NOTICE}.

쓰는 법:
- 카드는 무엇을 보여 주는지로 고른다(아래 카드마다의 첫 문장들). 이 문서에 있는 카드가 전부다. 맞는 카드가 없으면 카드를 억지로 맞추지 말고 그 부분은 직접 그린 뒤 그렇게 했다고 알린다. 카드 이름은 지표가 아니라 모양이므로, 무엇의 값인지는 JSON의 title에 적는다.
${RULES('아래 링크(.txt)의', '아래 그 카드의 규칙').map((x) => `- ${x}`).join('\n')}
- 코딩 에이전트에는 스킬로 설치한다(같은 카드와 규칙): ${SKILL_CMD}
- 갤러리: ${SITE}/ko/ · 영어: ${SITE}/ (llms.txt: ${SITE}/llms.txt) · 소스: ${REPO}

## 차트

차트 카드는 Vizney 차트 가이드(${L.guide})의 차트 종류에 속하고, 움직임은 꾸밈이 아니라 데이터의 뜻이다.

${L.charts.map((v) => cardLine(v, L)).join('\n')}

## 컨트롤

${plain(L.cat.control.intro)}

${L.controls.map((v) => cardLine(v, L)).join('\n')}

## ${C.title}

${C.intro}

${C.list.map((x) => `- ${plain(x)}`).join('\n')}

\`\`\`html
${C.code}
\`\`\`

## ${F.title}

${F.intro}

${F.list.map((x) => `- ${plain(x)}`).join('\n')}

\`\`\`html
${F.code}
\`\`\`
`;
  writeFileSync(join(docs, L.base, 'llms.txt'), llms);
  // tokens.css at a stable address: the variable list with what each one does, for people and AI tools to re-declare in :root.
  writeFileSync(join(docs, L.base, 'tokens.css'), `/* Vizney Blocks ${VERSION} · ${NOTICE} · ${en ? 'the same content as the :where(:root) block in the card code' : '카드 코드 안의 :where(:root) 블록과 같은 내용'} */\n${tokensBy[L.lang]}\n`);
}

// Worked examples for the skill: src/skill/examples/*.md are copied beside SKILL.md, and both skill files list them.
const EXAMPLES = readdirSync(join(root, 'src/skill/examples')).filter((f) => f.endsWith('.md')).sort().map((file) => {
  const md = readFileSync(join(root, 'src/skill/examples', file), 'utf8');
  const [, title] = md.match(/^# (.+)$/m);
  const desc = md.split('\n\n')[1].split('. ')[0].replace(/ 예시다$/, ' 예시');
  return { file, title, desc };
}).sort((a, b) => a.title.localeCompare(b.title));

// Skill for coding agents (Agent Skills format, skills/<name>/SKILL.md), installed with `npx skills add yehwanhwang/vizney-blocks`.
// It lists the cards, sends the agent to the plain-text card code instead of rewriting it, and carries the rules, the way to
// connect controls to charts and a checklist. The steps run: pick → check and assume → download → JSON → paste → connect → check.
const SKILL_DESC = `Vizney Blocks(blocks.vizney.com)의 HTML 카드로 움직임으로 읽는 차트와 대시보드 컨트롤을 화면에 넣는다. 차트(${namesOf(KO.charts)})를 그리거나 컨트롤(${namesOf(KO.controls)})을 둘 때, 사용자가 Vizney Blocks를 언급할 때 쓴다. 카드 코드는 그대로 두고 JSON 데이터만 바꾸며, 컨트롤과 차트는 짧은 페이지 스크립트로 잇는다.`;
const SKILL_DESC_EN = `Add charts read through their motion and dashboard controls to an HTML page with Vizney Blocks (blocks.vizney.com) cards. Use it to draw one of the charts (${namesOf(ENL.charts)}) or add one of the controls (${namesOf(ENL.controls)}), or when the user mentions Vizney Blocks. Keep the card code, change only its JSON data, and connect controls to charts with a short page script.`;
const skillCards = (L) => `### ${L.lang === 'en' ? 'Charts' : '차트'}

${L.charts.map((v) => `- ${v.name} (\`${v.id}\`) · ${L.cat[v.cat].name} — ${plain(v.when)}`).join('\n')}

### ${L.lang === 'en' ? 'Controls' : '컨트롤'}

${L.controls.map((v) => `- ${v.name} (\`${v.id}\`) — ${plain(v.when)}`).join('\n')}`;
const skillPage = (lang) => (lang === 'en' ? `<!doctype html>
   <html lang="en">
   <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ad spend</title></head>
   <body style="margin:0; padding:24px; background:#f4f5f7;">
   <h1 style="margin:0; font:700 22px/1.4 var(--vzb-font); color:var(--vzb-ink);">Ad spend</h1>
   <p style="margin:2px 0 16px; font:400 14px/1.5 var(--vzb-font); color:var(--vzb-muted);">As of November 2026 · Data source</p>
   <!-- Filter bar: a control draws no title, so the page names it. Give each control a slot with a width. -->
   <div style="display:grid; grid-template-columns:minmax(0, 1fr) auto; align-items:end; gap:16px 24px; margin-bottom:16px; padding:16px 20px; border-radius:16px; background:#ffffff;">
   <div><div style="margin-bottom:8px; font:500 12px/16px var(--vzb-font); color:var(--vzb-muted);">Channel</div><!-- the Filter Chips card code --></div>
   <div><!-- the Download Button card code, with "align": "end" --></div>
   </div>
   <!-- Charts: paste the chart card code, one card per grid cell. Wrap a card the script must find in an element with an id. -->
   <div style="${GRID};">
   <div id="spend"><!-- the Bar Overflow card code --></div>
   </div>
   </body>
   </html>` : `<!doctype html>
   <html lang="ko">
   <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>광고비 현황</title></head>
   <body style="margin:0; padding:24px; background:#f4f5f7;">
   <h1 style="margin:0; font:700 22px/1.4 var(--vzb-font); color:var(--vzb-ink);">광고비 현황</h1>
   <p style="margin:2px 0 16px; font:400 14px/1.5 var(--vzb-font); color:var(--vzb-muted);">2026년 11월 기준 · 데이터 출처</p>
   <!-- 필터 줄: 컨트롤은 제목을 그리지 않으므로 페이지가 이름을 적는다. 컨트롤마다 폭이 있는 자리를 준다. -->
   <div style="display:grid; grid-template-columns:minmax(0, 1fr) auto; align-items:end; gap:16px 24px; margin-bottom:16px; padding:16px 20px; border-radius:16px; background:#ffffff;">
   <div><div style="margin-bottom:8px; font:500 12px/16px var(--vzb-font); color:var(--vzb-muted);">채널</div><!-- Filter Chips 카드 코드 --></div>
   <div><!-- Download Button 카드 코드("align": "end") --></div>
   </div>
   <!-- 차트: 격자 한 칸에 차트 카드 코드를 하나씩 붙인다. 스크립트가 찾아야 하는 카드는 id를 준 요소로 감싼다. -->
   <div style="${GRID};">
   <div id="spend"><!-- Bar Overflow 카드 코드 --></div>
   </div>
   </body>
   </html>`);
const skill = `<!-- Vizney Blocks 스킬의 한국어판. 스킬 입구는 같은 폴더의 SKILL.md(영어)이고, 한국어로 일할 때 이 파일을 따른다. ${SKILL_DESC} -->

# Vizney Blocks 카드로 화면 만들기

> 스킬의 한국어판이다. 영어판은 같은 폴더의 \`SKILL.md\`다. 순서, 카드 목록, 규칙, 체크리스트는 같은 원본에서 만들어져 내용이 같고, 카드 코드 주소(\`/ko/cards/\`)와 카드 문구가 한국어다.

Vizney Blocks는 움직임으로 읽는 차트와 대시보드 컨트롤을 담은, 복사해 붙여 쓰는 HTML 카드 모음이다(${VERSION}, MIT License). 카드 하나는 \`<style>\`, 데이터 JSON, \`<script>\`를 묶은 HTML 조각이라 설치할 라이브러리가 없다. 넘친 양 · 비중 · 순위 같은 계산과 색 · 강조 · 움직임은 카드가 Vizney 차트 가이드의 규칙대로 맡는다. 그래서 카드 코드는 그대로 두고 JSON 값만 바꾼다. 카드가 정하는 것은 그 차트를 바르게 그리는 방법이고, 화면에 무엇을 둘지는 화면을 만드는 쪽이 정한다.

## 카드

지금 있는 카드는 차트 ${KO.charts.length}종과 컨트롤 ${KO.controls.length}종이 전부다. 요청에 맞는 카드가 없으면 카드를 억지로 맞추지 않는다. 그 부분은 직접 만들고, 카드로 만들지 않았다고 사용자에게 알린다.

${skillCards(KO)}

카드마다의 규칙과 필드는 ${SITE}/ko/llms.txt 의 그 카드 줄에 있다. 카드를 쓰기 전에 그 줄을 읽는다.

## 순서

1. 화면에 둘 것을 적고, 위 "카드"에서 쓰임이 맞는 카드를 고른다. 카드 이름은 지표가 아니라 모양이므로, 무엇의 값인지는 JSON의 \`title\`에 적는다.
2. 카드마다 기간, \`format\`, \`better\`와 그 카드에 필요한 값(한도, 두 기간, 짚을 항목)을 확인한다. 요청과 데이터에서 알 수 없는 것만 모아 한 번에 묻는다(하나씩 묻지 않는다). 답을 받을 수 없으면 가장 그럴듯한 값으로 가정하고, 가정을 한 줄로 적은 뒤 계속한다.
3. 카드 코드를 내려받는다. \`${SITE}/ko/cards/<카드 id>.txt\`가 카드 코드 원문이다(카드 문구가 한국어). 코드를 다시 쓰거나 줄이지 말고 받은 그대로 쓴다. 내려받을 수 없으면 사용자에게 그 주소의 내용을 붙여 달라고 한다.

   \`\`\`bash
   curl -fsSL ${SITE}/ko/cards/${GALLERY[0]}.txt -o ${GALLERY[0]}.html
   \`\`\`

4. 카드 안 \`<script type="application/json">\`과 \`</script>\` 사이의 JSON 값만 바꾼다. 필드는 카드 코드에 든 예시 JSON이 기준이다. 예시에 없는 필드는 아래 규칙의 공통 필드와, llms.txt의 그 카드 줄에 이름이 나온 것만 더한다. 영어 화면이면 \`"lang": "en"\`을 더한다.
5. 카드를 한 HTML 문서에 붙인다. 컨트롤은 차트 위 필터 줄에, 차트는 격자에 둔다.

   \`\`\`html
   ${skillPage('ko')}
   \`\`\`

6. 컨트롤을 두었으면 아래 "${CONNECT.ko.title}"대로 페이지 스크립트를 쓴다.
7. 브라우저에서 열어 아래 "체크리스트"를 거친다. 완성한 파일을 넘길 때 가정 줄을 다시 알린다.

## 규칙

${RULES('내려받은', 'llms.txt의 그 카드 줄').map((x) => `- ${x}`).join('\n')}
- 낮을수록 좋은 지표는 \`"better": "down"\`으로 둔다. Waffle Flip은 줄어든 쪽이 초록 배지가 되고, Bump Race는 작은 값이 1위가 된다.
- 월별 추이는 데이터가 있으면 13개월을 넣는다. 처음과 마지막이 같은 달이라 전년 동월과 견줄 수 있다.
- 기간 이름은 \`25.09\`, \`3Q26\`처럼 짧게 적는다. 길면 막대 아래와 구간 막대 아래에서 잘리거나 서로 붙는다.
- 항목 이름(채널, 상품 등)은 화면 전체에서 한 언어로 맞춘다. 번역하면 모두 번역하고, 원문을 쓰면 모두 원문으로 둔다.

## ${CONNECT.ko.title}

${CONNECT.ko.intro}

${CONNECT.ko.list.map((x) => `- ${x}`).join('\n')}

\`\`\`html
${CONNECT.ko.code}
\`\`\`

## ${FIT.ko.title}

${FIT.ko.intro}

${FIT.ko.list.map((x) => `- ${x}`).join('\n')}

\`\`\`html
${FIT.ko.code}
\`\`\`

## 체크리스트

완성한 파일을 넘기기 전에 하나씩 확인한다. 하나라도 어긋나면 고친 뒤 다시 확인한다.

### 카드 코드

- [ ] 카드 코드는 내려받은 그대로이고, JSON 값만 바꿨다.
- [ ] 필드는 예시 JSON, 규칙의 공통 필드, llms.txt의 그 카드 줄에 나온 것만 썼다.
- [ ] 넘친 양, 비중, 순위, 증감, 합계를 JSON에 적지 않았고, 금액은 반올림하거나 나누지 않은 원래 값이다.
- [ ] 카드를 innerHTML이나 dangerouslySetInnerHTML로 넣지 않았다.

### 데이터

- [ ] \`labels\`와 \`values\`의 길이가 같고, 값이 없는 기간은 값이 \`null\`이다.
- [ ] 낮을수록 좋은 지표는 \`"better": "down"\`이다.
- [ ] Bar Overflow의 \`limit\`은 넘으면 안 되는 한도다. 넘을수록 좋은 목표에는 쓰지 않았다.
- [ ] 기간 이름은 짧고, 항목 이름은 화면 전체에서 한 언어다.

### 컨트롤

- [ ] 컨트롤마다 \`label\`(화면 낭독기가 읽는 이름)과 \`name\`(이벤트 이름)이 있다.
- [ ] 컨트롤의 \`theme\`이 놓인 자리의 바탕과 맞다.
- [ ] 컨트롤의 처음 \`value\`와 차트의 처음 JSON이 같은 조건이다.
- [ ] 값을 바꾸면 차트가 다시 그려지고, 모두 풀었다가 다시 골라도 돌아온다.
- [ ] Download Button의 \`target\`이 받을 카드의 \`data-vzb\`와 같다.

### 화면

- [ ] 브라우저 콘솔에 오류가 없고, 카드 안에 오류 문구(\`.vzb-error\`)가 없다.
- [ ] 폭 1280px과 390px에서 화면을 캡처해 잘리거나 겹친 글자가 없다.
- [ ] 화면의 서식에 맞췄다면 카드 코드는 그대로이고 :root(색 바탕 위 컨트롤은 그 줄의 .vzb-card) 변수만 적었으며, 콘솔에 대비 경고가 없다.
- [ ] 차트 카드는 한 번 재생하고 멈춘다. 계속 되풀이하게 두지 않았다(Sankey Trace가 고르기 전에 노드를 차례로 짚는 것은 그대로 둔다).
- [ ] 가정 줄을 사용자에게 알렸다.

## 예시

요청 하나를 고른 카드 · JSON 핵심 · 잇는 스크립트 · 확인 결과까지 따라간 예시다. 비슷한 요청을 받으면 먼저 읽는다.

${EXAMPLES.map((e) => `- [${e.title}](examples/${e.file}) — ${e.desc}`).join('\n')}

갤러리: ${SITE}/ (한국어 ${SITE}/ko/) · 소스: ${REPO}
`;
// The English skill: the same steps, cards, rules and checklist from the same sources, for agents working in English.
// It is SKILL.md, the entry; one skill folder keeps the install command and the plugin ID, and Korean work goes to SKILL.ko.md.
const skillEn = `---
name: vizney-blocks
description: ${JSON.stringify(`${SKILL_DESC_EN} 한국어 요청이나 한국어 화면에도 쓴다(한국어판 SKILL.ko.md).`)}
---

# Building screens with Vizney Blocks cards

> 한국어로 일할 때(사용자가 한국어로 요청하거나 화면 문구가 한국어일 때)는 같은 폴더의 \`SKILL.ko.md\`를 읽고 그것을 따른다. Working in Korean? Read \`SKILL.ko.md\` in this folder and follow it instead; it has the same steps and rules with the Korean card addresses.

Vizney Blocks is a set of copy-paste HTML cards: charts you read through their motion, and dashboard controls (${VERSION}, MIT License). One card is an HTML snippet that bundles \`<style>\`, a JSON data block and \`<script>\`, so there is no library to install. The card does the arithmetic (the amount over a limit, shares, ranks) and the colors, emphasis and motion, by the rules of the Vizney chart guide. So keep the card code and change only the JSON values. A card decides how to draw its chart correctly; what goes on the screen is up to whoever builds it.

## Cards

The cards are these ${ENL.charts.length} charts and ${ENL.controls.length} controls, and no others. When no card fits a request, do not bend one to it: build that part yourself and tell the user it is not a card.

${skillCards(ENL)}

Each card's rules and fields are in its line of ${SITE}/llms.txt. Read that line before using a card.

## Steps

1. Write down what the screen shows and pick the cards whose use fits in "Cards" above. Card names describe the shape, not the metric, so put what the values are in the JSON \`title\`.
2. For each card, check the period, \`format\`, \`better\` and the values that card needs (the limit, the two periods, the item to follow). Gather only what the request and the data do not tell you and ask it in one go (not one by one). If no answer can come, assume the most likely value, write the assumption on one line and go on.
3. Download the card code. \`${SITE}/cards/<card id>.txt\` is the card code as published (card text in English). Use it as received; do not rewrite or shorten it. If you cannot download it, ask the user to paste the content of that address.

   \`\`\`bash
   curl -fsSL ${SITE}/cards/${GALLERY[0]}.txt -o ${GALLERY[0]}.html
   \`\`\`

4. Change only the JSON values between \`<script type="application/json">\` and \`</script>\` in the card. The example JSON in the card code is the reference for fields. Add a field the example lacks only when it is a common field in the rules below or is named in that card's line in llms.txt.
5. Paste the cards into one HTML document: the controls in a filter bar above the charts, the charts in a grid.

   \`\`\`html
   ${skillPage('en')}
   \`\`\`

6. If the screen has controls, write the page script as in "${CONNECT.en.title}" below.
7. Open it in a browser and go through the "Checklist" below. When you hand over the file, repeat the assumptions.

## Rules

${RULES('you downloaded', 'in that card\'s line in llms.txt', 'en').map((x) => `- ${x}`).join('\n')}
- A metric where lower is better gets \`"better": "down"\`. Waffle Flip then shows a decrease as the green badge, and Bump Race ranks the smallest value first.
- A monthly trend gets 13 months when the data has them. The first and last are the same month, so the year-over-year comparison is visible.
- Keep period names short, like \`Sep '25\` or \`3Q26\`. Long ones clip or run together under the bars and under the scrubber.
- Keep item names (channels, products) in one language across the screen. Translate all of them or keep all of them as they are.

## ${CONNECT.en.title}

${CONNECT.en.intro}

${CONNECT.en.list.map((x) => `- ${x}`).join('\n')}

\`\`\`html
${CONNECT.en.code}
\`\`\`

## ${FIT.en.title}

${FIT.en.intro}

${FIT.en.list.map((x) => `- ${x}`).join('\n')}

\`\`\`html
${FIT.en.code}
\`\`\`

## Checklist

Go through it before handing over the file. If anything is off, fix it and check again.

### Card code

- [ ] The card code is as downloaded; only the JSON values changed.
- [ ] Fields are only those in the example JSON, the common fields in the rules, or that card's line in llms.txt.
- [ ] No amount over a limit, share, rank, change or total in the JSON, and amounts are raw values, not rounded or divided.
- [ ] No card was inserted with innerHTML or dangerouslySetInnerHTML.

### Data

- [ ] \`labels\` and \`values\` have the same length, and a period without a value has \`null\`.
- [ ] Lower-is-better metrics have \`"better": "down"\`.
- [ ] The \`limit\` of Bar Overflow is a limit not to cross. It is not used for a target, where more is better.
- [ ] Period names are short, and item names are in one language across the screen.

### Controls

- [ ] Every control has a \`label\` (the name screen readers read) and a \`name\` (the event name).
- [ ] Each control's \`theme\` matches the background it sits on.
- [ ] The first \`value\` of each control and the first JSON of the chart are for the same condition.
- [ ] Changing a value redraws the chart, and clearing everything and picking again brings it back.
- [ ] The \`target\` of Download Button is the \`data-vzb\` of the card to download.

### Screen

- [ ] No errors in the browser console, and no error message (\`.vzb-error\`) inside a card.
- [ ] Screenshots at 1280px and 390px show no clipped or overlapping text.
- [ ] If the screen's look was matched, the card code is untouched, only variables on :root (or on a colored bar's .vzb-card) were set, and the console shows no contrast warning.
- [ ] Chart cards play once and stop. None is left repeating (Sankey Trace pointing at its nodes in turn before a pick is as designed).
- [ ] The assumptions were shared with the user.

## Examples

A worked example that follows one request through the cards picked, the key JSON, the connecting script and the checks. It is written in Korean, but the judgments apply as they are.

${EXAMPLES.map((e) => `- [${e.title}](examples/${e.file})`).join('\n')}

Gallery: ${SITE}/ (Korean ${SITE}/ko/) · Source: ${REPO}
`;
mkdirSync(join(root, 'skills/vizney-blocks'), { recursive: true });
// SKILL.md (the entry agents and OpenDesign read) is English; SKILL.ko.md is the Korean edition it sends Korean work to.
writeFileSync(join(root, 'skills/vizney-blocks/SKILL.md'), skillEn);
writeFileSync(join(root, 'skills/vizney-blocks/SKILL.ko.md'), skill);
rmSync(join(root, 'skills/vizney-blocks/SKILL.en.md'), { force: true });
rmSync(join(root, 'skills/vizney-blocks/examples'), { recursive: true, force: true });
mkdirSync(join(root, 'skills/vizney-blocks/examples'), { recursive: true });
for (const e of EXAMPLES) copyFileSync(join(root, 'src/skill/examples', e.file), join(root, 'skills/vizney-blocks/examples', e.file));

// The same folder is an OpenDesign plugin (open-design.ai): open-design.json beside SKILL.md names the skill and the output
// surface, icon.svg is the card icon, and preview/index.html is a real output: the screen of the skill's steps (a filter bar
// over the charts) with the connecting script of CONNECT and full example data. Installed in OpenDesign with
// `od plugin install github:yehwanhwang/vizney-blocks/skills/vizney-blocks`; the community marketplace index
// (nexu-io/open-design, plugins/registry/community) points at this folder, so the manifest version follows VERSION.
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="2" width="13" height="13" rx="3" fill="#1b1b1b"/><rect x="17" y="2" width="13" height="13" rx="3" fill="#ff9500"/><rect x="2" y="17" width="13" height="13" rx="3" fill="#ffcc00"/><rect x="17" y="17" width="13" height="13" rx="3" fill="#ff2d55"/></svg>\n';
// No card counts here: OpenDesign's marketplace index copies this text, and the gallery grows one block at a time.
const PLUGIN_DESC = 'Copy-paste HTML cards for dashboards: charts read through their motion and the controls that filter them, built on the Vizney chart guide. Keep the card code, change only its JSON, and connect controls to charts with a short page script.';
const manifest = {
  $schema: 'https://open-design.ai/schemas/plugin.v1.json',
  specVersion: '1.0.0',
  name: 'vizney-blocks',
  title: 'Vizney Blocks',
  version: `${VERSION.slice(1).split('.').map(Number).join('.')}.0`, // semver: v1.00 → 1.0.0
  description: PLUGIN_DESC,
  description_i18n: { ko: '대시보드에 붙여 쓰는 HTML 카드. 움직임으로 읽는 차트와 그 차트를 거르는 컨트롤을 Vizney 차트 가이드의 판단으로 만들었습니다. 카드 코드는 그대로 두고 JSON만 바꾸며, 컨트롤과 차트는 짧은 페이지 스크립트로 잇습니다.' },
  license: 'MIT',
  author: { name: 'Yehwan Hwang · Vizney', url: SITE },
  homepage: SITE,
  icon: './icon.svg',
  plugin: { repo: `${REPO}/tree/main/skills/vizney-blocks` },
  tags: ['create', 'dashboard', 'chart', 'motion', 'controls', 'data-visualization', 'html', 'cards', 'korean'],
  compat: { agentSkills: [{ path: './SKILL.md' }] },
  od: {
    kind: 'skill',
    taskKind: 'new-generation',
    mode: 'prototype',
    scenario: 'operation',
    preview: { type: 'html', entry: './preview/index.html', motion: 'static' },
    useCase: {
      query: {
        en: 'Build a single-page HTML dashboard with Vizney Blocks cards: charts read through their motion and the controls that filter them. Keep each card\'s code, change only its JSON data, and connect the controls to the charts with a short page script.',
        ko: 'Vizney Blocks 카드로 한 페이지 HTML 대시보드를 만든다. 움직임으로 읽는 차트와 그 차트를 거르는 컨트롤을 쓰고, 카드 코드는 그대로 둔 채 JSON 데이터만 바꾸며, 컨트롤과 차트는 짧은 페이지 스크립트로 잇는다.',
        'zh-CN': '用 Vizney Blocks 卡片构建单页 HTML 仪表盘：通过动效阅读的图表，以及筛选这些图表的控件。保留卡片代码，只修改其 JSON 数据，并用一小段页面脚本把控件和图表连接起来。',
      },
    },
    context: { skills: [{ path: './SKILL.md' }] },
    capabilities: ['prompt:inject'],
  },
};
writeFileSync(join(root, 'skills/vizney-blocks/open-design.json'), `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(join(root, 'skills/vizney-blocks/icon.svg'), ICON);

const skeleton = (body) => `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n${body}</body></html>`;
// The preview: the English cards with their example data, Filter Chips and Download Button in a filter bar, Bar Overflow
// redrawn from the chips by the CONNECT script (with the full data), then Waffle Flip and Bump Race.
const DEMO = {
  labels: JSON.parse(r(vp('bar-overflow', 'en.json'))).labels,
  spend: { Social: [8600, 16200, 9700, 9700, 11900, 9100, 12900, 13300, 10000, 14500, 10100, 10000, 16400], Search: [9500, 10300, 10100, 10400, 12800, 10100, 8500, 8600, 10600, 15300, 11000, 10900, 10700], Display: [5500, 6000, 3600, 3500, 7200, 5800, 4900, 5000, 3700, 5200, 6200, 6200, 6200], Video: [5300, 5900, 3500, 3600, 4300, 5600, 4800, 5000, 3700, 5200, 3700, 6000, 6100], Affiliate: [2800, 5000, 3000, 3100, 3800, 2900, 2500, 4200, 3200, 4500, 3200, 3200, 3100], Retargeting: [2500, 2700, 1600, 2700, 3400, 2700, 2200, 2300, 1700, 4000, 2900, 2900, 2800] },
  budget: { Social: 12000, Search: 11200, Display: 5600, Video: 4800, Affiliate: 3600, Retargeting: 2800 },
};
// The card code with some JSON fields changed (the rest of the card untouched), as an agent following the skill would write it.
const withData = (code, change) => code.replace(/(<script type="application\/json">\n)([\s\S]*?)(\n<\/script>)/, (m, a, body, b) => a + json(change(JSON.parse(body))) + b);
const demoAll = Object.keys(DEMO.spend);
const demoPage = `<style>body{background:#f4f5f7}.vzb-demo{box-sizing:border-box;max-width:1120px;margin:0 auto;padding:24px}.vzb-demo h1{margin:0;font:700 22px/1.4 var(--vzb-font);color:var(--vzb-ink)}.vzb-demo .vzb-asof{margin:2px 0 16px;font:400 14px/1.5 var(--vzb-font);color:var(--vzb-muted)}.vzb-demo-bar{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:16px 24px;margin-bottom:16px;padding:16px 20px;border-radius:16px;background:#ffffff}.vzb-demo-lab{margin-bottom:8px;font:500 12px/16px var(--vzb-font);color:var(--vzb-muted)}.vzb-demo-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:16px}@media (min-width:760px){.vzb-demo-grid{grid-template-columns:minmax(0,3fr) minmax(0,2fr)}.vzb-demo-grid .is-wide{grid-column:1 / -1}}</style>
<div class="vzb-demo">
<h1>Ad spend</h1>
<p class="vzb-asof">Example data · pick channels to redraw Monthly Ad Spend; the download gets what is on screen</p>
<div class="vzb-demo-bar">
<div><div class="vzb-demo-lab">Channel</div>
${withData(ENL.byId['filter-chips'].code, (d) => ({ ...d, value: demoAll }))}</div>
<div>
${withData(ENL.byId['download-button'].code, (d) => ({ ...d, align: 'end' }))}</div>
</div>
<div class="vzb-demo-grid">
<div id="spend">
${withData(ENL.byId['bar-overflow'].code, (d) => ({ ...d, subtitle: 'All channels, against a $40K monthly budget' }))}</div>
<div>
${withData(ENL.byId['waffle-flip'].code, (d) => d)}</div>
<div class="is-wide">
${withData(ENL.byId['bump-race'].code, (d) => d)}</div>
</div>
</div>
<script>
// The full data the page holds: the period names, and the monthly spend and the monthly budget of each channel.
const LABELS = ${JSON.stringify(DEMO.labels)};
const SPEND = ${JSON.stringify(DEMO.spend)};
const BUDGET = ${JSON.stringify(DEMO.budget)};
document.addEventListener('vzb-change', (e) => {
  if (e.detail.name !== 'channel') return;
  const picked = e.detail.value;   // the channels picked
  const src = document.querySelector('#spend .vzb-card script[type="application/json"]');
  const d = JSON.parse(src.textContent);
  d.labels = picked.length ? LABELS : [];   // nothing picked: an empty array, and the card draws its empty state
  d.values = d.labels.map((_, t) => picked.reduce((sum, c) => sum + SPEND[c][t], 0));
  d.limit = picked.reduce((sum, c) => sum + BUDGET[c], 0);
  d.subtitle = !picked.length ? 'No channel picked' : (picked.length === ${demoAll.length} ? 'All channels' : picked.join(', ')) + ', against a $' + d.limit / 1000 + 'K monthly budget';
  src.textContent = JSON.stringify(d);   // the card redraws when this text changes
});
</script>
`;
mkdirSync(join(root, 'skills/vizney-blocks/preview'), { recursive: true });
writeFileSync(join(root, 'skills/vizney-blocks/preview/index.html'), skeleton(demoPage));

// Domain, Jekyll off, icon, font license, share image, sitemap.
writeFileSync(join(docs, 'CNAME'), 'blocks.vizney.com\n');
writeFileSync(join(docs, '.nojekyll'), '');
// Favicon: the Vizney icon of the blog (vizney_icon_b_v2.png), so a tab looks the same on every Vizney site.
for (const f of ['favicon.png', 'favicon.ico', 'apple-touch-icon.png']) copyFileSync(join(root, `page/${f}`), join(docs, f));
copyFileSync(join(root, 'tools/OFL.txt'), join(docs, 'OFL.txt'));
// Share images: English (og.png, the main site) and Korean (og-ko.png).
for (const f of ['og.png', 'og-ko.png']) if (existsSync(join(root, `tools/${f}`))) copyFileSync(join(root, `tools/${f}`), join(docs, f));
// The sitemap lists the home page of both languages and links each to its translation.
const alt = (p) => LOCALES.map((l) => `<xhtml:link rel="alternate" hreflang="${l.lang}" href="${SITE}${l.base}${p}"/>`).join('');
writeFileSync(join(docs, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LOCALES.flatMap((L) => ['/'].map((p) => `<url><loc>${SITE}${L.base}${p}</loc>${alt(p)}</url>`)).join('\n')}
</urlset>
`);
writeFileSync(join(docs, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
const kb = (p) => `${(readFileSync(join(docs, p)).length / 1024).toFixed(0)} KB`;
console.log(`docs/: home ${kb('index.html')} · ko ${kb('ko/index.html')}, ${variants.length} card pages and .txt files per language (${variants.map((v) => `${v.id} ${kb(`cards/${v.id}.txt`)}`).join(', ')}), llms.txt ${kb('llms.txt')}, fonts ${W.map((w) => `${(woff[w].length / 1024).toFixed(0)}`).join('/')} KB`);
console.log(`skills/vizney-blocks/SKILL.md: ${(skillEn.length / 1024).toFixed(0)} KB, ${EXAMPLES.length} example(s), preview ${(demoPage.length / 1024).toFixed(0)} KB`);
