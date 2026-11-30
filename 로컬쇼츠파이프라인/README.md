# 로컬 일본어 쇼츠 파이프라인 (LM Studio → VOICEVOX → 상단 자막 → MP4 → 업로드 문구)

내 컴퓨터에서 무료로 일본어 쇼츠를 만들어요. API 요금이 없어요.

## 처음 1번만
```bash
pip install requests
```
+ ffmpeg 설치 (Windows: `winget install ffmpeg`)
+ 일본어 폰트 `Noto Sans JP` 설치 (없으면 설정 칸의 FONT를 `Meiryo` 또는 `Yu Gothic`으로)

## 매번
1. **LM Studio** 실행 → 모델 로드 → 왼쪽 `</>` 탭 → **Start Server** (포트 1234)
   - 일본어를 잘하는 모델 추천: Qwen 계열, Gemma 계열
2. **VOICEVOX** 실행만 해두기 (포트 50021 자동)
3. 이 폴더에서:
```bash
python auto_shorts.py
```
주제만 바꿔서 1편:
```bash
python auto_shorts.py --topic "돈에 관한 심리 45초 일본어 숏츠 대본"
```
여러 편 한 번에 (한 줄에 주제 하나):
```bash
python auto_shorts.py --topics topics.example.txt
```
휴대폰 앱(쇼츠 스튜디오 🇯🇵 탭)에서 만든 대본으로 (LM Studio 없이, VOICEVOX만 켜 두면 돼요):
```bash
python auto_shorts.py --script 대본.txt
```

## 결과물 — 편마다 `output/날짜_시간_번호/` 폴더
| 파일 | 내용 |
|---|---|
| `script.txt` | 일본어 대본 |
| `voice.wav` | ずんだもん 1.3배속 음성 |
| `sub.ass` | 상단 고정 자막 (음성 타이밍 맞춤) + 크레딧 |
| `output.mp4` | 최종 1080×1920 숏츠 |
| `upload.txt` | 일본어 제목, 설명, 해시태그, **VOICEVOX 크레딧** — 업로드할 때 그대로 붙여 넣기 |

이전 편이 덮어써지지 않아요. 한 편이 실패해도 나머지는 계속 만들어요.

## 배경 영상·음악
- 배경 영상: `input.mp4` 하나, 또는 `bg/` 폴더에 여러 개 넣으면 편마다 랜덤으로 골라요.
- 배경음악: `bgm.mp3` 하나, 또는 `bgm/` 폴더. 볼륨은 `BGM_VOLUME`(기본 0.12).
- 없으면 검은 배경, 음성만 들어가요.

주제·캐릭터·속도·폰트·크레딧 표시는 `auto_shorts.py` 맨 위 **✏️ 설정 칸**에서 바꿔요.

## ⚠️ 수익화 전에 꼭
- **VOICEVOX 크레딧 표기는 필수예요.** `VOICEVOX:ずんだもん` 처럼 캐릭터 이름을 영상이나 설명란에 적어야 해요. `upload.txt`와 화면 아래에 자동으로 들어가요. 캐릭터를 바꾸면 이름도 자동으로 바뀌어요. 캐릭터마다 이용 규약이 따로 있으니 공식 페이지를 한 번 읽어 두세요.
- **검은 화면 + AI 음성만으로 똑같은 형식을 찍어내면** 유튜브가 '진정성 없는 콘텐츠'로 보고 수익 창출을 막을 수 있어요. 배경 영상을 바꿔 가며 쓰고, 주제마다 고유한 관점을 넣으세요.
- 배경 영상·음악은 **저작권 없는 소스**(직접 찍은 것, 무료 라이선스)만 쓰세요.
- AI가 쓴 숫자·사실은 틀릴 수 있어요. `script.txt`를 올리기 전에 꼭 읽어 보세요.
