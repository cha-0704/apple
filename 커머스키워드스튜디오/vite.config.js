import { defineConfig, loadEnv } from 'vite';

// `npm run dev`에서도 .env의 네이버 키로 함수를 돌릴 수 있게 하는 개발용 미들웨어
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'NAVER_');
  return {
    plugins: [
      {
        name: 'netlify-functions-dev',
        configureServer(server) {
          server.middlewares.use('/.netlify/functions/naver-keywords', async (req, res) => {
            const { handle } = await server.ssrLoadModule('/netlify/functions/naver-keywords.mjs');
            let raw = '';
            for await (const chunk of req) raw += chunk;
            let response;
            try {
              response = await handle(JSON.parse(raw || '{}'), { ...process.env, ...env });
            } catch (e) {
              response = new Response(JSON.stringify({ error: e.message }), { status: 502 });
            }
            res.statusCode = response.status;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(await response.text());
          });
        },
      },
    ],
  };
});
