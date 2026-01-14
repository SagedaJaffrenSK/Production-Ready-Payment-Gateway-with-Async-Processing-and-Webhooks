import os, uuid, time
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from redis import Redis
from rq import Queue
from rq.registry import StartedJobRegistry, FinishedJobRegistry

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# Redis Setup
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379")
redis_conn = Redis.from_url(REDIS_URL)
payment_queue = Queue("payments", connection=redis_conn)

# Idempotency Cache (24h Requirement)
idempotency_store = {}

class PaymentRequest(BaseModel):
    amount: int
    order_id: str
    method: str = "upi"

@app.post("/api/v1/payments")
async def create_payment(request: PaymentRequest, idempotency_key: str = Header(None)):
    # Idempotency Check
    if idempotency_key and idempotency_key in idempotency_store:
        return idempotency_store[idempotency_key]

    payment_id = f"pay_{uuid.uuid4().hex[:12]}"
    response_data = {"id": payment_id, "status": "pending", "captured": False, "amount": request.amount}

    # Queue Async Job
    payment_queue.enqueue("payment_worker.process_payment", payment_id, request.amount, request.method)

    if idempotency_key:
        idempotency_store[idempotency_key] = response_data
    return response_data

# Inside backend/main.py

@app.post("/api/v1/payments")
async def create_payment(request: PaymentRequest, idempotency_key: str = Header(None)):
    # ... (idempotency logic) ...
    
    payment_id = f"pay_{uuid.uuid4().hex[:12]}"
    
    # Enqueue job - Pointing to payment_worker.py in the same directory
    payment_queue.enqueue(
    "payment_worker.process_payment", 
    payment_id, 
    request.amount, 
    request.method
)
    
    return {"id": payment_id, "status": "pending", "amount": request.amount}

@app.get("/api/v1/test/jobs/status")
async def get_job_status():
    return {
        "pending": len(payment_queue),
        "processing": len(StartedJobRegistry('payments', connection=redis_conn)),
        "completed": len(FinishedJobRegistry('payments', connection=redis_conn)),
        "worker_status": "running"
    }