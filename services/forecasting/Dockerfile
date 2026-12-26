FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
ENV FORECASTING_SEED_PATH=/app/infra/seed/forecasting_seed.csv

WORKDIR /app/services/forecasting
COPY services/forecasting/pyproject.toml ./pyproject.toml
COPY services/forecasting/app ./app
COPY infra/seed/forecasting_seed.csv /app/infra/seed/forecasting_seed.csv
RUN python -m pip install --upgrade pip \
    && python -m pip install --no-cache-dir --retries 10 --timeout 120 .

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
