# BACKEND: packages the Django API. Everything it needs is in this one file.
# Build:  docker build -t sokoni-backend ./backend      (see dockernotes.md)

# Start from an image that already has Python.
FROM python:3.12-slim

# Print logs immediately, and do not write .pyc files.
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

# Every command below runs inside /app.
WORKDIR /app

# Install the libraries. gunicorn is a real web server, dj-database-url and psycopg
# let Django talk to PostgreSQL. (They are installed here so requirements.txt stays as it is.)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn dj-database-url "psycopg[binary]"

# Copy ONLY the code. We do not copy ".env", "db.sqlite3" or "env/",
# so no secret ever ends up inside the image.
COPY manage.py .
COPY config config
COPY core core

# Uploaded pictures are saved here. Mount a volume on this folder to keep them.
ENV MEDIA_ROOT=/app/media

# Documentation only: the app listens on this port.
EXPOSE 8000

# When the container starts:
#   1. migrate     = create or update the database tables
#   2. createsuperuser --noinput = make an admin from the DJANGO_SUPERUSER_* variables
#                    (skipped quietly if they are not set or the user already exists)
#   3. gunicorn    = run the web server. Railway sets $PORT; otherwise we use 8000.
CMD ["sh", "-c", "python manage.py migrate --noinput && (python manage.py createsuperuser --noinput || true) && gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2"]
