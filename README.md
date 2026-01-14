# Production-Ready Payment Gateway (Async Processing)

**Author:** Sageda Jaffren Shaik
**Roll Number:** 23A91A6152

## 📌 Overview
This is a fully functional, dockerized payment gateway designed for high-concurrency and reliability. It uses an asynchronous "Producer-Consumer" architecture to handle payments, ensuring that the client receives an immediate response while heavy processing occurs in the background.



## 🛠️ System Architecture
1. **FastAPI (Producer)**: Receives payment requests, validates idempotency, and pushes jobs to Redis.
2. **Redis (Message Broker)**: Acts as a persistent job queue.
3. **RQ Worker (Consumer)**: Picks up jobs, simulates a 5-10s processing delay, and executes webhook delivery.
4. **Merchant Webhook System**: Delivers event notifications (`payment.success`/`payment.failed`) with HMAC-SHA256 signatures for security.

## 🚀 Setup Instructions
Ensure you have Docker and Docker Compose installed.

1. **Start all services**:
   bash
   docker-compose up --build -d
2. ***Access the services**:

- API: http://localhost:8000

- Dashboard: http://localhost:3000

- Checkout Page: http://localhost:3001

- Redis: localhost:6379

📖 API Endpoint Documentation
1. Create Payment
URL: /api/v1/payments

Method: POST

Headers: Idempotency-Key: <unique_string>

Body:

JSON
{
  "amount": 5000,
  "order_id": "ORD_123",
  "method": "upi"
}
2. Job Queue Status
URL: /api/v1/test/jobs/status

Method: GET

Description: Returns counts of pending, processing, and completed jobs.

🔗 Webhook Integration Guide
Every background event triggers a POST request to the merchant's URL.

Signature Header: X-Webhook-Signature

Verification: Generate an HMAC-SHA256 hex digest of the request body using your WEBHOOK_SECRET (whsec_test_abc123).

📦 SDK Integration Guide
To embed the checkout widget into any site:

Include the script:

HTML
<script src="http://localhost:3001/sdk.js"></script>
Initialize the payment:

JavaScript
PaymentGateway.init({
  amount: 5000,
  orderId: 'ORD_123',
  onSuccess: (data) => console.log(data)
});
⚙️ Environment Variables
Variable	Default	Description
REDIS_URL	redis://redis:6379	URL for the task queue broker
DATABASE_URL	postgresql://...	Connection string for Postgres
WEBHOOK_SECRET	whsec_test_abc123	Secret used for signing webhooks
🧪 Testing Instructions
Automated API Test:

Bash
curl -X POST http://localhost:8000/api/v1/payments -H "Content-Type: application/json" -d '{"amount":100, "order_id":"t1", "method":"upi"}'
Check Worker Logs:

Bash
docker logs -f gateway_worker
Verify the 5-10s delay and "Job OK" status.

Verify Idempotency: Submit the same Idempotency-Key twice; the second request should return the cached first response.


---