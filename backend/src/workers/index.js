const { Worker, Queue } = require('bullmq');
const { Pool } = require('pg');
const crypto = require('crypto');
const axios = require('axios');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redisConfig = { host: 'redis', port: 6379 };

// Create a queue for webhooks so the payment worker can trigger them
const webhookQueue = new Queue('webhooks', { connection: redisConfig });

/**
 * 1. PAYMENT WORKER
 * Handles logic: UPI (90% success), Card (95% success)
 */
const paymentWorker = new Worker('payments', async (job) => {
    const { paymentId } = job.data;
    console.log(`Processing payment: ${paymentId}`);

    const { rows } = await pool.query('SELECT * FROM payments WHERE id = $1', [paymentId]);
    const payment = rows[0];

    // Simulate Processing Delay
    const delay = process.env.TEST_MODE === 'true' ? 1000 : Math.floor(Math.random() * 5000) + 5000;
    await new Promise(r => setTimeout(r, delay));

    // Determine Outcome
    let isSuccess = false;
    if (process.env.TEST_MODE === 'true') {
        isSuccess = true;
    } else {
        const threshold = payment.method === 'upi' ? 0.90 : 0.95;
        isSuccess = Math.random() < threshold;
    }

    const finalStatus = isSuccess ? 'success' : 'failed';
    
    await pool.query(
        'UPDATE payments SET status = $1, updated_at = NOW() WHERE id = $2',
        [finalStatus, paymentId]
    );

    // Enqueue Webhook delivery
    await webhookQueue.add('deliver-webhook', {
        merchantId: payment.merchant_id,
        event: `payment.${finalStatus}`,
        payload: {
            event: `payment.${finalStatus}`,
            timestamp: Math.floor(Date.now() / 1000),
            data: { payment: { ...payment, status: finalStatus } }
        }
    });

    return { status: finalStatus };
}, { connection: redisConfig });

/**
 * 2. WEBHOOK WORKER
 * Handles logic: HMAC signatures & Exponential Backoff
 */
const webhookWorker = new Worker('webhooks', async (job) => {
    const { merchantId, event, payload, attempt = 1 } = job.data;
    
    const { rows } = await pool.query('SELECT webhook_url, webhook_secret FROM merchants WHERE id = $1', [merchantId]);
    const merchant = rows[0];

    if (!merchant || !merchant.webhook_url) return;

    // HMAC Signature Generation
    const signature = crypto
        .createHmac('sha256', merchant.webhook_secret)
        .update(JSON.stringify(payload))
        .digest('hex');

    try {
        const response = await axios.post(merchant.webhook_url, payload, {
            headers: {
                'Content-Type': 'application/json',
                'X-Webhook-Signature': signature
            },
            timeout: 5000
        });

        // Log Success
        await pool.query(
            'INSERT INTO webhook_logs (merchant_id, event, payload, status, response_code, attempts, last_attempt_at) VALUES ($1, $2, $3, $4, $5, $6, NOW())',
            [merchantId, event, payload, 'success', response.status, attempt]
        );
    } catch (error) {
        // Handle Retry Logic (Exponential Backoff)
        if (attempt < 5) {
            const retryIntervals = process.env.WEBHOOK_RETRY_INTERVALS_TEST === 'true' 
                ? [0, 5, 10, 15, 20] 
                : [0, 60, 300, 1800, 7200];
            
            const nextDelay = retryIntervals[attempt] * 1000;
            
            await webhookQueue.add('deliver-webhook', 
                { ...job.data, attempt: attempt + 1 }, 
                { delay: nextDelay }
            );
        }
    }
}, { connection: redisConfig });

// 3. REFUND WORKER
const refundWorker = new Worker('refunds', async (job) => {
    const { refundId } = job.data;
    
    // Simulate refund delay (3-5s)
    await new Promise(res => setTimeout(res, 4000));

    await pool.query(
        'UPDATE refunds SET status = $1, processed_at = NOW() WHERE id = $2',
        ['processed', refundId]
    );
    
    console.log(`Refund ${refundId} processed successfully.`);
}, { connection: redisConfig });

console.log('Workers are running and listening for jobs...');