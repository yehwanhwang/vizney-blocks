# Vizney Blocks 작업 지침

Vizney Blocks는 2027년 1월에 끝났습니다. 이 저장소는 예전 blocks.vizney.com 주소를 블로그로 넘기는 일만 합니다.

- 새 카드를 만들지 않고, 카드 코드 · 갤러리 · 스킬을 다시 제공하지 않습니다.
- `docs/`는 GitHub Pages(`main` 브랜치)로 blocks.vizney.com에 나갑니다. 예전 주소를 넘기는 페이지와 `llms.txt` · `ko/llms.txt`의 종료 안내만 둡니다.
- `docs/index.html`과 `docs/404.html`은 같은 내용입니다. 하나를 고치면 다른 하나도 똑같이 고칩니다. 넘길 글의 주소가 바뀌면 그 안의 `CHARTS`를 고칩니다.
- 저장소를 지우거나 비공개로 바꾸지 않습니다. 넘김 페이지가 여기서 나가기 때문입니다.
- 주소까지 없앨 때는 Cloudflare의 `blocks` DNS 레코드를 먼저 지우고, 그다음에 `docs/CNAME`을 지웁니다. 순서를 바꾸면 빈 주소를 남이 가져갈 수 있습니다.
- 예전 지침과 카드 소스는 커밋 4af6265(v1.20)에 있습니다.
