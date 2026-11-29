# 막혔을 때 (증상 → 해결)

## ELDO가 보내는 에러 코드
connect-ai-developer 같은 에이전트가 `[cab] CAB_...` 형태로 알려 줘요.

| 코드 | 뜻 | 대표님이 할 일 |
|---|---|---|
| `CAB_NOT_RUNNING` | ELDO가 꺼져 있어요 | ELDO 앱을 열고 다시 시도 |
| `CAB_USER_CONTROL` | 작업 공간이 지금 대표님 손에 있어요 | 금색 배너의 **Done**을 누르고 다시 시도 |
| `CAB_SENSITIVE_FIELD` | 페이지가 비밀번호·코드를 물었어요 | 직접 입력 (에이전트는 일부러 안 쳐요) |
| `CAB_BLOCKED` | ELDO 차단 목록에 있는 사이트예요 | ELDO 설정(cab config)에서 확인 |
| `CAB_TOKEN` | ELDO가 연결을 거부했어요 (보안 토큰) | `cab doctor` 실행 |

## 자주 나오는 증상
- **"ELDO is not installed"인데 깔았어요**
  - ELDO를 한 번도 안 열었으면 엔진이 아직 안 깔렸을 수 있어요. 한 번 열어 주세요.
  - `%LOCALAPPDATA%\ELDO\` 폴더가 있는지 확인해요.
  - 그래도 안 되면 `npx github:wonseokjung/eldo doctor` 결과를 보여 달라고 해요.
- **SmartScreen에 "실행" 버튼이 없어요**: **추가 정보**를 먼저 눌러야 나와요. 회사 PC라 정책으로 막혀 있으면 관리자에게 물어봐야 해요.
- **백신이 파일을 지웠어요**: 공식 주소에서 다시 받아요. 그래도 지우면 백신 회사에 오탐 신고를 하라고 안내해요. 백신을 끄라고는 하지 않아요.
- **ego-browser 명령을 못 찾아요**: Ego Lite 설치 후 PowerShell을 새로 열어요. 새로 열어야 PATH가 반영돼요.
- **에이전트가 로그인 화면에서 멈춰요**: 정상이에요. 대표님이 브라우저에서 직접 로그인하고 작업 공간을 에이전트에게 다시 넘기면 이어서 해요.
- **npx를 못 찾아요**: Node.js 20 이상을 깔아야 해요 (https://nodejs.org, LTS 버전).
