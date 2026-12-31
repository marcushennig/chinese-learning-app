FROM node:24-alpine AS build
WORKDIR /app/apps/web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web/index.html apps/web/tsconfig.json apps/web/vite.config.ts ./
COPY apps/web/src ./src
COPY apps/web/public ./public
COPY apps/api/src/prompt.js apps/api/src/events.js /app/apps/api/src/
RUN npm run build -- --mode demo

FROM nginx:alpine
COPY --from=build /app/apps/web/dist-demo /usr/share/nginx/html
EXPOSE 80
