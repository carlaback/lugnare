# syntax=docker/dockerfile:1.7
# API-image: beroenden installeras från låsfilen, kör som icke-root.
# Byggs från repots rot: docker build -f backend/Dockerfile .

FROM python:3.15-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock backend/.python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/src ./src
RUN uv sync --frozen --no-dev

FROM python:3.15-slim AS runtime
RUN useradd --system --uid 10001 --no-create-home lugnare
WORKDIR /app
COPY --from=build --chown=root:root /app/.venv /app/.venv
COPY --chown=root:root backend/src ./src
COPY --chown=root:root backend/alembic.ini ./
COPY --chown=root:root backend/migrations ./migrations
COPY --chown=root:root content /app/content
ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    CONTENT_DIR=/app/content
USER lugnare
EXPOSE 8010
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request,sys;sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8010/api/health').status==200 else 1)"
CMD ["uvicorn", "lugnare_api.main:app", "--host", "0.0.0.0", "--port", "8010", "--no-server-header", "--no-access-log"]
