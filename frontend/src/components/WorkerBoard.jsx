// frontend/src/components/WorkerBoard.jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
    Box, Typography, Button, Paper, Chip, IconButton, Tooltip,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions,
    TextField, Stack, Snackbar, Alert, Divider
} from '@mui/material';
import {
    CheckCircle, LocationOn, Refresh, PlayArrow, Visibility,
    AutoAwesome, PhotoCamera, Close as CloseIcon
} from '@mui/icons-material';
import api from '../api';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { darkGlassCard, formatIssueType, getPriorityMeta, getStatusMeta } from '../utils/uiConstants';

export default function WorkerBoard({ refreshSignal = 0 }) {
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [detailComplaint, setDetailComplaint] = useState(null);
    const [respondDialog, setRespondDialog] = useState(null);
    const [actionText, setActionText] = useState('');
    const [proofImages, setProofImages] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [rescoringId, setRescoringId] = useState(null);
    const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

    const showToast = (message, severity = 'success') => {
        setToast({ open: true, severity, message });
    };

    const fetchComplaints = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/complaints/list?sort_by=priority&limit=100');
            if (res.data && res.data.success) {
                setComplaints(res.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.error || 'Failed to fetch assigned complaints.', 'error');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchComplaints();
    }, [fetchComplaints, refreshSignal]);

    const handleStartWork = async (id) => {
        try {
            await api.patch(`/api/complaints/${id}/status`, { status: 'in_progress' });
            setComplaints((prev) => prev.map((c) => (c.id === id ? { ...c, status: 'in_progress' } : c)));
            showToast(`Complaint #${id} marked as In Progress.`);
        } catch (err) {
            showToast(err.response?.data?.error || 'Could not update status.', 'error');
        }
    };

    const handleOpenRespond = (complaint) => {
        setRespondDialog(complaint);
        setActionText('');
        setProofImages([]);
    };

    const handleSubmitResponse = async () => {
        if (!respondDialog || !actionText.trim()) return;
        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('action_taken', actionText.trim());
            proofImages.forEach((file) => formData.append('images', file));

            await api.post(`/api/complaints/${respondDialog.id}/respond`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            showToast(`Resolution submitted for complaint #${respondDialog.id}.`);
            setRespondDialog(null);
            fetchComplaints();
        } catch (err) {
            showToast(err.response?.data?.error || 'Failed to submit resolution.', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleRescore = async (id) => {
        setRescoringId(id);
        try {
            const res = await api.post(`/api/complaints/${id}/rescore`);
            if (res.data?.success) {
                const updated = res.data.data;
                setComplaints((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)));
                if (detailComplaint?.id === id) {
                    setDetailComplaint((prev) => ({ ...prev, ...updated }));
                }
                showToast(`Re-scored #${id}: Priority ${res.data.priority_score} (${res.data.risk_level}).`);
            }
        } catch (err) {
            showToast(err.response?.data?.error || 'ML re-scoring failed.', 'error');
        } finally {
            setRescoringId(null);
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                <CircularProgress sx={{ color: 'rgba(255,255,255,0.6)' }} />
            </Box>
        );
    }

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box>
                    <Typography variant="h5" sx={{ color: '#fff', fontWeight: 700 }}>
                        Assigned & Pending Complaints
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                        Sorted by ML hazard priority — start work, inspect AI risk factors, and upload resolution proof.
                    </Typography>
                </Box>
                <Tooltip title="Refresh">
                    <IconButton onClick={fetchComplaints} sx={{ color: 'rgba(255,255,255,0.7)' }}>
                        <Refresh />
                    </IconButton>
                </Tooltip>
            </Box>

            {complaints.length === 0 ? (
                <Paper sx={{ ...darkGlassCard, p: 4, textAlign: 'center' }}>
                    <Typography sx={{ color: 'rgba(255,255,255,0.6)' }}>
                        No complaints assigned or pending in your queue right now.
                    </Typography>
                </Paper>
            ) : (
                <TableContainer component={Paper} sx={{ ...darkGlassCard }}>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 700, borderColor: 'rgba(255,255,255,0.08)' }}>ID</TableCell>
                                <TableCell sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 700, borderColor: 'rgba(255,255,255,0.08)' }}>Priority</TableCell>
                                <TableCell sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 700, borderColor: 'rgba(255,255,255,0.08)' }}>Title</TableCell>
                                <TableCell sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 700, borderColor: 'rgba(255,255,255,0.08)' }}>Type</TableCell>
                                <TableCell sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 700, borderColor: 'rgba(255,255,255,0.08)' }}>Location</TableCell>
                                <TableCell sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 700, borderColor: 'rgba(255,255,255,0.08)' }}>Status</TableCell>
                                <TableCell sx={{ color: 'rgba(255,255,255,0.7)', fontWeight: 700, borderColor: 'rgba(255,255,255,0.08)' }}>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {complaints.map((c) => {
                                const priority = getPriorityMeta(c.priority_score);
                                const statusMeta = getStatusMeta(c.status);
                                const isDone = c.status === 'resolved' || c.status === 'closed';
                                return (
                                    <TableRow key={c.id} sx={{ '&:hover': { background: 'rgba(255,255,255,0.04)' } }}>
                                        <TableCell sx={{ color: 'rgba(255,255,255,0.7)', borderColor: 'rgba(255,255,255,0.06)' }}>
                                            #{c.id}
                                        </TableCell>
                                        <TableCell sx={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                                            <Chip
                                                size="small"
                                                label={`${c.priority_score ?? 50} · ${priority.label}`}
                                                color={priority.color}
                                                sx={{ fontWeight: 700 }}
                                            />
                                        </TableCell>
                                        <TableCell sx={{ color: '#fff', fontWeight: 600, borderColor: 'rgba(255,255,255,0.06)' }}>
                                            {c.title}
                                        </TableCell>
                                        <TableCell sx={{ color: 'rgba(255,255,255,0.7)', borderColor: 'rgba(255,255,255,0.06)' }}>
                                            {formatIssueType(c.issue_type)}
                                        </TableCell>
                                        <TableCell sx={{ color: 'rgba(255,255,255,0.65)', borderColor: 'rgba(255,255,255,0.06)' }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                <LocationOn sx={{ fontSize: 16, color: '#6b8cff' }} />
                                                {c.address || `${Number(c.latitude).toFixed(3)}, ${Number(c.longitude).toFixed(3)}`}
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                                            <Chip label={statusMeta.label} color={statusMeta.color} size="small" sx={{ fontWeight: 600 }} />
                                        </TableCell>
                                        <TableCell sx={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                                            <Stack direction="row" spacing={1}>
                                                <Tooltip title="Inspect details & AI risk factors">
                                                    <IconButton size="small" onClick={() => setDetailComplaint(c)} sx={{ color: '#93c5fd' }}>
                                                        <Visibility fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                {c.status === 'pending' && (
                                                    <Button
                                                        variant="outlined"
                                                        size="small"
                                                        startIcon={<PlayArrow />}
                                                        onClick={() => handleStartWork(c.id)}
                                                        sx={{
                                                            borderColor: 'rgba(96, 165, 250, 0.5)',
                                                            color: '#93c5fd',
                                                            borderRadius: 2,
                                                        }}
                                                    >
                                                        Start Work
                                                    </Button>
                                                )}
                                                <Button
                                                    variant="contained"
                                                    size="small"
                                                    startIcon={<CheckCircle />}
                                                    onClick={() => handleOpenRespond(c)}
                                                    disabled={isDone}
                                                    sx={{
                                                        background: 'linear-gradient(45deg, #047857, #10b981)',
                                                        fontWeight: 600,
                                                        borderRadius: 2,
                                                        '&.Mui-disabled': { background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.3)' },
                                                    }}
                                                >
                                                    {isDone ? 'Done' : 'Resolve'}
                                                </Button>
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Detail & AI Risk Breakdown Modal */}
            <Dialog
                open={Boolean(detailComplaint)}
                onClose={() => setDetailComplaint(null)}
                fullWidth
                maxWidth="sm"
                PaperProps={{
                    sx: {
                        background: 'rgba(13, 27, 51, 0.94)',
                        backdropFilter: 'blur(20px)',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#fff',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                        <Typography variant="h6" fontWeight={700}>
                            #{detailComplaint?.id} · {detailComplaint?.title}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                            {formatIssueType(detailComplaint?.issue_type)} · {detailComplaint?.address || 'Pinned location'}
                        </Typography>
                    </Box>
                    <IconButton onClick={() => setDetailComplaint(null)} sx={{ color: 'rgba(255,255,255,0.6)' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers sx={{ borderColor: 'rgba(255,255,255,0.1)' }}>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)', mb: 2 }}>
                        {detailComplaint?.description || 'No additional description provided.'}
                    </Typography>

                    <Paper sx={{ p: 2, mb: 2, background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(96, 165, 250, 0.25)' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <AutoAwesome sx={{ color: '#60a5fa', fontSize: 18 }} />
                                <Typography variant="subtitle2" sx={{ color: '#bfdbfe', fontWeight: 700 }}>
                                    AI Hazard Breakdown (Score: {detailComplaint?.priority_score ?? 50}/100)
                                </Typography>
                            </Stack>
                            <Button
                                size="small"
                                onClick={() => handleRescore(detailComplaint.id)}
                                disabled={rescoringId === detailComplaint?.id}
                                sx={{ color: '#93c5fd', fontSize: '0.75rem' }}
                            >
                                {rescoringId === detailComplaint?.id ? 'Scoring...' : 'Re-score AI'}
                            </Button>
                        </Box>
                        {detailComplaint?.risk_factors && detailComplaint.risk_factors.length > 0 ? (
                            <Stack spacing={0.5}>
                                {detailComplaint.risk_factors.map((reason, idx) => (
                                    <Typography key={idx} variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                                        • {reason}
                                    </Typography>
                                ))}
                            </Stack>
                        ) : (
                            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                                Click "Re-score AI" to refresh geospatial risk factors from the ML service.
                            </Typography>
                        )}
                    </Paper>

                    {detailComplaint?.image_urls && detailComplaint.image_urls.length > 0 && (
                        <Box>
                            <Typography variant="subtitle2" sx={{ color: 'rgba(255,255,255,0.75)', mb: 1 }}>
                                Citizen Evidence Photos
                            </Typography>
                            <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
                                {detailComplaint.image_urls.map((img, i) => (
                                    <Box
                                        key={i}
                                        component="img"
                                        src={resolveMediaUrl(img)}
                                        alt={`Complaint evidence ${i + 1}`}
                                        sx={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 2, border: '1px solid rgba(255,255,255,0.2)' }}
                                    />
                                ))}
                            </Stack>
                        </Box>
                    )}

                    {detailComplaint?.responses && detailComplaint.responses.length > 0 && (
                        <>
                            <Divider sx={{ my: 2, borderColor: 'rgba(255,255,255,0.1)' }} />
                            <Typography variant="subtitle2" sx={{ color: '#6ee7b7', mb: 1 }}>
                                Recorded Officer Action
                            </Typography>
                            {detailComplaint.responses.map((r) => (
                                <Box key={r.id} sx={{ p: 1.5, borderRadius: 2, background: 'rgba(16, 185, 129, 0.1)', mb: 1 }}>
                                    <Typography variant="body2" sx={{ color: '#fff' }}>{r.action_taken}</Typography>
                                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)' }}>
                                        By {r.officer_name || 'Officer'} · {new Date(r.created_at).toLocaleString()}
                                    </Typography>
                                </Box>
                            ))}
                        </>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDetailComplaint(null)} sx={{ color: 'rgba(255,255,255,0.7)' }}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Officer Action & Proof Photo Modal */}
            <Dialog
                open={Boolean(respondDialog)}
                onClose={() => !submitting && setRespondDialog(null)}
                fullWidth
                maxWidth="sm"
                PaperProps={{
                    sx: {
                        background: 'rgba(13, 27, 51, 0.94)',
                        backdropFilter: 'blur(20px)',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#fff',
                    },
                }}
            >
                <DialogTitle fontWeight={700}>
                    Resolve Complaint #{respondDialog?.id}
                </DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.65)', mb: 2 }}>
                        {respondDialog?.title} — Describe the field action taken and attach optional resolution photos.
                    </Typography>
                    <Typography variant="caption" sx={{ display: 'block', color: 'rgba(255,255,255,0.82)', fontWeight: 600, mb: 0.75 }}>
                        Action Taken *
                    </Typography>
                    <TextField
                        autoFocus
                        fullWidth
                        multiline
                        rows={4}
                        placeholder="e.g., Replaced damaged 150mm main valve and flushed line."
                        value={actionText}
                        onChange={(e) => setActionText(e.target.value)}
                        sx={{ mb: 2 }}
                    />
                    <Button
                        variant="outlined"
                        component="label"
                        startIcon={<PhotoCamera />}
                        sx={{ borderColor: 'rgba(255,255,255,0.25)', color: '#fff' }}
                    >
                        {proofImages.length > 0 ? `${proofImages.length} Proof Photo(s) Selected` : 'Attach Proof Photos'}
                        <input
                            type="file"
                            hidden
                            multiple
                            accept="image/*"
                            onChange={(e) => setProofImages([...e.target.files])}
                        />
                    </Button>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setRespondDialog(null)} disabled={submitting} sx={{ color: 'rgba(255,255,255,0.65)' }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSubmitResponse}
                        disabled={submitting || !actionText.trim()}
                        sx={{ background: 'linear-gradient(45deg, #047857, #10b981)', fontWeight: 700 }}
                    >
                        {submitting ? 'Submitting...' : 'Submit & Mark Resolved'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={toast.open}
                autoHideDuration={4000}
                onClose={() => setToast((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    severity={toast.severity}
                    onClose={() => setToast((prev) => ({ ...prev, open: false }))}
                    variant="filled"
                >
                    {toast.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}
