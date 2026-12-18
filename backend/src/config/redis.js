const config = require('./index');

const redisUrl = config.redisUrl;
const url = new URL(redisUrl);

const redisConfig = {
    host: url.hostname,
    port: url.port ? parseInt(url.port, 10) : 6379,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy(times) {
        return Math.min(times * 200, 5000);
    }
};

if (url.protocol === 'rediss:') {
    redisConfig.tls = {};
}

if (url.username || url.password) {
    redisConfig.username = url.username ? decodeURIComponent(url.username) : undefined;
    redisConfig.password = url.password ? decodeURIComponent(url.password) : undefined;
}

module.exports = redisConfig;
