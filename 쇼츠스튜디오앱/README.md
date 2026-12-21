# 🎬 쇼츠 스튜디오 (안드로이드 앱)

쇼츠 대본 도구 세 개를 휴대폰 앱 하나로 합쳤어요. 아래 탭을 눌러 오가요.

| 탭 | 하는 일 | 원래 있던 곳 |
|---|---|---|
| 🏭 3D 단면 | 피지컬 AI·일상 물리 채널 대본, 장면별 이미지·모션 프롬프트, 썸네일 문구, 설명란 | `쇼츠자동생성기` |
| 👹 야담 | 조선 야담 4컷 콘티(판소리풍 내레이션·편집 가이드) + 장면 그림 생성·저장 | `야담크리에이터스튜디오` |
| 🇯🇵 일본어 | 일본어 쇼츠 대본·제목·해시태그 → **PC로 보내서** VOICEVOX 음성·영상 | `로컬쇼츠파이프라인` |

- 모든 AI 기능은 **Gemini API 키 하나**로 돌아가요. 처음 켜면 ⚙️ 설정이 열려요. 키는 [AI Studio](https://aistudio.google.com/apikey)에서 받아요.
- 키는 그 휴대폰 안에만 저장돼요. 휴대폰을 남에게 넘기기 전에는 설정에서 **🗑️ 키 지우기**를 눌러 주세요.
- 잠깐 막히면 알아서 다시 시도해요(최대 3번). 그래도 안 되면 `gemini-2.5-flash` → `gemini-2.5-flash-lite` 순서로 모델을 바꿔요.
- 마지막으로 만든 결과와 탭은 앱을 껐다 켜도 남아 있어요. 그림은 용량 때문에 저장하지 않으니, 그때그때 📤로 저장하세요.

## 📲 휴대폰에 설치하기
1. GitHub 저장소 → **Actions** → **쇼츠 스튜디오 APK** → 맨 위의 초록 ✅ 실행을 눌러요.
2. 아래쪽 **Artifacts**에서 `shorts-studio-apk`를 내려받아 압축을 풀면 `app-debug.apk`가 나와요.
3. 그 파일을 휴대폰으로 옮겨서(카톡 '나와의 채팅', 드라이브 등) 열어요.
4. "출처를 알 수 없는 앱" 경고가 뜨면 그 앱(파일 관리자·카톡 등)에 **설치 허용**을 켜고 설치해요.

이 APK는 **테스트용(디버그)** 이에요. 대표님 휴대폰에 설치해 쓰기엔 문제없지만, Play 스토어에 올리려면 서명한 릴리스 빌드가 따로 필요해요.

## 🇯🇵 일본어 탭 → PC에서 영상 만들기
휴대폰에선 VOICEVOX·ffmpeg가 안 돌아서, 대본만 휴대폰에서 쓰고 영상은 PC에서 만들어요.
1. 일본어 탭에서 대본을 만들고 **📤 PC로 보내기** → 카톡 '나와의 채팅'이나 메일로 보내요.
2. PC에서 받은 글을 `로컬쇼츠파이프라인/대본.txt`로 저장해요.
3. VOICEVOX를 켜고 다음 명령을 실행해요. LM Studio는 필요 없어요.
   ```bash
   python auto_shorts.py --script 대본.txt
   ```
4. `output/` 폴더에 `output.mp4`, 자막, `upload.txt`(제목·설명·해시태그·**VOICEVOX 크레딧**)가 생겨요.

## 개발 (PC)
```bash
cd 쇼츠스튜디오앱
npm install
npm run dev      # 브라우저에서 화면 확인
npm test         # 대본 정리·입력 검사 테스트
```
APK를 PC에서 직접 만들려면 Android Studio(SDK)가 있어야 해요: `npm run android:apk`

## 파일 구조
```
src/main.js          탭 전환, 설정(키·모델)
src/lib.js           저장, 복사·공유, 그림 저장(Capacitor)
src/tabs/factory.js  🏭 3D 단면 — 쇼츠자동생성기/src 의 채널·프롬프트를 그대로 사용
src/tabs/yadam.js    👹 야담 — 결과 검사는 야담크리에이터스튜디오/server/storyboard.ts 공용
src/tabs/japan.js    🇯🇵 일본어 — 대본 정리 규칙은 auto_shorts.py 와 같음
src/yadamPrompt.js, src/japanPrompt.js  프롬프트·스키마·입력 검사 (테스트 있음)
android/             Capacitor 안드로이드 프로젝트
```
Gemini 호출(시간 제한·재시도·대체 모델)은 `쇼츠자동생성기/src/gemini.js` 한 곳에서 같이 써요.
