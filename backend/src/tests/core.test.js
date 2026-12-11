// backend/src/tests/core.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

// Stub config/database + axios/dotenv-free helpers if node_modules isn't installed locally
// Wait: let's check if backend modules load cleanly; if axios/pg aren't installed locally,
// stub only external npm modules for unit tests while testing our real source files.
function withMockedRequire(stubs, loader) {
    const originalLoad = Module._load;
    Module._load = function patchedLoad(request, parent, isMain) {
        if (Object.prototype.hasOwnProperty.call(stubs, request)) {
            return stubs[request];
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return loader();
    } finally {
        Module._load = originalLoad;
    }
}

const configStub = {
    port: 3001,
    nodeEnv: 'test',
    corsOrigins: '*',
    databaseUrl: 'postgres://test:test@localhost:5432/test',
    redisUrl: 'redis://127.0.0.1:63999', // closed port so memory fallback is exercised
    mlServiceUrl: 'http://localhost:5000',
    jwtSecret: 'test-secret',
    jwtExpiresIn: '1h',
    uploadDir: 'uploads',
    maxImageCount: 5,
    cloudinary: { cloudName: '', apiKey: '', apiSecret: '' },
};

test('uploadStorage: builds deterministic Cloudinary SHA-1 signature and normalizes local URLs', async () => {
    const uploadStorage = withMockedRequire(
        { axios: { post: async () => ({ data: {} }) }, '../config/config': configStub },
        () => {
            delete require.cache[require.resolve('../services/uploadStorage')];
            return require('../services/uploadStorage');
        }
    );

    assert.equal(uploadStorage.isCloudinaryConfigured(configStub.cloudinary), false);
    assert.equal(
        uploadStorage.isCloudinaryConfigured({ cloudName: 'c', apiKey: 'k', apiSecret: 's' }),
        true
    );

    const sig1 = uploadStorage.buildCloudinarySignature({ timestamp: 1700000000, folder: 'aquaconnect' }, 'mysecret');
    const sig2 = uploadStorage.buildCloudinarySignature({ folder: 'aquaconnect', timestamp: 1700000000 }, 'mysecret');
    assert.equal(sig1, sig2);
    assert.equal(sig1.length, 40);

    const urls = await uploadStorage.persistUploadedFiles([
        { filename: '123-photo.png', path: '/app/uploads/123-photo.png' },
    ]);
    assert.deepEqual(urls, ['/uploads/123-photo.png']);
});

test('redisClient: RESP encoding/parsing and in-memory fallback cache', async () => {
    const redisClient = withMockedRequire(
        { '../config/config': configStub },
        () => {
            delete require.cache[require.resolve('../services/redisClient')];
            return require('../services/redisClient');
        }
    );

    redisClient.clearMemoryCache();
    assert.equal(redisClient.encodeCommand(['GET', 'k1']), '*2\r\n$3\r\nGET\r\n$2\r\nk1\r\n');
    assert.equal(redisClient.parseRespReply(Buffer.from('+OK\r\n')), 'OK');
    assert.equal(redisClient.parseRespReply(Buffer.from('$5\r\nhello\r\n')), 'hello');
    assert.equal(redisClient.parseRespReply(Buffer.from('$-1\r\n')), null);

    await redisClient.cacheSet('ml:test', { priority_score: 82 }, 60);
    const hit = await redisClient.cacheGet('ml:test');
    assert.deepEqual(hit, { priority_score: 82 });

    await redisClient.cacheDel('ml:test');
    assert.equal(await redisClient.cacheGet('ml:test'), null);
});

test('eventBus: broadcasts to officers/admins and filters citizen events by ownership', () => {
    delete require.cache[require.resolve('../services/eventBus')];
    const eventBus = require('../services/eventBus');

    const citizenWrites = [];
    const officerWrites = [];
    const removeCitizen = eventBus.addClient({ write: (msg) => citizenWrites.push(msg) }, { id: 10, role: 'citizen' });
    const removeOfficer = eventBus.addClient({ write: (msg) => officerWrites.push(msg) }, { id: 20, role: 'officer' });

    assert.equal(eventBus.getClientCount(), 2);

    // Event belonging to another citizen (#99) should reach officer only
    eventBus.broadcast('complaint:updated', { id: 1, user_id: 99, status: 'in_progress' });
    assert.equal(citizenWrites.length, 0);
    assert.equal(officerWrites.length, 1);

    // Event belonging to citizen #10 should reach both
    eventBus.broadcast('complaint:updated', { id: 2, user_id: 10, status: 'resolved' });
    assert.equal(citizenWrites.length, 1);
    assert.equal(officerWrites.length, 2);

    removeCitizen();
    removeOfficer();
    assert.equal(eventBus.getClientCount(), 0);
});

test('rescoreQueue: retries fallback complaints and updates priority when ML recovers', async () => {
    const mlStub = { callMLService: async () => ({ fallback: true, priority_score: 50 }) };
    const modelStub = { Complaint: {}, EnvironmentalData: {} };
    const queue = withMockedRequire(
        {
            './mlService': mlStub,
            '../models/complaints': modelStub,
            './eventBus': { broadcast: () => {} },
        },
        () => {
            delete require.cache[require.resolve('../services/rescoreQueue')];
            return require('../services/rescoreQueue');
        }
    );

    queue.clearRescoreQueue();
    queue.enqueueRescore({ id: 42, user_id: 7, latitude: 23.25, longitude: 77.4, issue_type: 'contamination' });
    assert.equal(queue.getQueueSize(), 1);

    const updatedCalls = [];
    const envCalls = [];
    const events = [];

    const summary = await queue.processRescoreQueue({
        mlCaller: async () => ({
            priority_score: 91,
            explanation: ['Contamination is a high-severity issue type.'],
            environmental_data: { soil_type: 'black_cotton' },
            fallback: false,
        }),
        complaintModel: {
            setPriority: async (id, score, meta) => {
                updatedCalls.push({ id, score, meta });
                return { id, priority_score: score, ...meta };
            },
        },
        envModel: {
            create: async (payload) => envCalls.push(payload),
        },
        broadcaster: (event, payload) => events.push({ event, payload }),
    });

    assert.deepEqual(summary, { processed: 1, rescored: 1 });
    assert.equal(queue.getQueueSize(), 0);
    assert.equal(updatedCalls[0].score, 91);
    assert.equal(envCalls.length, 1);
    assert.equal(events[0].event, 'complaint:rescored');
});

test('complaintController: enforces RBAC and ownership on getComplaint, closeTicket, and resolve', async () => {
    let mockComplaint = { id: 5, user_id: 10, assigned_to: 20, status: 'in_progress' };
    const controller = withMockedRequire(
        {
            '../models/complaints': {
                Complaint: {
                    getById: async (id) => (Number(id) === 5 ? { ...mockComplaint } : null),
                    findById: async (id) => (Number(id) === 5 ? { ...mockComplaint } : null),
                    updateStatus: async (id, status) => ({ ...mockComplaint, id, status }),
                    assign: async (id, assigned_to) => ({ ...mockComplaint, id, assigned_to }),
                },
                EnvironmentalData: { create: async () => {} },
            },
            '../services/mlService': { callMLService: async () => ({ priority_score: 50, fallback: true }) },
            '../services/uploadStorage': { persistUploadedFiles: async () => [] },
            '../services/eventBus': { addClient: () => () => {}, broadcast: () => {} },
            '../services/rescoreQueue': { enqueueRescore: () => {} },
        },
        () => {
            delete require.cache[require.resolve('../controllers/complaintController')];
            return require('../controllers/complaintController');
        }
    );

    const makeRes = () => {
        const res = { statusCode: 200, body: null };
        res.status = (code) => {
            res.statusCode = code;
            return res;
        };
        res.json = (data) => {
            res.body = data;
            return res;
        };
        return res;
    };

    // Another citizen cannot view complaint #5
    const r1 = makeRes();
    await controller.getComplaint({ params: { id: 5 }, user: { id: 99, role: 'citizen' } }, r1);
    assert.equal(r1.statusCode, 403);

    // Owner citizen can view complaint #5
    const r2 = makeRes();
    await controller.getComplaint({ params: { id: 5 }, user: { id: 10, role: 'citizen' } }, r2);
    assert.equal(r2.statusCode, 200);

    // Another citizen cannot close complaint #5
    const r3 = makeRes();
    await controller.closeTicket({ params: { id: 5 }, user: { id: 99, role: 'citizen' } }, r3);
    assert.equal(r3.statusCode, 403);

    // Owner citizen can close complaint #5
    const r4 = makeRes();
    await controller.closeTicket({ params: { id: 5 }, user: { id: 10, role: 'citizen' } }, r4);
    assert.equal(r4.statusCode, 200);
    assert.equal(r4.body.data.status, 'closed');

    // Different officer (#21) cannot resolve complaint assigned to #20
    const r5 = makeRes();
    await controller.resolve({ params: { id: 5 }, user: { id: 21, role: 'officer' } }, r5);
    assert.equal(r5.statusCode, 403);

    // Assigned officer (#20) can resolve complaint #5
    const r6 = makeRes();
    await controller.resolve({ params: { id: 5 }, user: { id: 20, role: 'officer' } }, r6);
    assert.equal(r6.statusCode, 200);
    assert.equal(r6.body.data.status, 'resolved');
});
