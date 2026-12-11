// frontend/src/components/CitizenDashboard.jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
    Box, Typography, Button, Card, CardContent, CardActions, Chip, Grid,
    CircularProgress, IconButton, Tooltip, Stepper, Step, StepLabel,
    Stack, Snackbar, Alert, Paper
} from '@mui/material';
import { Close, Refresh, LocationOn, AutoAwesome, CheckCircleOutline } from '@mui/icons-material';
import api from '../api';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { darkGlassCard, formatIssueType, getPriorityMeta, getStatusMeta } from '../utils/uiConstants';

const TIMELINE_STEPS = ['pending', 'in_progress', 'resolved', 'closed'];

function getStepIndex(status) {
    const idx = TIMELINE_STEPS.indexOf(status);
    return idx === -1 ? 0 : idx;
}

export default function CitizenDashboard({ refreshSignal = 0 }) {
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

    const showToast = (message, severity = 'success') => {
        setToast({ open: true, severity, message });
    };

    const fetchComplaints = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/complaints/my/list?limit=100');
            if (res.data && res.data.success) {
                setComplaints(res.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.error || 'Failed to fetch your complaints.', 'error');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchComplaints();
    }, [fetchComplaints, refreshSignal]);

    const handleCloseTicket = async (id) => {
        try {
            await api.put(`/api/complaints/${id}/close`);
            setComplaints((prev) => prev.map((c) => (c.id === id ? { ...c, status: 'closed' } : c)));
            showToast(`Ticket #${id} closed. Thank you for confirming resolution!`);
        } catch (err) {
            showToast(err.response?.data?.error || 'Failed to close ticket.', 'error');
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
                        My Complaints
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                        Track live ML priority scores, officer progress, and resolution proof.
                    </Typography>
                </Box>
                <Tooltip title="Refresh">
                    <IconButton onClick={fetchComplaints} sx={{ color: 'rgba(255,255,255,0.7)' }}>
                        <Refresh />
                    </IconButton>
                </Tooltip>
            </Box>

            {complaints.length === 0 ? (
                <Card sx={{ ...darkGlassCard, p: 4, textAlign: 'center' }}>
                    <Typography sx={{ color: 'rgba(255,255,255,0.65)', mb: 1 }}>
                        You have not reported any complaints yet.
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)' }}>
                        Use the "Report Issue" page from the sidebar to file a new complaint.
                    </Typography>
                </Card>
            ) : (
                <Grid container spacing={2.5}>
                    {complaints.map((c) => {
                        const priorityMeta = getPriorityMeta(c.priority_score);
                        const statusMeta = getStatusMeta(c.status);
                        const activeStep = getStepIndex(c.status);
                        const latestResponse = c.responses && c.responses.length > 0 ? c.responses[0] : null;

                        return (
                            <Grid item xs={12} md={6} key={c.id}>
                                <Card
                                    sx={{
                                        ...darkGlassCard,
                                        height: '100%',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        transition: 'transform 0.2s ease, border-color 0.2s ease',
                                        '&:hover': {
                                            transform: 'translateY(-3px)',
                                            borderColor: 'rgba(255,255,255,0.22)',
                                        },
                                    }}
                                >
                                    <CardContent sx={{ flexGrow: 1, pb: 1.5 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, gap: 1, flexWrap: 'wrap' }}>
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', fontWeight: 700 }}>
                                                    #{c.id} · {formatIssueType(c.issue_type)}
                                                </Typography>
                                            </Stack>
                                            <Stack direction="row" spacing={1}>
                                                <Chip
                                                    label={`Priority ${c.priority_score ?? 50} · ${priorityMeta.label}`}
                                                    color={priorityMeta.color}
                                                    size="small"
                                                    sx={{ fontWeight: 700 }}
                                                />
                                                <Chip
                                                    label={statusMeta.label}
                                                    color={statusMeta.color}
                                                    size="small"
                                                    sx={{ fontWeight: 600 }}
                                                />
                                            </Stack>
                                        </Box>

                                        <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700, mb: 0.75, fontSize: '1.05rem' }}>
                                            {c.title}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.65)', mb: 1.5 }}>
                                            {c.description || 'No description provided.'}
                                        </Typography>

                                        {c.address && (
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 2 }}>
                                                <LocationOn sx={{ fontSize: 15, color: '#6b8cff' }} />
                                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                                                    {c.address}
                                                </Typography>
                                            </Box>
                                        )}

                                        {/* 4-Step Status Timeline */}
                                        <Box sx={{ my: 2, py: 1.5, px: 1, borderRadius: 2, background: 'rgba(255,255,255,0.03)' }}>
                                            <Stepper activeStep={activeStep} alternativeLabel>
                                                {TIMELINE_STEPS.map((step) => (
                                                    <Step key={step} completed={TIMELINE_STEPS.indexOf(step) <= activeStep}>
                                                        <StepLabel
                                                            sx={{
                                                                '& .MuiStepLabel-label': {
                                                                    color: 'rgba(255,255,255,0.5)',
                                                                    fontSize: '0.7rem',
                                                                    textTransform: 'capitalize',
                                                                    '&.Mui-active': { color: '#93c5fd', fontWeight: 700 },
                                                                    '&.Mui-completed': { color: '#6ee7b7' },
                                                                },
                                                            }}
                                                        >
                                                            {step.replace('_', ' ')}
                                                        </StepLabel>
                                                    </Step>
                                                ))}
                                            </Stepper>
                                        </Box>

                                        {/* AI Risk Factors */}
                                        {c.risk_factors && c.risk_factors.length > 0 && (
                                            <Paper sx={{ p: 1.5, mb: 1.5, background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(96, 165, 250, 0.2)' }}>
                                                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                                                    <AutoAwesome sx={{ fontSize: 15, color: '#93c5fd' }} />
                                                    <Typography variant="caption" sx={{ color: '#bfdbfe', fontWeight: 700 }}>
                                                        AI Assessment
                                                    </Typography>
                                                </Stack>
                                                {c.risk_factors.slice(0, 2).map((rf, idx) => (
                                                    <Typography key={idx} variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                                                        • {rf}
                                                    </Typography>
                                                ))}
                                            </Paper>
                                        )}

                                        {/* Citizen Submitted Photos */}
                                        {c.image_urls && c.image_urls.length > 0 && (
                                            <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: 'wrap' }}>
                                                {c.image_urls.map((img, idx) => (
                                                    <Box
                                                        key={idx}
                                                        component="img"
                                                        src={resolveMediaUrl(img)}
                                                        alt={`Reported photo ${idx + 1}`}
                                                        sx={{ width: 68, height: 52, objectFit: 'cover', borderRadius: 1.5, border: '1px solid rgba(255,255,255,0.18)' }}
                                                    />
                                                ))}
                                            </Stack>
                                        )}

                                        {/* Officer Response & Proof */}
                                        {latestResponse && (
                                            <Paper sx={{ p: 1.5, background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                                                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                                                    <CheckCircleOutline sx={{ fontSize: 16, color: '#6ee7b7' }} />
                                                    <Typography variant="caption" sx={{ color: '#6ee7b7', fontWeight: 700 }}>
                                                        Officer Action Taken ({latestResponse.officer_name || 'BMC Officer'})
                                                    </Typography>
                                                </Stack>
                                                <Typography variant="body2" sx={{ color: '#fff', mb: 1 }}>
                                                    {latestResponse.action_taken}
                                                </Typography>
                                                {latestResponse.image_urls && latestResponse.image_urls.length > 0 && (
                                                    <Stack direction="row" spacing={1}>
                                                        {latestResponse.image_urls.map((img, idx) => (
                                                            <Box
                                                                key={idx}
                                                                component="img"
                                                                src={resolveMediaUrl(img)}
                                                                alt={`Resolution proof ${idx + 1}`}
                                                                sx={{ width: 72, height: 54, objectFit: 'cover', borderRadius: 1.5, border: '1px solid rgba(16, 185, 129, 0.4)' }}
                                                            />
                                                        ))}
                                                    </Stack>
                                                )}
                                            </Paper>
                                        )}
                                    </CardContent>

                                    <CardActions sx={{ px: 2, pb: 2 }}>
                                        {c.status === 'resolved' && (
                                            <Button
                                                variant="contained"
                                                fullWidth
                                                size="small"
                                                startIcon={<Close />}
                                                onClick={() => handleCloseTicket(c.id)}
                                                sx={{
                                                    background: 'linear-gradient(45deg, #c2410c, #ea580c)',
                                                    fontWeight: 700,
                                                    borderRadius: 2,
                                                    py: 1,
                                                }}
                                            >
                                                Confirm & Close Ticket
                                            </Button>
                                        )}
                                        {c.status === 'closed' && (
                                            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', width: '100%', textAlign: 'center' }}>
                                                Ticket closed by citizen
                                            </Typography>
                                        )}
                                    </CardActions>
                                </Card>
                            </Grid>
                        );
                    })}
                </Grid>
            )}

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
