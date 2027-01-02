# rc-lab

미국 RC 시장용 영어 웹 도구. 첫 도구는 **RC pinion picker**: Slash 4x4 VXL과 Granite 4x4 3S의 기어비, 이론 최고속도, 모터 부하를 비교하고 목표 속도에 맞는 피니언을 찾는다.

- `index.html` 화면 (빌드 없음, 정적 호스팅에 그대로 올리면 됨)
- `gear.js` 계산식과 차량 제원
- `repair-costs.html` 수리비 비교 화면, `parts.js` 부품 번호와 가격
- `battery-finder.html` 배터리 찾기 화면, `batteries.js` 차량별 배터리 칸 치수와 배터리 치수·가격
- `decals.html` 이름·번호 데칼 화면, `decals.js` 시트 그리기, `glyphs.js` 글자 윤곽(`tools/glyphs.py`로 생성, 글꼴 라이선스는 `FONT-LICENSES.txt`)
- `prints.html` 3D 프린트 화면, `prints/pinion-tray.stl` 무료 파일(`tools/pinion_tray.py`로 생성). 유료 예정 파일은 저장소가 공개라서 올리지 않는다. 프린터 가격은 2027-01-01에 각 제조사 미국 상점에서 확인했다.
- `tools/bend_test.py` 시험 막대와 받침을 만들고 휨을 계산한다(사이트에는 없음). 막대로 재질 강성을 재서 받침의 예상값을 고치는 작은 디지털 트윈 실험이다.
- `build.html` 온라인 조립 게임(지붕 장식 수집, 칭호, 자랑 카드 포함. 규칙은 `build.js`의 `TOPPERS`, `RANKS`). `build.js` 조립 순서·고장·기록 규칙, `build-page.js` 단계별 화면, `build-scene.js` 3D 작업대와 경주, `models/truck-parts.glb` 등급별 부품 모양(`tools/bob/parts.py`로 생성), `img/parts` 그 부품 그림(`tools/bob/cards.py`로 생성), `lib/three.js` 줄인 three.js(`build-scene.js`에서 새 three.js 기능을 쓰면 `tools/three.sh`로 다시 만든다). 친구 대결은 링크의 `#r=` 뒤에 차 설정을 담아 보내며 서버에 저장하지 않는다.
- `swipe.html` 세로 화면 부품 수집 게임. 상자에서 10장이 한 장씩 나오고 3장만 챙긴다(위로 밀면 챙기기, 아래로 밀면 넘기기). 같은 것 3개는 한 등급 위가 되고, 차고에서 좌우로 밀어 바꿔 끼워 의뢰를 맞춘다. 규칙과 확률은 `swipe.js`(검사 `swipe.test.js`), 화면은 `swipe-page.js`, 3D 트럭은 `build-scene.js`를 같이 쓴다. 돈을 내는 기능은 없고, `build.html`의 차고나 주간 순위표와 이어지지 않는다.
- `fuels.html` 연료별(배터리, 나이트로, 휘발유, 수소) 비교 화면. `fuels.js` 부품, 시동 순서, 비교 수치와 출처, `fuels-page.js` 화면, `fuel-scene.js` 차체를 벗긴 3D 트럭(`build-scene.js`의 부품을 함께 쓴다), `models/fuel-parts.glb` 그 부품 모양. 가격과 제원은 2027-01-02에 확인했다. 고치면 `fuels.js`와 `fuels.html`의 날짜도 함께 고친다.
- `records.html` 기여 기록 확인 화면(메뉴에는 없고 배터리 화면에서 들어간다). `records-page.js` 영수증 검사와 목록, `fits.js` 서버와 주고받기, `ots.js` OpenTimestamps 증명 읽기와 쓰기(서버와 브라우저가 함께 쓴다)
- `tools/bob/` 게임 부품(`parts.py`), 부품 그림(`cards.py`), 제품 그림(`product.py`)을 만드는 도구. Bob 2.0을 인터넷 없이 돌린다. 쓰는 법과 규칙은 `CLAUDE.md`.
- `tools/compare/` 같은 부품을 Bob과 Blender, 또는 새 버전으로 만들어 숫자와 그림을 나란히 보여 주는 비교 시험. 새 버전이 나왔을 때만 돌린다.
- `tools/blender/` 화면 없는 리눅스에서 Blender를 돌리는 도구. Bob으로 안 되는 일에만 쓴다.
- `factory.html` 가상 공장 게임(메뉴에는 없고 `build.html`에서 들어간다). `factory.js` 규칙(작업 시간, 실수, 가격, 날마다 목표. 모두 게임용으로 정한 값이다), `factory-page.js` 화면, `factory-scene.js` 3D 공장. 가상 라인의 예측과 실제 근무 결과를 비교하고, 잰 시간을 예측에 되돌려 준다. 난이도를 바꾸면 `SHOW=1 node --test factory.test.js`로 열흘을 며칠 만에 끝내는지 본다
- `bodies.html` 차체 디자인(메뉴에는 없고 `build.html`에서 들어간다). `bodies.js` 고를 수 있는 것과 디자인 코드, `body-scene.js` 고른 모양으로 차체를 그리는 3D, `bodies-page.js` 화면과 목록, `models/body-parts.glb` Bob으로 만든 부품, `deploy/designs.js` 게시와 기록(`/designs`). 영수증에 코드가 들어가므로 이미 있는 선택지의 순서나 뜻은 바꾸지 말고 끝에만 더한다. 게시된 디자인의 지문은 배터리 답과 같은 날짜 파일에 들어가 비트코인에 남는다. 이주의 차체: 한 사람이 매주 3표, 한 네트워크는 한 디자인에 2표까지, 3표 이상 받은 1위가 월요일 0시(UTC)에 뽑히고 결과도 기록된다(`/votes`). 문제 있는 디자인 숨기기: `curl -X DELETE "https://rc.trovanc.com/designs?hash=지문&key=STATS_KEY"`
- `drawing.html` 함께 만드는 도면(메뉴에는 없고 `prints.html`에서 들어간다). 첫 도면은 SCX24 글래디에이터 앞범퍼다. `bumper.js` 잴 치수, 확정 규칙(3명 이상, 3분의 2 이상 일치), 도면 코드와 모양, `drawing-page.js` 화면, `deploy/work.js` 기록(`/work`). 확정 전 숫자는 연습용 추정치다. 인쇄 파일은 `python3 tools/bumper.py <도면 코드> <파일.stl>`로 만들고 `prints/`에 넣은 뒤 `bumper.js`의 `FILES`에 더한다. 영수증에 코드가 들어가므로 치수 글자와 선택지의 순서나 뜻은 바꾸지 말고 끝에만 더한다. `part-view.js`는 같은 숫자로 부품을 3D로 만들어 돌려 보게 한다. 3D가 안 되는 브라우저에는 평면 도면만 보인다.
- `sims.html` 분야별 공학 시뮬레이션(강도, 진동, 열, 흐름, 전기, 움직임). `sims.js` 계산, `sims-page.js` 화면. 새 분야는 집에서 잴 수 있는 숫자 하나를 예측하고 `work.test.js`에 다른 방법으로 계산한 검사가 있을 때만 `SIMS` 끝에 더한다. 서버가 예측을 다시 계산해 기록한다. 브레이크, 조향, 사람을 받치는 부품은 넣지 않는다. `share.js`는 두 화면이 서버와 주고받는 부분이다.
- `lang.js`는 `sims.html`과 `drawing.html`을 8개 언어로 보여 준다(영어, 스페인어, 포르투갈어, 프랑스어, 독일어, 한국어, 일본어, 중국어 간체). 영어 문장이 곧 열쇠이고 번역은 `lang/<화면>-<언어>.js`에 있다. 영어 문장을 바꾸거나 더하면 번역도 함께 고쳐야 `lang.test.js`가 통과한다. 영수증과 서버 기록은 항상 영어다.
- 도면이나 검증 기록 하나를 내리려면 `DELETE /work?hash=<지문>&key=<STATS_KEY>`. 수익이나 보상 기능은 없다. 넣기 전에 한 사람이 여러 브라우저로 여러 명인 척하는 것을 막아야 한다.
- `site.css` 모든 화면이 함께 쓰는 색, 글꼴, 메뉴, 버튼. 화면별 `<style>`에는 그 화면만의 모양을 둔다. 메뉴를 바꾸면 일곱 화면을 같이 고친다(`site.test.js`가 검사한다).
- `img/*.webp` 화면에 쓰는 그림(`-720`은 휴대폰용). 같은 이름의 `.jpg`는 원본이자 공유 미리보기용이다.
- `count.js` 방문과 클릭 세기 (모든 화면 공용)
- `node --test` 계산 검사

