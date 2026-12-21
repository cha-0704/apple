import { defineConfig } from 'vite';

// 안드로이드 앱(Capacitor)은 파일을 상대 경로로 읽어서 base 를 './' 로 둬요.
// 옆 폴더(쇼츠자동생성기, 야담크리에이터스튜디오)의 코드를 그대로 가져다 써서 fs.allow 를 넓혀요.
export default defineConfig({
  base: './',
  server: { fs: { allow: ['..'] } },
  build: { target: 'es2020' },
});
