const express = require('express');
const { Pool } = require('pg');
const { Queue } = require('bullmq');

const app = express();
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, x-api-key, x-api-secret, idempotency-key");
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});
app.use(express.json());

// DB and Redis Connections
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redisConn = { host: 'redis', port: 6379 };

// Queues
const paymentQueue = new Queue('payments', { connection: redisConn });
const refundQueue = new Queue('refunds', { connection: redisConn });

// Basic Health Check (Run this to see if server is alive)
app.get('/', (req, res) => res.send('Gateway API is Online'));

// Job Status Endpoint
app.get('/api/v1/test/jobs/status', async (req, res) => {
    try {
        const pCounts = await paymentQueue.getJobCounts('wait', 'active');
        res.json({
            pending: pCounts.wait,
            processing: pCounts.active,
            worker_status: "running"
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = 8000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server strictly listening on port ${PORT}`);
});