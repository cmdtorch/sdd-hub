# The Hub in one image (design.md, Repository layout): the frontend is built with Node, the
# backend runs with uv and serves the built frontend (hub/spa.py, FRONTEND_DIST). Migrations run
# on every start, before the server.

# --- 1. frontend build ---------------------------------------------------------------------
FROM node:22-bookworm-slim AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- 2. backend dependencies ------------------------------------------------------------------
FROM python:3.12-slim-bookworm AS backend
COPY --from=ghcr.io/astral-sh/uv:0.8 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/backend/.venv
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/ ./
RUN uv sync --frozen --no-dev

# --- 3. runtime ----------------------------------------------------------------------------
FROM python:3.12-slim-bookworm
RUN useradd --create-home --uid 10001 hub \
    && mkdir -p /data/blobs \
    && chown hub:hub /data/blobs
WORKDIR /app/backend
COPY --from=backend /app/backend /app/backend
COPY --from=frontend /src/frontend/dist /app/frontend
ENV PATH=/app/backend/.venv/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    FRONTEND_DIST=/app/frontend \
    BLOB_DIR=/data/blobs
USER hub
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn hub.main:app --host 0.0.0.0 --port 8000 --proxy-headers"]
