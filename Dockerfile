FROM python:3.12-slim

WORKDIR /app

# System dependencies for GeoPandas / Rasterio / PostGIS client
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    libgdal-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./backend/
COPY geospatial/ ./geospatial/
COPY ml/ ./ml/
COPY scripts/ ./scripts/
COPY models/ ./models/

RUN mkdir -p /app/data/cache

EXPOSE 8000

CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
