# ร้าน Nongmook (Nongmook Stationery ERP) - Backend API
FROM python:3.12-slim

WORKDIR /app

# ติดตั้ง dependencies ของ FastAPI + SQLModel + PostgreSQL (psycopg)
COPY Backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# คัดลอกซอร์สโค้ด Backend (package app/)
COPY Backend/app ./app

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
