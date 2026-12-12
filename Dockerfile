FROM oven/bun:1 AS web
WORKDIR /web
COPY package.json bun.lock* ./
COPY src-tauri/plugins/steps ./src-tauri/plugins/steps
RUN bun install --frozen-lockfile
COPY index.html tsconfig*.json vite.config.ts ./
COPY public ./public
COPY src ./src
RUN bun run build

FROM ghcr.io/astral-sh/uv:python3.14-bookworm-slim
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy SHELLY_DB_PATH=/data/shelly.db SHELLY_STATIC_DIR=/app/static
COPY backend/pyproject.toml backend/uv.lock backend/README.md ./
COPY backend/src ./src
RUN uv sync --frozen --no-dev
COPY --from=web /web/dist ./static
VOLUME /data
EXPOSE 8000
CMD ["uv", "run", "--no-sync", "uvicorn", "shelly_backend.app:app", "--host", "0.0.0.0", "--port", "8000"]
