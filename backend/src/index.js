const config = require('./config');
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const problemRoutes = require('./routes/problemRoutes');
const submissionRoutes = require('./routes/submissionRoutes');
const runRoutes = require('./routes/runRoutes');
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/user.routes');
const matchmakingRoutes = require('./modules/matchmaking/matchmaking.routes');
const friendRoutes = require('./modules/friends/friend.routes');
const { initializeSocket } = require('./socket');
const http = require('http');

const app = express();
const server = http.createServer(app);

const PORT = config.port;

// Public Health Check endpoints (placed before restricted CORS so any origin/probe can ping)
app.options(['/health', '/api/health'], (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.set('Access-Control-Allow-Headers', '*');
    res.sendStatus(204);
});

app.get('/health', (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.status(200).send('ok');
});

app.get('/api/health', (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.status(200).json({
        status: 'ok',
        service: 'code_arena_api',
        environment: config.nodeEnv,
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.use(cors({
    origin: config.allowedOrigins
}));
app.use(express.json());


app.use('/api/problems', problemRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/run', runRoutes);
app.use('/api/matchmaking', matchmakingRoutes);
app.use('/api/friends', friendRoutes);

// Initialize Socket.io
initializeSocket(server);

const { redisClient, pubClient, subClient } = require('./redis/client');

async function startServer() {
    try {
        await pool.query('SELECT NOW();');
        console.log('[API] Database Connected');
        
        // Clean up stale presence keys once Redis is ready without blocking server startup
        const presenceService = require('./modules/presence/presence.service');
        if (redisClient.status === 'ready') {
            console.log('[API] Redis Connected');
            await presenceService.cleanupAllPresence();
        } else {
            redisClient.once('ready', () => {
                console.log('[API] Redis Connected');
                presenceService.cleanupAllPresence().catch((err) => {
                    console.error('[Presence] Startup cleanup error:', err.message);
                });
            });
        }
        
        server.listen(PORT, () => {
            console.log('[API] Socket.IO Started');
            console.log(`[API] Listening on Port ${PORT}`);
        });
    } catch (error) {
        console.error('FATAL: Failed to start server.');
        console.error(error.message);
        process.exit(1);
    }
}

async function gracefulShutdown() {
    console.log('\n[API] Initiating graceful shutdown...');
    try {
        console.log('[API] 1. Stopping HTTP server');
        await new Promise((resolve) => server.close(resolve));
        
        const { getIo } = require('./socket');
        console.log('[API] 2. Closing Socket.IO');
        getIo().close();

        console.log('[API] 3. Disconnecting Redis');
        await redisClient.quit();
        await pubClient.quit();
        await subClient.quit();

        console.log('[API] 4. Disconnecting Database');
        await pool.end();
        
        console.log('[API] Shutdown complete.');
        process.exit(0);
    } catch (err) {
        console.error('[API] Error during shutdown:', err);
        process.exit(1);
    }
}

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

startServer();
