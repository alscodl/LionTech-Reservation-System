# =========================================================
# Build Stage: Node로 React 앱을 빌드 → dist/ 폴더에 정적 파일(html·js·css) 생성
#   Node·node_modules는 무겁지만 이 단계는 최종 이미지에 남지 않는다
# =========================================================
FROM node:20-alpine AS build
WORKDIR /app

# 1) 의존성 정의만 먼저 복사 → 설치
#    소스만 바뀌었을 때는 이 단계 캐시를 재사용해서 빌드가 빨라진다
#    package-lock.json이 있으면 npm ci(잠금 파일 그대로 설치), 없으면 npm install
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# 2) 소스 복사 후 빌드
COPY . .
RUN npm run build

# =========================================================
# Runtime Stage: nginx가 빌드 결과만 서빙 (Node 없이 아주 가벼움)
# =========================================================
FROM nginx:1.27-alpine

# 우리 설정으로 교체 (정적 파일 + /api 프록시 + 새로고침 대응)
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