배터리 자료도 같은 날 같은 두 곳에서 확인했다. Granite V3의 칸 치수만 공식 자료가 없어 판매점(astramodel.cz) 표기를 썼다.

부품 가격은 2027-01-01에 traxxas.com과 horizonhobby.com에서 확인했다. 가격을 고치면 `CHECKED`와 `repair-costs.html`의 날짜·설명 문구도 함께 고친다.

차량을 추가할 때는 제조사 매뉴얼로 피니언, 스퍼, 내부비를 확인한다. Slash 타이어 지름(109mm)은 추정값이고 Granite(130mm)는 판매처 한 곳의 표기라 실측 확인이 필요하다.

## 공개

주소: https://rc.trovanc.com

`CLOUDFLARE_ACCOUNT_ID=... deploy/deploy.sh`로 Cloudflare Worker(`rc-pinion-picker`)에 올린다. 푸시해도 자동으로 올라가지는 않는다. 커밋된 화면, 스크립트, `img/`, `fonts/`, `prints/` 파일을 스스로 찾아 올리므로, 새 파일은 커밋한 뒤 배포하면 된다. `DRY_RUN=1`을 붙이면 올리지 않고 목록만 보여 준다.

방문(`visit`), 상점 링크 클릭(`shop`), 데칼 디자인(`design`)과 $7 버튼(`buy`), 무료 STL(`free`), $9 파일 묶음(`files`), $15 실물(`shipped`), 완성한 조립(`built`), 경주(`race`), 대결 링크(`link`), 부품 모으기(`drive`), 만든 꾸미기 부품(`made`)을 브라우저마다 한 번씩 센다. 날짜와 숫자만 저장한다. `https://rc.trovanc.com/stats?key=STATS_KEY`에서 본다. 열쇠를 바꾸려면 `STATS_KEY=새값`을 붙여 배포한다.

