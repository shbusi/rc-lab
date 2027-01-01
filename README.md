# rc-lab

미국 RC 시장용 영어 웹 도구. 첫 도구는 **RC pinion picker**: Slash 4x4 VXL과 Granite 4x4 3S의 기어비, 이론 최고속도, 모터 부하를 비교하고 목표 속도에 맞는 피니언을 찾는다.

- `index.html` 화면 (빌드 없음, 정적 호스팅에 그대로 올리면 됨)
- `gear.js` 계산식과 차량 제원
- `repair-costs.html` 수리비 비교 화면, `parts.js` 부품 번호와 가격
- `battery-finder.html` 배터리 찾기 화면, `batteries.js` 차량별 배터리 칸 치수와 배터리 치수·가격
- `decals.html` 이름·번호 데칼 화면, `decals.js` 시트 그리기, `glyphs.js` 글자 윤곽(`tools/glyphs.py`로 생성, 글꼴 라이선스는 `FONT-LICENSES.txt`)
- `prints.html` 3D 프린트 화면, `prints/pinion-tray.stl` 무료 파일(`tools/pinion_tray.py`로 생성). 유료 예정 파일은 저장소가 공개라서 올리지 않는다. 프린터 가격은 2027-01-01에 각 제조사 미국 상점에서 확인했다.
- `count.js` 방문과 클릭 세기 (모든 화면 공용)
- `node --test` 계산 검사

배터리 자료도 같은 날 같은 두 곳에서 확인했다. Granite V3의 칸 치수만 공식 자료가 없어 판매점(astramodel.cz) 표기를 썼다.

부품 가격은 2027-01-01에 traxxas.com과 horizonhobby.com에서 확인했다. 가격을 고치면 `CHECKED`와 `repair-costs.html`의 날짜·설명 문구도 함께 고친다.

차량을 추가할 때는 제조사 매뉴얼로 피니언, 스퍼, 내부비를 확인한다. Slash 타이어 지름(109mm)은 추정값이고 Granite(130mm)는 판매처 한 곳의 표기라 실측 확인이 필요하다.

## 공개

주소: https://rc.trovanc.com

`CLOUDFLARE_ACCOUNT_ID=... deploy/deploy.sh`로 Cloudflare Worker(`rc-pinion-picker`)에 올린다. 푸시해도 자동으로 올라가지는 않는다. 그림을 추가하면 `deploy/worker.js`와 `deploy/deploy.sh`에도 넣어야 한다.

방문(`visit`), 상점 링크 클릭(`shop`), 데칼 디자인(`design`)과 $7 버튼(`buy`), 무료 STL(`free`), $9 파일 묶음(`files`), $15 실물(`shipped`)을 브라우저마다 한 번씩 센다. 날짜와 숫자만 저장한다. `https://rc.trovanc.com/stats?key=STATS_KEY`에서 본다. 열쇠를 바꾸려면 `STATS_KEY=새값`을 붙여 배포한다.

## 유튜브 영상

- `video/out/`: 썸네일, 영어 자막, 제목·설명 문구
- `video/scenes.html`: 장면 (숫자는 `gear.js`에서 계산)
- `node video/render.js video/out/slash-vs-granite.mp4`: 영상 만들기 (playwright, ffmpeg 필요, 약 1분)

- `video/bench-short/`: 정비용품 쇼츠(36초, 세로). `node video/bench-short/render.mjs <STL 폴더> <three 패키지 폴더> video/out/rc-bench-short.mp4` (약 3분). 유료 예정 STL은 저장소에 없으므로 따로 받은 묶음의 `stl` 폴더를 지정한다. 제목·설명은 `video/out/rc-bench-short.md`

저장소가 공개라서 완성 영상과 음악 원본(`video/audio/music.mp3`)은 올리지 않는다. 음악은 ElevenLabs의 "RC pinion picker - site and YouTube" 플로우에서 다시 받을 수 있다. `img/`의 그림과 내레이션도 ElevenLabs로 만들었다.
