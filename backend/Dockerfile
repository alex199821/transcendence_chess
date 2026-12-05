FROM python:3.13-slim

# No .pyc files; print logs immediately instead of buffering them
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install dependencies first so this layer is cached until requirements.txt changes
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# /data/avatars is the volume for uploaded pictures. Created here, owned by appuser,
# so a new empty volume gets the same owner and the app can write into it.
RUN useradd --create-home appuser \
 && mkdir -p /data/avatars && chown appuser /data/avatars
USER appuser

EXPOSE 8000

CMD ["sh", "entrypoint.sh"]
