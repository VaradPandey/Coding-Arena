const { Queue } = require('bullmq');
const redisConfig = require('../config/redis');

const submissionQueue = new Queue('submission-queue', {
    connection: redisConfig
});

submissionQueue.on('error', (err) => {
    console.warn('[BullMQ:submissionQueue] Queue error:', err.message);
});

module.exports = submissionQueue;
