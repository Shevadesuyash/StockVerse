FROM node:22-alpine AS build
WORKDIR /workspace
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web-3d/package.json apps/web-3d/package.json
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_DEMO_MODE=false
ENV VITE_DEMO_MODE=${VITE_DEMO_MODE}
RUN pnpm --filter @stockverse/web-3d api:generate
RUN pnpm --filter @stockverse/web-3d build

FROM nginx:1.27-alpine
COPY infra/nginx/web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/web-3d/dist /usr/share/nginx/html
EXPOSE 80
