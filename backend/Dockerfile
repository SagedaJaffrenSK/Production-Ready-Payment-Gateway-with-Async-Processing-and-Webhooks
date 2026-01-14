FROM python:3.9-slim

WORKDIR /app

# Copy requirements first to leverage Docker cache
COPY requirements.txt .

# Install dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the backend code
COPY . .

# Default command (will be overridden by docker-compose for the worker)
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]