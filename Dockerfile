# Single-service image: Flask serves the API and the built React frontend.

# 1) Build the frontend. An empty VITE_API_URL makes the app call the API on the same origin.
FROM node:22-alpine AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts
COPY frontend/ ./
ENV VITE_API_URL=""
RUN npm run build

# 2) Run the backend.
FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DATABASE_URL=sqlite:////tmp/physiocare.db \
    FRONTEND_DIST=/app/frontend-dist \
    PORT=8000
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=frontend /frontend/dist ./frontend-dist
RUN useradd --create-home appuser
USER appuser
EXPOSE 8000
# The demo database is rebuilt with fictitious data on every start.
CMD ["sh", "-c", "python seed.py --reset && gunicorn --workers 2 --bind 0.0.0.0:${PORT} 'app:create_app()'"]
