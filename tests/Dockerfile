FROM python:3.12.8-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /workspace
COPY requirements-test.txt ./requirements-test.txt
COPY requirements.txt ./requirements.txt
ARG PIP_INDEX_URL=
RUN if [ -n "$PIP_INDEX_URL" ]; then pip install --no-cache-dir --index-url "$PIP_INDEX_URL" -r requirements-test.txt; else pip install --no-cache-dir -r requirements-test.txt; fi
COPY app ./app
COPY tests ./tests
USER 10001:10001
CMD ["python", "-m", "pytest", "-p", "no:cacheprovider", "-q", "tests"]
