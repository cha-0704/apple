---
name: eldo-ego-setup
description: 차대표님 윈도우 PC에 AI 에이전트용 브라우저 ELDO(eldobrowser.com, CONNECT AI LAB)와 Ego Lite(lite.ego.app, Citro Labs)를 설치·세팅하고, CONNECT AI LAB 에이전트(개발·마케팅·글쓰기 등)와 연결하는 단계별 가이드. 사용자가 ELDO나 Ego Lite 설치 파일(.exe)을 올리거나, "브라우저 설치", "ELDO 세팅", "에고 라이트", "에이전트 브라우저 연결", "SmartScreen 경고 떴어", "CAB_NOT_RUNNING", "eldo doctor" 같은 말을 하거나, connect-ai-developer의 --via cab / --via ego, 유튜브 스튜디오 업로드 자동화를 위한 브라우저 준비를 물으면 이름을 직접 말하지 않아도 꼭 이 스킬을 쓴다.
---

# ELDO · Ego Lite 설치·세팅 가이드

## 왜 이 브라우저들이 필요한가
AI 에이전트가 API가 없는 진짜 웹사이트(유튜브 스튜디오, 홈택스, 네이버 블로그, github.com)에서 일하려면 **대표님이 로그인해 둔 브라우저**를 빌려 써야 해요. 이 두 브라우저는 에이전트가 대표님 탭을 건드리지 않고 **별도 작업 공간**에서만 움직이고, 로그인·2단계 인증·결제 순간에는 멈춰서 대표님께 넘겨 주도록 만들어졌어요.

- **ELDO** (CONNECT AI LAB, 무료, macOS·Windows): 1순위. CONNECT AI LAB 에이전트들은 ELDO가 있으면 ELDO를 써요. 에이전트는 금색 테두리 창에서 일해요.
- **Ego Lite** (Citro Labs, `ego-browser`): ELDO가 없을 때 쓰는 대안이에요.

둘 다 깔 필요는 없어요. 특별한 이유가 없으면 **ELDO 하나**를 권해요.

## 진행 순서

### 0단계: 설치 파일부터 확인 (파일을 올렸을 때)
대표님이 .exe를 올리면 **실행하지 말고** 겉정보만 읽어요. 클라우드 환경은 리눅스라 윈도우 프로그램이 돌아가지도 않고, 모르는 실행 파일을 여는 건 위험하기 때문이에요.

```bash
python -I scripts/check_installer.py "<올린 파일 경로>"
```

결과를 이렇게 풀어서 알려 줘요.
- **만든 곳**: ELDO는 `CONNECT AI LAB`, Ego Lite는 `Citro Labs Pte. Limited`여야 정상이에요. 다르면 설치하지 말라고 해요.
- **서명**
  - ELDO 0.5.x 윈도우판은 서명이 없어서 SmartScreen 경고가 떠요(확인 시점: 2026-11).
  - Ego Lite는 DigiCert 서명이 있어요.
  - 서명이 "있다"는 것까지만 확인한 거예요. 유효한지는 윈도우에서 파일 우클릭 → 속성 → **디지털 서명** 탭으로 최종 확인하라고 알려 줘요.
- **SHA-256**: 지문 값이에요. 공식 사이트에 해시가 있으면 비교하라고 알려 줘요. 없으면 "공식 주소에서 직접 받았는지"가 가장 중요한 확인이에요.

버전이나 서명 상태는 바뀔 수 있어요. 위 숫자는 기준일 뿐이고, 스크립트가 실제로 읽은 값을 그대로 전해요.

### 1단계: 공식 주소에서 받기
- ELDO: https://eldobrowser.com (윈도우 직접 링크: `https://eldobrowser.com/downloads/ELDO-Windows-x64-Setup.exe`)
- Ego Lite: https://lite.ego.app

카페·블로그·메신저로 받은 설치 파일은 같은 이름이라도 쓰지 말라고 해요.

