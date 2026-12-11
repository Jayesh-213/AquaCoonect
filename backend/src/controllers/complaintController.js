// backend/src/controllers/complaintController.js
const { Complaint, EnvironmentalData } = require('../models/complaints');
const { callMLService } = require('../services/mlService');
const { persistUploadedFiles } = require('../services/uploadStorage');
const { addClient, broadcast } = require('../services/eventBus');
const { enqueueRescore } = require('../services/rescoreQueue');

function canOfficerActOnComplaint(user, complaint) {
    if (!user) return false;
    if (user.role === 'admin') return true;
    if (user.role === 'officer') {
        return !complaint.assigned_to || Number(complaint.assigned_to) === Number(user.id);
    }
    return false;
}

async function submitComplaint(req, res) {
    try {
        const { title, description, issue_type, latitude, longitude, address } = req.body;
        const images = await persistUploadedFiles(req.files);

        // 1. Persist the complaint.
        const complaint = await Complaint.create({
            user_id: req.user ? req.user.id : null,
            title,
            description,
            issue_type,
            latitude,
            longitude,
            address,
            image_urls: images,
        });

        // 2. Score priority via the ML microservice (best-effort + Redis cached).
        const ml = await callMLService({
            latitude: Number(latitude),
            longitude: Number(longitude),
            issue_type,
            timestamp: new Date().toISOString(),
        });

        // 3. Store the score and explainable risk factors.
        const updated = await Complaint.setPriority(complaint.id, ml.priority_score, {
            riskFactors: ml.explanation || [],
            mlFallback: Boolean(ml.fallback),
        });

        // 4. Enqueue for background re-scoring if ML was cold-starting/unavailable.
        if (ml.fallback) {
            enqueueRescore(updated);
        }

        // 5. Store environmental data if available.
        if (ml.environmental_data) {
            await EnvironmentalData.create({
                complaint_id: complaint.id,
                ...ml.environmental_data,
            }).catch((envErr) => console.error('Env snapshot save error:', envErr.message));
        }

        broadcast('complaint:created', { id: updated.id, user_id: updated.user_id, complaint: updated });

        return res.status(201).json({
            success: true,
            data: updated,
            priority_score: ml.priority_score,
            risk_level: ml.risk_level,
            explanation: ml.explanation || [],
            ml_fallback: Boolean(ml.fallback),
        });
    } catch (err) {
        console.error('submitComplaint error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to submit complaint' });
    }
}

async function getComplaint(req, res) {
    try {
        const { id } = req.params;
        const complaint = await Complaint.getById(id);
        if (!complaint) {
            return res.status(404).json({ success: false, error: 'Complaint not found' });
        }
        if (req.user && req.user.role === 'citizen' && Number(complaint.user_id) !== Number(req.user.id)) {
            return res.status(403).json({ success: false, error: 'You do not have permission to view this complaint' });
        }
        return res.json({ success: true, data: complaint });
    } catch (err) {
        console.error('getComplaint error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to fetch complaint' });
    }
}

async function getMyComplaints(req, res) {
    try {
        const { page = 1, limit = 20 } = req.query;
        const parsedPage = parseInt(page, 10) || 1;
        const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
        const { rows, total, totalPages, hasMore } = await Complaint.listByUser(req.user.id, {
            page: parsedPage,
            limit: parsedLimit,
        });
        return res.json({
            success: true,
            data: rows,
            page: parsedPage,
            total,
            totalPages,
            hasMore,
        });
    } catch (err) {
        console.error('getMyComplaints error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to fetch user complaints' });
    }
}

async function listComplaints(req, res) {
    try {
        const { sort_by = 'priority', status, page = 1, limit = 20 } = req.query;
        let citizenId, officerId;
        if (req.user && req.user.role === 'citizen') {
            citizenId = req.user.id;
        } else if (req.user && req.user.role === 'officer') {
            officerId = req.user.id;
        }

        const { rows, total, totalPages, hasMore } = await Complaint.list({
            status,
            sortBy: sort_by,
            page: parseInt(page, 10) || 1,
            limit: Math.min(parseInt(limit, 10) || 20, 500),
            citizenId,
            officerId,
        });

        return res.json({
            success: true,
            data: rows,
            page: parseInt(page, 10) || 1,
            total,
            totalPages,
            hasMore,
        });
    } catch (err) {
        console.error('listComplaints error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to fetch complaints' });
    }
}

