FROM python:3.12.8-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /srv/app
RUN groupadd --gid 10001 app && useradd --uid 10001 --gid 10001 --create-home app
COPY requirements.txt ./
ARG PIP_INDEX_URL=
RUN if [ -n "$PIP_INDEX_URL" ]; then pip install --no-cache-dir --index-url "$PIP_INDEX_URL" -r requirements.txt; else pip install --no-cache-dir -r requirements.txt; fi
COPY app ./app
COPY AI_Testing_Field_Guide.html AI_Testing_Preview.html ./app/static/guides/
RUN mkdir /data && chown app:app /data
USER 10001:10001
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