### 2단계: 설치 (대표님이 윈도우 PC에서 직접)
1. 받은 파일을 더블클릭해요.
2. **ELDO**: 파란 "Windows의 PC 보호" 창이 뜨면 **추가 정보 → 실행**을 눌러요. 공식 주소에서 받은 파일일 때만 그렇게 하라고 꼭 덧붙여요.
3. **Ego Lite**: 게시자가 `Citro Labs`로 보이면 정상이에요. 그대로 설치해요.
4. 백신이 막으면 끄라고 하지 말고, 파일을 다시 공식 주소에서 받아 보라고 해요.

### 3단계: 처음 한 번 열고 로그인
- **ELDO를 한 번 실행해요.** 처음 열 때 전용 엔진을 깔고 로컬 스킬을 자동으로 등록해요. 몇 분 걸릴 수 있어요.
- 에이전트가 쓸 사이트에 **대표님이 직접 로그인**해요. 쇼츠 업로드라면 유튜브 스튜디오, 코드 올리기라면 github.com이에요. 로그인 정보는 대표님 PC(127.0.0.1) 안에만 남아요.
- 비밀번호·인증 코드는 에이전트에게 알려 주지 말고 브라우저에 직접 쳐야 해요.

### 4단계: 잘 깔렸는지 확인
대표님 PC의 터미널(PowerShell)에서 실행해요. 명령을 대신 돌릴 수 있는 환경이면 **돌리기 전에 대표님께 먼저 물어봐요.** `npx`는 인터넷에서 코드를 받아 실행하기 때문이에요.

```bash
npx github:wonseokjung/eldo doctor
```
ELDO, 코딩 에이전트(Claude Code·안티그래비티 등), 설치된 스킬 상태를 보여 줘요.

Ego Lite는 이렇게 확인해요.
```bash
ego-browser --version
```

ELDO 윈도우판은 보통 `%LOCALAPPDATA%\ELDO\` 아래에 설치돼요. 에이전트가 ELDO를 못 찾으면 이 폴더가 있는지 확인해요.

### 5단계: 에이전트와 연결
1. 먼저 미리보기로 무엇이 깔릴지 보여 줘요. 기본값이 dry-run이라 아무것도 설치되지 않아요.
   ```bash
   npx github:wonseokjung/eldo hire --team solo-founder --dry-run
   ```
2. 대표님이 좋다고 하면 `--dry-run` 대신 `--yes`로 실행해요.
3. 브라우저를 직접 고르고 싶으면 환경 변수 `CONNECT_AI_BROWSER=cab`(ELDO) 또는 `ego`(Ego Lite)를 쓰거나, connect-ai-developer에서 `--via cab` / `--via ego`를 붙여요.

## 마무리 출력 형식
끝에는 항상 이 체크리스트로 정리해 줘요. 대표님이 어디까지 했는지 한눈에 보이게 하기 위해서예요.

```
✅ 설치 파일 확인 (만든 곳·서명·지문)
⬜ 공식 주소에서 받기
⬜ 설치 (SmartScreen 처리)
⬜ 처음 실행 + 사이트 로그인
⬜ eldo doctor 로 확인
⬜ 에이전트 연결 (hire --dry-run → --yes)
```
이미 끝난 단계는 ✅, 남은 단계는 ⬜로 표시하고, 바로 다음에 할 한 가지를 굵게 알려 줘요.

## 막혔을 때
에러 문구나 증상이 있으면 `references/troubleshooting.md`를 열어서 맞는 항목을 찾아요.

## 지켜야 할 것
- 설치 파일을 클라우드에서 실행하지 않아요. 확인만 하고, 설치는 대표님 PC에서 해요.
- 비밀번호, 2단계 인증 코드, 카드 번호를 대신 입력하거나 채팅으로 받지 않아요.
- 백신·SmartScreen을 끄라고 권하지 않아요.
- `npx`, `hire --yes`처럼 무언가를 설치하는 명령은 대표님이 좋다고 한 다음에만 돌려요.
- 쉬운 말로 설명해요. 필요하면 "SHA-256 = 파일 지문"처럼 짧게 풀어서 써요.
