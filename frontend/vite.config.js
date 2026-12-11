import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/*
 * Vite 설정
 *  - 개발할 때(npm run dev): 화면은 localhost:5173, API는 Spring(localhost:8080)
 *    → /api 요청을 8080으로 넘겨 주는 proxy를 둬서, 브라우저 입장에선 주소가 하나 → CORS 불필요
 *  - 배포(Docker)에서는 같은 역할을 nginx가 한다 (nginx.conf)
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
});
