// backend/src/services/redisClient.js
// Lightweight, zero-dependency RESP2 Redis cache client with automatic
// in-memory Map fallback so the backend works cleanly both with Docker Redis
// and in single-service / offline environments (e.g. Render free tier).
const net = require('net');
const config = require('../config/config');

const memoryStore = new Map();

function parseRedisUrl(rawUrl) {
    try {
        const parsed = new URL(rawUrl);
        return {
            host: parsed.hostname || 'localhost',
            port: parseInt(parsed.port, 10) || 6379,
            password: parsed.password || null,
        };
    } catch {
        return { host: 'localhost', port: 6379, password: null };
    }
}

function encodeCommand(args) {
    const parts = [`*${args.length}\r\n`];
    for (const arg of args) {
        const str = String(arg);
        parts.push(`$${Buffer.byteLength(str)}\r\n${str}\r\n`);
    }
    return parts.join('');
}

function parseRespReply(buffer) {
    const text = buffer.toString('utf8');
    if (text.startsWith('+')) return text.slice(1, text.indexOf('\r\n'));
    if (text.startsWith(':')) return parseInt(text.slice(1, text.indexOf('\r\n')), 10);
    if (text.startsWith('$-1')) return null;
    if (text.startsWith('$')) {
        const headerEnd = text.indexOf('\r\n');
        const len = parseInt(text.slice(1, headerEnd), 10);
        if (Number.isNaN(len) || len < 0) return null;
        const start = headerEnd + 2;
        return buffer.slice(start, start + len).toString('utf8');
    }
    if (text.startsWith('-')) {
        throw new Error(text.slice(1, text.indexOf('\r\n')));
    }
    return null;
}

function sendRedisCommand(args, redisUrl = config.redisUrl, timeoutMs = 1200) {
    const { host, port, password } = parseRedisUrl(redisUrl);
    return new Promise((resolve, reject) => {
        const socket = new net.Socket();
        let settled = false;
        let chunks = [];

        const done = (err, val) => {
            if (settled) return;
            settled = true;
            socket.destroy();
            if (err) reject(err);
            else resolve(val);
        };

        socket.setTimeout(timeoutMs);
        socket.on('timeout', () => done(new Error('Redis timeout')));
        socket.on('error', (err) => done(err));

        socket.connect(port, host, () => {
            if (password) {
                socket.write(encodeCommand(['AUTH', password]));
            }
            socket.write(encodeCommand(args));
        });

        socket.on('data', (chunk) => {
            chunks.push(chunk);
            const combined = Buffer.concat(chunks);
            if (!combined.includes('\r\n')) return;
            try {
                // If AUTH was sent first, skip its "+OK\r\n" frame.
                let payload = combined;
                if (password) {
                    const firstCr = combined.indexOf('\r\n');
                    if (firstCr === -1 || combined.length <= firstCr + 2) return;
                    payload = combined.slice(firstCr + 2);
                }
                const str = payload.toString('utf8');
                if (str.startsWith('$') && !str.startsWith('$-1')) {
                    const headerEnd = str.indexOf('\r\n');
                    if (headerEnd === -1) return;
                    const len = parseInt(str.slice(1, headerEnd), 10);
                    if (payload.length < headerEnd + 2 + len + 2) return;
                }
                const reply = parseRespReply(payload);
                done(null, reply);
            } catch (err) {
                done(err);
            }
        });
    });
}

function getFromMemory(key) {
    const entry = memoryStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
        memoryStore.delete(key);
        return null;
    }
    return entry.value;
}

function setInMemory(key, value, ttlSeconds) {
    memoryStore.set(key, {
        value,
        expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
}

async function cacheGet(key) {
    try {
        const raw = await sendRedisCommand(['GET', key]);
        if (raw !== null) return JSON.parse(raw);
    } catch {
        // Fallback silently to local memory cache.
    }
    return getFromMemory(key);
}

async function cacheSet(key, value, ttlSeconds = 300) {
    const serialized = JSON.stringify(value);
    setInMemory(key, value, ttlSeconds);
    try {
        if (ttlSeconds > 0) {
            await sendRedisCommand(['SETEX', key, ttlSeconds, serialized]);
        } else {
            await sendRedisCommand(['SET', key, serialized]);
        }
        return true;
    } catch {
        return false;
    }
}

async function cacheDel(key) {
    memoryStore.delete(key);
    try {
        await sendRedisCommand(['DEL', key]);
    } catch {
        // ignore
    }
}

function clearMemoryCache() {
    memoryStore.clear();
}

module.exports = {
    parseRedisUrl,
    encodeCommand,
    parseRespReply,
    cacheGet,
    cacheSet,
    cacheDel,
    clearMemoryCache,
};
