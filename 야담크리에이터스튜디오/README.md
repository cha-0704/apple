<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/f792671c-9d78-46af-8075-2ea5e0405340

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## 🛡️ 끊김 없이 돌게 (재시도·대체 모델) — `server/llm.ts`
- 요청마다 시간 제한이 있어요. 콘티는 60초, 이미지는 90초예요.
- 일시적인 오류(429 요청 과다, 500·503 서버 오류, 네트워크 끊김, 시간 초과)는 약 1초 → 2초 → 4초 간격으로 최대 3번 다시 시도해요. Gemini가 기다릴 시간(`retryDelay`)을 알려 주면 그만큼 기다려요(최대 60초).
- 그래도 안 되면 **같은 Gemini 키로** 다음 모델로 넘어가요.
  - 콘티: `gemini-3.5-flash` → `gemini-2.5-flash` → `gemini-2.5-flash-lite`
  - 이미지: `gemini-2.5-flash-image` (재시도만 해요. 대체 모델은 아래 환경 변수로 추가)
- 순서를 바꾸려면 `.env.local`에 쉼표로 적어요.
  ```
  GEMINI_TEXT_MODELS=gemini-3.5-flash,gemini-2.5-flash
  GEMINI_IMAGE_MODELS=gemini-2.5-flash-image
  ```
- 키가 틀렸거나(400·401·403) 요청이 잘못되면 다시 시도하지 않고 바로 알려 줘요.
- 하루 이미지 할당량을 다 쓰면 재시도한 뒤 기존처럼 할당량 안내가 떠요.
- `npm test`로 재시도와 대체 순서를 확인할 수 있어요. 실제 API는 부르지 않아요.
