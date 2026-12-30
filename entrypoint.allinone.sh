#!/bin/sh
set -e

service postgresql start

echo "Waiting for PostgreSQL to become ready..."
for i in $(seq 1 30); do
  if su - postgres -c "pg_isready -q"; then
    break
  fi
  sleep 1
done

su - postgres -c "psql -v ON_ERROR_STOP=1 -tc \"SELECT 1 FROM pg_roles WHERE rolname='lms_user'\" | grep -q 1 || psql -v ON_ERROR_STOP=1 -c \"CREATE ROLE lms_user WITH LOGIN PASSWORD 'lms_pass';\""
su - postgres -c "psql -v ON_ERROR_STOP=1 -tc \"SELECT 1 FROM pg_database WHERE datname='smart_lms'\" | grep -q 1 || psql -v ON_ERROR_STOP=1 -c \"CREATE DATABASE smart_lms OWNER lms_user;\""

export DATABASE_URL="postgresql://lms_user:lms_pass@localhost:5432/smart_lms"

cd /app/backend
DATABASE_URL="$DATABASE_URL" python run.py > /tmp/backend.log 2>&1 &

echo "Waiting for backend API health..."
BACKEND_READY=0
for i in $(seq 1 60); do
  if curl -fsS http://localhost:5000/api/health 2>/dev/null | grep -q '"status":"ok"'; then
    BACKEND_READY=1
    break
  fi
  sleep 1
done

if [ "$BACKEND_READY" -ne 1 ]; then
  echo "Backend failed to become healthy within 60s. Logs:"
  cat /tmp/backend.log || true
  exit 1
fi

cd /app/analytics
DATABASE_URL="$DATABASE_URL" API_BASE_URL=http://localhost:5000 \
  streamlit run app.py --server.port=8501 --server.address=0.0.0.0 --server.headless=true \
  > /tmp/analytics.log 2>&1 &

exec nginx -g 'daemon off;'