async function respondToComplaint(req, res) {
    try {
        const { id } = req.params;
        const { action_taken } = req.body;
        const images = await persistUploadedFiles(req.files);

        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({ success: false, error: 'Complaint not found' });
        }
        if (!canOfficerActOnComplaint(req.user, complaint)) {
            return res.status(403).json({ success: false, error: 'This complaint is assigned to another officer' });
        }
        if (complaint.status === 'resolved' || complaint.status === 'closed') {
            return res.status(409).json({ success: false, error: `Complaint is already ${complaint.status}` });
        }

        if (req.user.role === 'officer' && !complaint.assigned_to) {
            await Complaint.assign(id, req.user.id);
        }

        const result = await Complaint.respond({
            complaintId: id,
            officerId: req.user.id,
            actionTaken: action_taken,
            imageUrls: images,
        });

        broadcast('complaint:updated', {
            id: result.complaint.id,
            user_id: result.complaint.user_id,
            status: result.complaint.status,
            complaint: result.complaint,
        });

        return res.json({ success: true, data: result });
    } catch (err) {
        console.error('respondToComplaint error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to record response' });
    }
}

async function updateStatus(req, res) {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({ success: false, error: 'Complaint not found' });
        }
        if (!canOfficerActOnComplaint(req.user, complaint)) {
            return res.status(403).json({ success: false, error: 'This complaint is assigned to another officer' });
        }
        if (req.user.role === 'officer' && !complaint.assigned_to && status === 'in_progress') {
            await Complaint.assign(id, req.user.id);
        }

        const updated = await Complaint.updateStatus(id, status);
        broadcast('complaint:updated', { id: updated.id, user_id: updated.user_id, status: updated.status, complaint: updated });
        return res.json({ success: true, data: updated });
    } catch (err) {
        console.error('updateStatus error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update status' });
    }
}

async function assign(req, res) {
    try {
        const { id } = req.params;
        const { assigned_to } = req.body;

        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({ success: false, error: 'Complaint not found' });
        }

        const updated = await Complaint.assign(id, assigned_to);
        broadcast('complaint:updated', { id: updated.id, user_id: updated.user_id, status: updated.status, complaint: updated });
        return res.json({ success: true, data: updated });
    } catch (err) {
        console.error('assign error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to assign complaint' });
    }
}

async function resolve(req, res) {
    try {
        const { id } = req.params;
        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({ success: false, error: 'Complaint not found' });
        }
        if (!canOfficerActOnComplaint(req.user, complaint)) {
            return res.status(403).json({ success: false, error: 'This complaint is assigned to another officer' });
        }
        const updated = await Complaint.updateStatus(id, 'resolved');
        broadcast('complaint:updated', { id: updated.id, user_id: updated.user_id, status: updated.status, complaint: updated });
        return res.json({ success: true, data: updated });
    } catch (err) {
        console.error('resolve error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to resolve complaint' });
    }
}

async function closeTicket(req, res) {
    try {
        const { id } = req.params;
        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({ success: false, error: 'Complaint not found' });
        }
        if (req.user.role !== 'admin' && Number(complaint.user_id) !== Number(req.user.id)) {
            return res.status(403).json({ success: false, error: 'Only the complaint reporter or an admin can close this ticket' });
        }
        const updated = await Complaint.updateStatus(id, 'closed');
        broadcast('complaint:updated', { id: updated.id, user_id: updated.user_id, status: updated.status, complaint: updated });
        return res.json({ success: true, data: updated });
    } catch (err) {
        console.error('closeTicket error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to close complaint' });
    }
}

async function rescoreComplaint(req, res) {
    try {
        const { id } = req.params;
        const complaint = await Complaint.findById(id);
        if (!complaint) {
            return res.status(404).json({ success: false, error: 'Complaint not found' });
        }

        const ml = await callMLService(
            {
                latitude: Number(complaint.latitude),
                longitude: Number(complaint.longitude),
                issue_type: complaint.issue_type,
                timestamp: new Date().toISOString(),
            },
            { skipCache: true }
        );

        const updated = await Complaint.setPriority(id, ml.priority_score, {
            riskFactors: ml.explanation || [],
            mlFallback: Boolean(ml.fallback),
        });

        broadcast('complaint:rescored', {
            id: updated.id,
            user_id: updated.user_id,
            priority_score: ml.priority_score,
            risk_factors: ml.explanation || [],
            complaint: updated,
        });

        return res.json({
            success: true,
            data: updated,
            priority_score: ml.priority_score,
            risk_level: ml.risk_level,
            explanation: ml.explanation || [],
            ml_fallback: Boolean(ml.fallback),
        });
    } catch (err) {
        console.error('rescoreComplaint error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to rescore complaint' });
    }
}

function streamComplaints(req, res) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
    }

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, role: req.user?.role })}\n\n`);
    const remove = addClient(res, req.user);
    const heartbeat = setInterval(() => {
        res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
        clearInterval(heartbeat);
        remove();
    });
}

module.exports = {
    submitComplaint,
    getComplaint,
    getMyComplaints,
    listComplaints,
    respondToComplaint,
    updateStatus,
    assign,
    resolve,
    closeTicket,
    rescoreComplaint,
    streamComplaints,
};
