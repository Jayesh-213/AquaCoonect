// frontend/src/components/ComplaintDashboard.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { DataGrid, GridToolbar, GridActionsCellItem } from '@mui/x-data-grid';
import {
    Box, Typography, Chip, Dialog, DialogTitle, DialogContent, DialogActions,
    TextField, Button, Paper, Stack, Snackbar, Alert, IconButton
} from '@mui/material';
import { CheckCircle, Visibility, PhotoCamera, AutoAwesome, Close as CloseIcon } from '@mui/icons-material';
import api from '../api';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { darkGlassCard, formatIssueType, getPriorityMeta, getStatusMeta } from '../utils/uiConstants';

const ComplaintDashboard = ({ refreshSignal = 0 }) => {
    const [complaints, setComplaints] = useState([]);
    const [detailComplaint, setDetailComplaint] = useState(null);
    const [responseTarget, setResponseTarget] = useState(null);
    const [responseText, setResponseText] = useState('');
    const [proofImages, setProofImages] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

    const showToast = (message, severity = 'success') => {
        setToast({ open: true, severity, message });
    };

    const fetchComplaints = useCallback(async () => {
        try {
            const response = await api.get('/api/complaints/list?sort_by=priority&limit=200');
            if (response.data?.success) {
                setComplaints(response.data.data || []);
            }
        } catch (err) {
            showToast(err.response?.data?.error || 'Failed to load complaints.', 'error');
        }
    }, []);

    useEffect(() => {
        fetchComplaints();
    }, [fetchComplaints, refreshSignal]);

    const handleResolve = (complaint) => {
        setResponseTarget(complaint);
        setResponseText('');
        setProofImages([]);
    };

    const submitResponse = async () => {
        if (!responseTarget || !responseText.trim()) return;
        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('action_taken', responseText.trim());
            proofImages.forEach((f) => formData.append('images', f));

            await api.post(`/api/complaints/${responseTarget.id}/respond`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            showToast(`Complaint #${responseTarget.id} resolved.`);
            setResponseTarget(null);
            fetchComplaints();
        } catch (err) {
            showToast(err.response?.data?.error || 'Failed to record response.', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const columns = [
        { field: 'id', headerName: 'ID', width: 70 },
        { field: 'title', headerName: 'Title', width: 210, flex: 1 },
        {
            field: 'priority_score',
            headerName: 'Priority',
            width: 130,
            renderCell: (params) => {
                const meta = getPriorityMeta(params.value);
                return <Chip size="small" label={`${params.value ?? 50} · ${meta.label}`} color={meta.color} />;
            },
        },
        {
            field: 'issue_type',
            headerName: 'Type',
            width: 150,
            valueFormatter: (value) => formatIssueType(value),
        },
        { field: 'address', headerName: 'Location', width: 190 },
        {
            field: 'created_at',
            headerName: 'Reported',
            width: 120,
            valueFormatter: (value) => (value ? new Date(value).toLocaleDateString() : ''),
        },
        {
            field: 'status',
            headerName: 'Status',
            width: 125,
            renderCell: (params) => {
                const meta = getStatusMeta(params.value);
                return <Chip size="small" label={meta.label} color={meta.color} />;
            },
        },
        {
            field: 'actions',
            type: 'actions',
            width: 100,
            getActions: (params) => [
                <GridActionsCellItem
                    icon={<Visibility sx={{ color: '#93c5fd' }} />}
                    label="View Details"
                    onClick={() => setDetailComplaint(params.row)}
                />,
                <GridActionsCellItem
                    icon={<CheckCircle sx={{ color: params.row.status === 'resolved' || params.row.status === 'closed' ? 'rgba(255,255,255,0.2)' : '#6ee7b7' }} />}
                    label="Mark Resolved"
                    onClick={() => handleResolve(params.row)}
                    disabled={params.row.status === 'resolved' || params.row.status === 'closed'}
                />,
            ],
        },
    ];

    return (
        <Box sx={{ height: '78vh', width: '100%' }}>
            <Typography variant="h5" sx={{ color: '#fff', fontWeight: 700, mb: 2 }}>
                Officer Triage Panel
            </Typography>

            <Paper sx={{ ...darkGlassCard, height: 'calc(100% - 48px)', p: 1.5 }}>
                <DataGrid
                    rows={complaints}
                    columns={columns}
                    initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
                    pageSizeOptions={[10, 25, 50]}
                    slots={{ toolbar: GridToolbar }}
                    sx={{
                        border: 0,
                        color: '#fff',
                        '& .MuiDataGrid-columnHeaders': { backgroundColor: 'rgba(255,255,255,0.06)', color: '#fff' },
                        '& .MuiDataGrid-cell': { borderColor: 'rgba(255,255,255,0.08)' },
                        '& .MuiDataGrid-footerContainer': { borderColor: 'rgba(255,255,255,0.08)', color: '#fff' },
                        '& .MuiTablePagination-root': { color: '#fff' },
                        '& .MuiDataGrid-toolbarContainer button': { color: '#93c5fd' },
                        '& .MuiDataGrid-row:hover': { backgroundColor: 'rgba(255,255,255,0.04)' },
                    }}
                />
            </Paper>

            {/* Detail Dialog */}
            <Dialog
                open={Boolean(detailComplaint)}
                onClose={() => setDetailComplaint(null)}
                fullWidth
                maxWidth="sm"
                PaperProps={{
                    sx: {
                        background: 'rgba(13, 27, 51, 0.96)',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#fff',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" fontWeight={700}>
                        #{detailComplaint?.id} · {detailComplaint?.title}
                    </Typography>
                    <IconButton onClick={() => setDetailComplaint(null)} sx={{ color: 'rgba(255,255,255,0.65)' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers sx={{ borderColor: 'rgba(255,255,255,0.1)' }}>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)', mb: 2 }}>
                        {detailComplaint?.description || 'No description provided.'}
                    </Typography>
                    <Paper sx={{ p: 2, mb: 2, background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(96, 165, 250, 0.25)' }}>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                            <AutoAwesome sx={{ color: '#60a5fa', fontSize: 18 }} />
                            <Typography variant="subtitle2" sx={{ color: '#bfdbfe', fontWeight: 700 }}>
                                AI Priority Score: {detailComplaint?.priority_score ?? 50}/100
                            </Typography>
                        </Stack>
                        {detailComplaint?.risk_factors && detailComplaint.risk_factors.length > 0 ? (
                            detailComplaint.risk_factors.map((rf, i) => (
                                <Typography key={i} variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                                    • {rf}
                                </Typography>
                            ))
                        ) : (
                            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                                No risk factors recorded.
                            </Typography>
                        )}
                    </Paper>
                    {detailComplaint?.image_urls && detailComplaint.image_urls.length > 0 && (
                        <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
                            {detailComplaint.image_urls.map((img, i) => (
                                <Box
                                    key={i}
                                    component="img"
                                    src={resolveMediaUrl(img)}
                                    alt={`Complaint ${i + 1}`}
                                    sx={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 2, border: '1px solid rgba(255,255,255,0.2)' }}
                                />
                            ))}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDetailComplaint(null)} sx={{ color: 'rgba(255,255,255,0.7)' }}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Response Dialog */}
            <Dialog
                open={Boolean(responseTarget)}
                onClose={() => !submitting && setResponseTarget(null)}
                fullWidth
                maxWidth="sm"
                PaperProps={{
                    sx: {
                        background: 'rgba(13, 27, 51, 0.96)',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#fff',
                    },
                }}
            >
                <DialogTitle fontWeight={700}>Submit Resolution (#{responseTarget?.id})</DialogTitle>
                <DialogContent>
                    <Typography variant="caption" sx={{ display: 'block', color: 'rgba(255,255,255,0.82)', fontWeight: 600, mb: 0.75 }}>
                        Action Taken *
                    </Typography>
                    <TextField
                        autoFocus
                        fullWidth
                        multiline
                        rows={4}
                        placeholder="Describe the field repair or inspection completed..."
                        value={responseText}
                        onChange={(e) => setResponseText(e.target.value)}
                        sx={{ mb: 2 }}
                    />
                    <Button
                        variant="outlined"
                        component="label"
                        startIcon={<PhotoCamera />}
                        sx={{ borderColor: 'rgba(255,255,255,0.25)', color: '#fff' }}
                    >
                        {proofImages.length > 0 ? `${proofImages.length} Photo(s) Selected` : 'Attach Proof Photos'}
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
                    <Button onClick={() => setResponseTarget(null)} disabled={submitting} sx={{ color: 'rgba(255,255,255,0.65)' }}>
                        Cancel
                    </Button>
                    <Button
                        onClick={submitResponse}
                        variant="contained"
                        disabled={submitting || !responseText.trim()}
                        sx={{ background: 'linear-gradient(45deg, #047857, #10b981)', fontWeight: 700 }}
                    >
                        {submitting ? 'Submitting...' : 'Submit Response'}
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
};

export default ComplaintDashboard;