## 유튜브 영상

- `video/out/`: 썸네일, 영어 자막, 제목·설명 문구
- `video/scenes.html`: 장면 (숫자는 `gear.js`에서 계산)
- `node video/render.js video/out/slash-vs-granite.mp4`: 영상 만들기 (playwright, ffmpeg 필요, 약 1분)

- `video/bench-short/`: 정비용품 쇼츠(36초, 세로). `node video/bench-short/render.mjs <STL 폴더> <three 패키지 폴더> video/out/rc-bench-short.mp4` (약 3분). 유료 예정 STL은 저장소에 없으므로 따로 받은 묶음의 `stl` 폴더를 지정한다. 제목·설명은 `video/out/rc-bench-short.md`

저장소가 공개라서 완성 영상과 음악 원본(`video/audio/music.mp3`)은 올리지 않는다. 음악은 ElevenLabs의 "RC pinion picker - site and YouTube" 플로우에서 다시 받을 수 있다. `img/`의 그림과 내레이션, `sounds/`의 게임 소리도 ElevenLabs로 만들었다("RC Lab build game - sounds" 플로우).

## 주간 순위표

배터리 화면의 "맞았다 / 안 맞았다" 답변은 `/fits`가 맡는다(`deploy/records.js`, 검사는 `records.test.js`). 답변마다 영수증을 만들고 그 SHA-256 지문을 남긴다. 자정(UTC)이 지나면 그날 지문을 `/proofs/<날짜>.txt` 한 파일로 묶고, 그 파일의 지문을 OpenTimestamps 캘린더 4곳에 보낸다. 한 시간마다 확인해 비트코인 블록에 실제로 들어간 것을 확인한 뒤에만 완료로 표시한다. 답변이 없는 날은 아무 일도 하지 않는다. 증명 파일은 `/proofs/<날짜>.txt.ots`이고 `ots info`나 opentimestamps.org로도 열린다. 이미 나간 영수증과 파일의 형식은 바꾸지 않는다. 바꾸면 예전 지문과 맞지 않는다.

3명 이상, 그리고 4분의 3 이상이 같은 답을 하면 확인된 것으로 표시한다. 한 브라우저가 한 표라서 작정하고 속이는 사람은 막지 못한다. `https://rc.trovanc.com/fits?key=<STATS_KEY>`에서 답변을 보고, `curl -X DELETE "https://rc.trovanc.com/fits?key=<STATS_KEY>&who=<who>"`로 그 사람의 답변을 모두 뺄 수 있다.

기여 등급은 Scout(첫 답변), Tester(확인된 답변 1건), Expert(3건), Master Tech(6건)이다(`batteries.js`의 `HELP`). 먼저 맞힌 5명까지만 인정하고, 한 사람의 답변은 20건까지 받는다. Tester부터 등급마다 게임 지붕 장식을 하나씩 준다(`build.js`의 `GIFTS`, 그림과 모양은 `top13`~`top15`). 상자에서는 나오지 않고 칭호 점수에도 들어가지 않는다. 주간 순위표는 그 장식을 받을 자격이 있는지 서버에서 확인하고, 없으면 장식 없이 올린다. 친구에게 보내는 링크는 확인하지 않는다.

`build.html`의 주간 순위표는 `/board`가 맡는다(`deploy/board.js`, 검사는 `board.test.js`). 월요일 00:00 UTC부터 한 주 동안 가장 좋은 주행 한 번의 점수를 겨룬다. 1등의 차는 본인 화면에서 왕관(`champ`)을 쓰고, 밀려나면 벗는다. 기본 주행 점수에, 챙기기에 성공한 추가 구간 점수(2배, 3배, …)를 더한다. 참가한 사람의 차 이름, 색, 장식, 칭호, 점수와 무작위 열쇠의 해시만 저장하고 5주쯤 지나면 지운다. 점수는 서버가 다시 계산하고, 그 차로 낼 수 없는 점수는 거절한다. 그 한도 안에서 지어낸 점수까지는 막지 못하므로 상품을 걸지 않는다.

이름을 내리려면 `https://rc.trovanc.com/board?key=<STATS_KEY>`에서 그 줄의 `who`를 찾아 `curl -X DELETE "https://rc.trovanc.com/board?key=<STATS_KEY>&who=<who>"`를 실행한다. 내려간 참가자는 같은 브라우저로 그 주에 다시 올라오지 못한다.
