FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt && \
    python -m pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.8.0+cpu torchvision==0.23.0+cpu
COPY main.py smoke.py ./
USER 10001:10001
EXPOSE 8001
CMD ["python","-m","uvicorn","main:app","--host","0.0.0.0","--port","8001","--workers","1","--no-access-log"]
