const { Queue } = require('bullmq');
const paymentQueue = new Queue('payments', { connection: { host: 'redis' } });

router.post('/api/v1/payments', async (req, res) => {
    const idempotencyKey = req.headers['idempotency-key'];
    const merchantId = req.merchant.id;

    // 1. Check Idempotency
    if (idempotencyKey) {
        const cached = await pool.query(
            'SELECT response FROM idempotency_keys WHERE key = $1 AND merchant_id = $2 AND expires_at > NOW()',
            [idempotencyKey, merchantId]
        );
        if (cached.rows.length > 0) return res.status(201).json(cached.rows[0].response);
    }

    // 2. Create Payment Record (Pending)
    const paymentId = 'pay_' + crypto.randomBytes(8).toString('hex');
    const newPayment = { ...req.body, id: paymentId, status: 'pending' };
    
    await pool.query('INSERT INTO payments ...');

    // 3. Enqueue Background Job
    await paymentQueue.add('process-payment', { paymentId });

    // 4. Save Idempotency
    if (idempotencyKey) {
        await pool.query('INSERT INTO idempotency_keys (key, merchant_id, response, expires_at) VALUES ($1, $2, $3, NOW() + interval \'24 hours\')', 
        [idempotencyKey, merchantId, newPayment]);
    }

    return res.status(201).json(newPayment);
});