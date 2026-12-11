// backend/src/routes/complaints.js
const express = require('express');
const router = express.Router();
const { upload } = require('../middleware/upload');
const { authMiddleware, requireRole } = require('../middleware/auth');
const {
    validateSubmitComplaint,
    validateListComplaints,
    validateRespondToComplaint,
    validateUpdateStatus,
} = require('../middleware/validate');
const {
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
} = require('../controllers/complaintController');

// Real-time Server-Sent Events stream for dashboard updates.
router.get('/stream', authMiddleware, streamComplaints);

// Submit a complaint (citizen). Up to 5 photos.
// Upload middleware runs before validation so multipart fields are parsed.
router.post('/submit', authMiddleware, upload.array('images', 5), ...validateSubmitComplaint, submitComplaint);

// Get a citizen's own complaints (must be authenticated).
router.get('/my/list', authMiddleware, getMyComplaints);

// List complaints, sorted by ML priority or recency.
router.get('/list', authMiddleware, ...validateListComplaints, listComplaints);

// Get a single complaint by ID (with responses).
router.get('/:id', authMiddleware, getComplaint);

// Trigger on-demand ML re-scoring (officer/admin).
router.post('/:id/rescore', authMiddleware, requireRole('officer', 'admin'), rescoreComplaint);

// Government officer records the action taken and resolves the complaint.
router.post(
    '/:id/respond',
    authMiddleware,
    requireRole('officer', 'admin'),
    upload.array('images', 5),
    ...validateRespondToComplaint,
    respondToComplaint
);

// Update complaint status (officer/admin only — e.g. mark as in_progress).
router.patch(
    '/:id/status',
    authMiddleware,
    requireRole('officer', 'admin'),
    ...validateUpdateStatus,
    updateStatus
);

// Admin assigns complaint to an officer
router.put('/:id/assign', authMiddleware, requireRole('admin'), assign);

// Officer or admin resolves the complaint
router.put('/:id/resolve', authMiddleware, requireRole('officer', 'admin'), resolve);

// Citizen or admin closes the complaint
router.put('/:id/close', authMiddleware, requireRole('citizen', 'admin'), closeTicket);

module.exports = router;
