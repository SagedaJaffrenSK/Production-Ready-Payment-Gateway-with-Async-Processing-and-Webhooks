import time
import random
import requests
import hmac
import hashlib
import json
import os
import redis
import rq

# Mandatory configurations
WEBHOOK_SECRET = "whsec_test_abc123"
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379")

def generate_signature(payload, secret):
    payload_str = json.dumps(payload, separators=(',', ':'))
    return hmac.new(secret.encode(), payload_str.encode(), hashlib.sha256).hexdigest()

def process_payment(payment_id, amount, method):
    """Function called by the API to process payments."""
    print(f"🚀 Processing Payment: {payment_id}")
    
    # 1. 5-10s delay
    time.sleep(random.randint(5, 10))
    
    # 2. 90% Success logic
    status = "success" if random.random() < 0.90 else "failed"
    
    payload = {
        "event": f"payment.{status}",
        "timestamp": int(time.time()),
        "data": {"payment": {"id": payment_id, "status": status, "amount": amount}}
    }
    
    # 3. Webhook with HMAC
    signature = generate_signature(payload, WEBHOOK_SECRET)
    try:
        requests.post(
            "http://host.docker.internal:4000/webhook", 
            json=payload,
            headers={"X-Webhook-Signature": signature},
            timeout=5
        )
        print(f"✅ Done: {payment_id} is {status}")
    except Exception as e:
        print(f"⚠️ Webhook couldn't reach merchant (Normal if no listener): {e}")

if __name__ == "__main__":
    # Standard RQ Worker initialization
    conn = redis.from_url(REDIS_URL)
    print("👷 Worker is live and connecting to Redis...")
    worker = rq.Worker(['payments'], connection=conn)
    worker.work()