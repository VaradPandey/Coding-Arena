const Redis = require('ioredis');
const config = require('../config');

const redisUrl = config.redisUrl;

const redisOptions = {
    enableReadyCheck: false,
    retryStrategy(times) {
        return Math.min(times * 200, 5000);
    }
};

const attachRedisHandlers = (client, name) => {
    client.on('error', (err) => {
        console.error(`[Redis:${name}] Connection error:`, err.message);
    });
    client.on('ready', () => {
        console.log(`[Redis:${name}] Ready`);
    });
};

// Singleton connections for ioredis
// The adapter requires two separate connections: a publisher and a subscriber.
const pubClient = new Redis(redisUrl, redisOptions);
const subClient = pubClient.duplicate(redisOptions);

// A general purpose client for our app's logic (matchmaking, rooms)
const redisClient = new Redis(redisUrl, redisOptions);

attachRedisHandlers(pubClient, 'pub');
attachRedisHandlers(subClient, 'sub');
attachRedisHandlers(redisClient, 'main');

module.exports = {
    redisClient,
    pubClient,
    subClient
};
