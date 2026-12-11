// backend/src/services/rescoreQueue.js
// Retries priority scoring for complaints that received a neutral fallback
// score when the ML service was cold-starting or temporarily unreachable.
const { callMLService } = require('./mlService');
const { Complaint, EnvironmentalData } = require('../models/complaints');
const { broadcast } = require('./eventBus');

const pendingQueue = new Map(); // complaintId -> { id, user_id, latitude, longitude, issue_type, attempts }
const MAX_ATTEMPTS = 6;
let workerTimer = null;

function enqueueRescore(complaint) {
    if (!complaint || !complaint.id) return;
    pendingQueue.set(complaint.id, {
        id: complaint.id,
        user_id: complaint.user_id || null,
        latitude: Number(complaint.latitude),
        longitude: Number(complaint.longitude),
        issue_type: complaint.issue_type,
        attempts: 0,
    });
}

async function processRescoreQueue({
    mlCaller = callMLService,
    complaintModel = Complaint,
    envModel = EnvironmentalData,
    broadcaster = broadcast,
} = {}) {
    if (pendingQueue.size === 0) return { processed: 0, rescored: 0 };

    let processed = 0;
    let rescored = 0;

    for (const [id, job] of Array.from(pendingQueue.entries())) {
        processed += 1;
        job.attempts += 1;

        const ml = await mlCaller(
            {
                latitude: job.latitude,
                longitude: job.longitude,
                issue_type: job.issue_type,
                timestamp: new Date().toISOString(),
            },
            { skipCache: true }
        );

        if (!ml.fallback) {
            const updated = await complaintModel.setPriority(id, ml.priority_score, {
                riskFactors: ml.explanation || [],
                mlFallback: false,
            });
            if (ml.environmental_data) {
                await envModel.create({ complaint_id: id, ...ml.environmental_data }).catch(() => {});
            }
            broadcaster('complaint:rescored', {
                id,
                user_id: job.user_id,
                priority_score: ml.priority_score,
                risk_factors: ml.explanation || [],
                complaint: updated,
            });
            pendingQueue.delete(id);
            rescored += 1;
        } else if (job.attempts >= MAX_ATTEMPTS) {
            pendingQueue.delete(id);
        }
    }

    return { processed, rescored };
}

function getQueueSize() {
    return pendingQueue.size;
}

function clearRescoreQueue() {
    pendingQueue.clear();
}

function startRescoreWorker(intervalMs = 30000) {
    if (workerTimer) return workerTimer;
    workerTimer = setInterval(() => {
        processRescoreQueue().catch((err) => {
            console.error('Rescore worker error:', err.message);
        });
    }, intervalMs);
    if (typeof workerTimer.unref === 'function') {
        workerTimer.unref();
    }
    return workerTimer;
}

function stopRescoreWorker() {
    if (workerTimer) {
        clearInterval(workerTimer);
        workerTimer = null;
    }
}

module.exports = {
    enqueueRescore,
    processRescoreQueue,
    getQueueSize,
    clearRescoreQueue,
    startRescoreWorker,
    stopRescoreWorker,
};
