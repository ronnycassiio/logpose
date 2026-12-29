# ── Stage 1: Build do Frontend ──
FROM node:24-alpine AS frontend-build

WORKDIR /frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund --legacy-peer-deps

COPY frontend/ ./
RUN npm run build


# ── Stage 2: Backend + Frontend estático ──
FROM python:3.12-slim

WORKDIR /app

COPY backend/requirements.txt backend/requirements.constraints.txt ./
RUN pip install --no-cache-dir -r requirements.txt -c requirements.constraints.txt

COPY backend/ .

COPY --from=frontend-build /frontend/dist /app/frontend_dist

RUN chmod +x entrypoint.sh
USER 65532:65532

ENTRYPOINT ["./entrypoint.sh"]
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*", "--no-access-log"]
