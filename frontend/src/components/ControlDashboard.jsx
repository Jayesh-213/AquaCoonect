// frontend/src/components/ControlDashboard.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, Grid, Paper, Typography, CircularProgress, Chip, Stack, Dialog,
  DialogTitle, DialogContent, DialogActions, IconButton, Button, Select,
  MenuItem, Snackbar, Alert, Tooltip
} from '@mui/material';
import {
  WaterDrop, HourglassEmpty, Build, CheckCircle, ErrorOutline,
  Close as CloseIcon, AssignmentInd, AutoAwesome, Visibility
} from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import {
  PieChart, Pie, Cell, Tooltip as ChartTooltip, Legend, ResponsiveContainer,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  BarChart, Bar
} from 'recharts';
import api from '../api';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { darkGlassCard, formatIssueType, getPriorityMeta, getStatusMeta } from '../utils/uiConstants';

const AnimatedCounter = ({ end, duration = 900 }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTimestamp = null;
    let animationFrame;
    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easeProgress = progress * (2 - progress);
      setCount(Math.floor(easeProgress * end));
      if (progress < 1) {
        animationFrame = window.requestAnimationFrame(step);
      }
    };
    animationFrame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [end, duration]);

  return <span>{count}</span>;
};

const KPICard = ({ title, value, icon, gradient, onClick }) => (
  <Paper
    onClick={onClick}
    sx={{
      ...darkGlassCard,
      p: 3,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      cursor: 'pointer',
      transition: 'transform 0.2s ease, border-color 0.2s ease',
      '&:hover': { transform: 'translateY(-3px)', borderColor: 'rgba(255,255,255,0.22)' },
    }}
  >
    <Box>
      <Typography variant="subtitle2" sx={{ color: 'rgba(255,255,255,0.65)', textTransform: 'uppercase', letterSpacing: 1, fontWeight: 600 }}>
        {title}
      </Typography>
      <Typography variant="h3" sx={{ color: '#fff', fontWeight: 800, mt: 1 }}>
        <AnimatedCounter end={value} />
      </Typography>
    </Box>
    <Box
      sx={{
        background: gradient,
        borderRadius: '50%',
        p: 2,
        display: 'flex',
        color: 'white',
        boxShadow: '0 8px 16px rgba(0,0,0,0.25)',
      }}
    >
      {icon}
    </Box>
  </Paper>
);

const ControlDashboard = ({ refreshSignal = 0 }) => {
  const [complaints, setComplaints] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [drilldownStatus, setDrilldownStatus] = useState(null);
  const [assignDialog, setAssignDialog] = useState(null);
  const [detailDialog, setDetailDialog] = useState(null);
  const [selectedOfficer, setSelectedOfficer] = useState('');
  const [rescoringId, setRescoringId] = useState(null);
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  const showToast = (message, severity = 'success') => {
    setToast({ open: true, severity, message });
  };

  const fetchComplaints = useCallback(async () => {
    try {
      const response = await api.get('/api/complaints/list?sort_by=priority&limit=200');
      if (response.data && response.data.success) {
        setComplaints(response.data.data || []);
      }
    } catch (err) {
      setError('Failed to fetch complaints');
    }
  }, []);

  const fetchOfficers = useCallback(async () => {
    try {
      const response = await api.get('/api/users/officers');
      if (response.data && response.data.success) {
        setOfficers(response.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch officers', err);
    }
  }, []);

  useEffect(() => {
    Promise.all([fetchComplaints(), fetchOfficers()]).finally(() => setLoading(false));
  }, [fetchComplaints, fetchOfficers, refreshSignal]);

  const handleCloseDrilldown = () => setDrilldownStatus(null);
  const handleOpenAssign = (complaint) => {
    setAssignDialog(complaint);
    setSelectedOfficer(complaint.assigned_to || '');
  };

  const handleAssign = async () => {
    if (!assignDialog || !selectedOfficer) return;
    try {
      await api.put(`/api/complaints/${assignDialog.id}/assign`, { assigned_to: selectedOfficer });
      showToast(`Complaint #${assignDialog.id} assigned successfully.`);
      setAssignDialog(null);
      fetchComplaints();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to assign officer', 'error');
    }
  };

  const handleRescore = async (id) => {
    setRescoringId(id);
    try {
      const res = await api.post(`/api/complaints/${id}/rescore`);
      if (res.data?.success) {
        setComplaints((prev) => prev.map((c) => (c.id === id ? { ...c, ...res.data.data } : c)));
        if (detailDialog?.id === id) {
          setDetailDialog((prev) => ({ ...prev, ...res.data.data }));
        }
        showToast(`Re-scored #${id}: Priority ${res.data.priority_score} (${res.data.risk_level}).`);
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Re-scoring failed.', 'error');
    } finally {
      setRescoringId(null);
    }
  };

  const drilldownData = useMemo(() => {
    if (!drilldownStatus) return [];
    if (drilldownStatus === 'total') return complaints;
    if (drilldownStatus === 'resolved') {
      return complaints.filter((c) => c.status === 'resolved' || c.status === 'closed');
    }
    return complaints.filter((c) => c.status === drilldownStatus);
  }, [complaints, drilldownStatus]);

  const columns = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'title', headerName: 'Title', width: 200, flex: 1 },
    {
      field: 'priority_score',
      headerName: 'Priority',
      width: 115,
      renderCell: (params) => {
        const meta = getPriorityMeta(params.value);
        return <Chip size="small" label={`${params.value ?? 50} · ${meta.label}`} color={meta.color} />;
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        const meta = getStatusMeta(params.value);
        return <Chip size="small" label={meta.label} color={meta.color} />;
      },
    },
    {
      field: 'assigned_to_name',
      headerName: 'Assigned',
      width: 130,
      valueGetter: (value, row) => value || row?.assigned_to_name || 'Unassigned',
    },
    {
      field: 'created_at',
      headerName: 'Date',
      width: 110,
      renderCell: (params) => (params.row?.created_at ? new Date(params.row.created_at).toLocaleDateString() : ''),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 170,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Tooltip title="Inspect AI Risk & Photos">
            <IconButton size="small" onClick={() => setDetailDialog(params.row)} sx={{ color: '#93c5fd' }}>
              <Visibility fontSize="small" />
            </IconButton>
          </Tooltip>
          {(params.row.status === 'pending' || params.row.status === 'in_progress') && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<AssignmentInd />}
              onClick={() => handleOpenAssign(params.row)}
              sx={{ borderColor: 'rgba(147, 197, 253, 0.5)', color: '#93c5fd' }}
            >
              Assign
            </Button>
          )}
        </Stack>
      ),
    },
  ];

  const total = complaints.length;
  const pending = complaints.filter((c) => c.status === 'pending').length;
  const inProgress = complaints.filter((c) => c.status === 'in_progress').length;
  const resolved = complaints.filter((c) => c.status === 'resolved' || c.status === 'closed').length;

  const priorityData = useMemo(() => {
    let critical = 0, high = 0, medium = 0, low = 0;
    complaints.forEach((c) => {
      const p = c.priority_score || 0;
      if (p >= 80) critical++;
      else if (p >= 60) high++;
      else if (p >= 40) medium++;
      else low++;
    });
    return [
      { name: 'Critical', value: critical, color: '#ef4444' },
      { name: 'High', value: high, color: '#f59e0b' },
      { name: 'Medium', value: medium, color: '#3d6fd6' },
      { name: 'Low', value: low, color: '#10b981' },
    ].filter((d) => d.value > 0);
  }, [complaints]);

  const timeData = useMemo(() => {
    const counts = {};
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      counts[d.toISOString().split('T')[0]] = 0;
    }
    complaints.forEach((c) => {
      if (c.created_at) {
        const dateStr = new Date(c.created_at).toISOString().split('T')[0];
        if (counts[dateStr] !== undefined) counts[dateStr]++;
      }
    });
    return Object.keys(counts).map((date) => ({
      date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: counts[date],
    }));
  }, [complaints]);

  const issueTypeData = useMemo(() => {
    const types = {};
    complaints.forEach((c) => {
      const t = c.issue_type || 'Unknown';
      types[t] = (types[t] || 0) + 1;
    });
    return Object.keys(types)
      .map((key) => ({ name: formatIssueType(key), count: types[key] }))
      .sort((a, b) => b.count - a.count);
  }, [complaints]);

  const recentComplaints = complaints.slice(0, 5);

  const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    const diff = new Date() - new Date(dateStr);
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${Math.max(0, minutes)}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', height: '60vh', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress sx={{ color: 'rgba(255,255,255,0.7)' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ display: 'flex', height: '60vh', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <ErrorOutline sx={{ fontSize: 60, color: '#ef4444', mb: 2 }} />
        <Typography variant="h6" color="error">{error}</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h5" sx={{ color: 'white', fontWeight: 700, mb: 0.5 }}>
        Overview Dashboard
      </Typography>
      <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)', mb: 3 }}>
        Click any KPI card to drill down, assign officers, or inspect AI hazard scores.
      </Typography>

      {/* KPI Row */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Total Complaints"
            value={total}
            icon={<WaterDrop fontSize="large" />}
            gradient="linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)"
            onClick={() => setDrilldownStatus('total')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Pending"
            value={pending}
            icon={<HourglassEmpty fontSize="large" />}
            gradient="linear-gradient(135deg, #f97316 0%, #c2410c 100%)"
            onClick={() => setDrilldownStatus('pending')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="In Progress"
            value={inProgress}
            icon={<Build fontSize="large" />}
            gradient="linear-gradient(135deg, #f59e0b 0%, #b45309 100%)"
            onClick={() => setDrilldownStatus('in_progress')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <KPICard
            title="Resolved"
            value={resolved}
            icon={<CheckCircle fontSize="large" />}
            gradient="linear-gradient(135deg, #10b981 0%, #047857 100%)"
            onClick={() => setDrilldownStatus('resolved')}
          />
        </Grid>
      </Grid>

      {/* Charts Row 1 */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ ...darkGlassCard, p: 3, height: 350, display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700, mb: 2 }}>
              Priority Distribution
            </Typography>
            <Box sx={{ flexGrow: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {priorityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <ChartTooltip
                    contentStyle={{ backgroundColor: 'rgba(13, 27, 51, 0.95)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.15)', color: '#fff' }}
                  />
                  <Legend wrapperStyle={{ color: '#fff' }} />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
        <Grid item xs={12} md={8}>
          <Paper sx={{ ...darkGlassCard, p: 3, height: 350, display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700, mb: 2 }}>
              Complaints Over Time (Last 30 Days)
            </Typography>
            <Box sx={{ flexGrow: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.7} />
                      <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.6)" tick={{ fill: 'rgba(255,255,255,0.65)', fontSize: 12 }} />
                  <YAxis stroke="rgba(255,255,255,0.6)" tick={{ fill: 'rgba(255,255,255,0.65)', fontSize: 12 }} />
                  <ChartTooltip
                    contentStyle={{ backgroundColor: 'rgba(13, 27, 51, 0.95)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.15)', color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#60a5fa" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Charts Row 2 */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ ...darkGlassCard, p: 3, height: 350, display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700, mb: 2 }}>
              Issue Type Breakdown
            </Typography>
            <Box sx={{ flexGrow: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={issueTypeData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" horizontal={false} />
                  <XAxis type="number" stroke="rgba(255,255,255,0.6)" tick={{ fill: 'rgba(255,255,255,0.7)' }} />
                  <YAxis dataKey="name" type="category" stroke="rgba(255,255,255,0.6)" width={115} tick={{ fill: 'rgba(255,255,255,0.75)', fontSize: 12 }} />
                  <ChartTooltip
                    cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                    contentStyle={{ backgroundColor: 'rgba(13, 27, 51, 0.95)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.15)', color: '#fff' }}
                  />
                  <Bar dataKey="count" fill="#60a5fa" radius={[0, 4, 4, 0]}>
                    {issueTypeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#60a5fa', '#3b82f6', '#38bdf8', '#818cf8', '#93c5fd'][index % 5]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ ...darkGlassCard, p: 3, height: 350, overflowY: 'auto' }}>
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700, mb: 2 }}>
              Top Priority & Recent Complaints
            </Typography>
            <Stack spacing={1.5}>
              {recentComplaints.map((complaint) => {
                const statusMeta = getStatusMeta(complaint.status);
                const priorityMeta = getPriorityMeta(complaint.priority_score);
                return (
                  <Box
                    key={complaint.id}
                    onClick={() => setDetailDialog(complaint)}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      '&:hover': { background: 'rgba(255,255,255,0.09)' },
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle1" sx={{ color: '#fff', fontWeight: 600 }}>
                        {complaint.title || 'Untitled Complaint'}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                        {formatTimeAgo(complaint.created_at)} · {complaint.assigned_to_name ? `Assigned to ${complaint.assigned_to_name}` : 'Unassigned'}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Chip label={statusMeta.label} size="small" color={statusMeta.color} />
                      <Chip label={`Priority: ${complaint.priority_score || 50}`} size="small" color={priorityMeta.color} />
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      {/* Drilldown Dialog */}
      <Dialog
        open={Boolean(drilldownStatus)}
        onClose={handleCloseDrilldown}
        fullWidth
        maxWidth="lg"
        PaperProps={{
          sx: {
            height: '80vh',
            background: 'rgba(13, 27, 51, 0.96)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255,255,255,0.14)',
            color: '#fff',
          },
        }}
      >
        <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" fontWeight={700}>
            {drilldownStatus === 'total'
              ? 'Total Complaints'
              : drilldownStatus === 'pending'
              ? 'Pending Complaints'
              : drilldownStatus === 'in_progress'
              ? 'In Progress Complaints'
              : 'Resolved & Closed Complaints'}
          </Typography>
          <IconButton onClick={handleCloseDrilldown} sx={{ color: 'rgba(255,255,255,0.7)' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 2 }}>
          <DataGrid
            rows={drilldownData}
            columns={columns}
            getRowId={(row) => row.id}
            initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
            pageSizeOptions={[10, 25, 50]}
            disableRowSelectionOnClick
            sx={{
              color: '#fff',
              borderColor: 'rgba(255,255,255,0.12)',
              '& .MuiDataGrid-columnHeaders': { backgroundColor: 'rgba(255,255,255,0.06)', color: '#fff' },
              '& .MuiDataGrid-cell': { borderColor: 'rgba(255,255,255,0.08)' },
              '& .MuiDataGrid-footerContainer': { borderColor: 'rgba(255,255,255,0.08)', color: '#fff' },
              '& .MuiTablePagination-root': { color: '#fff' },
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Assign Dialog */}
      <Dialog
        open={Boolean(assignDialog)}
        onClose={() => setAssignDialog(null)}
        fullWidth
        maxWidth="xs"
        PaperProps={{
          sx: {
            background: 'rgba(13, 27, 51, 0.96)',
            border: '1px solid rgba(255,255,255,0.14)',
            color: '#fff',
          },
        }}
      >
        <DialogTitle fontWeight={700}>Assign Officer</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <Typography variant="body2" sx={{ mb: 2, color: 'rgba(255,255,255,0.75)' }}>
            Assign complaint <b>#{assignDialog?.id}</b> ({assignDialog?.title}) to an officer:
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', color: 'rgba(255,255,255,0.82)', fontWeight: 600, mb: 0.75 }}>
            Officer *
          </Typography>
          <Select
            fullWidth
            size="small"
            displayEmpty
            value={selectedOfficer}
            onChange={(e) => setSelectedOfficer(e.target.value)}
          >
            <MenuItem value=""><em>Select an Officer</em></MenuItem>
            {officers.map((off) => (
              <MenuItem key={off.id} value={off.id}>{off.username} ({off.email})</MenuItem>
            ))}
          </Select>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignDialog(null)} sx={{ color: 'rgba(255,255,255,0.65)' }}>Cancel</Button>
          <Button variant="contained" onClick={handleAssign} disabled={!selectedOfficer}>
            Assign
          </Button>
        </DialogActions>
      </Dialog>

      {/* AI Risk & Detail Dialog */}
      <Dialog
        open={Boolean(detailDialog)}
        onClose={() => setDetailDialog(null)}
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
            #{detailDialog?.id} · {detailDialog?.title}
          </Typography>
          <IconButton onClick={() => setDetailDialog(null)} sx={{ color: 'rgba(255,255,255,0.65)' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: 'rgba(255,255,255,0.1)' }}>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)', mb: 2 }}>
            {detailDialog?.description || 'No description provided.'}
          </Typography>
          <Paper sx={{ p: 2, mb: 2, background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(96, 165, 250, 0.25)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <AutoAwesome sx={{ color: '#60a5fa', fontSize: 18 }} />
                <Typography variant="subtitle2" sx={{ color: '#bfdbfe', fontWeight: 700 }}>
                  AI Priority Score: {detailDialog?.priority_score ?? 50}/100
                </Typography>
              </Stack>
              <Button
                size="small"
                onClick={() => handleRescore(detailDialog.id)}
                disabled={rescoringId === detailDialog?.id}
                sx={{ color: '#93c5fd' }}
              >
                {rescoringId === detailDialog?.id ? 'Scoring...' : 'Re-score AI'}
              </Button>
            </Box>
            {detailDialog?.risk_factors && detailDialog.risk_factors.length > 0 ? (
              detailDialog.risk_factors.map((reason, idx) => (
                <Typography key={idx} variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                  • {reason}
                </Typography>
              ))
            ) : (
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                No cached risk factors yet — click Re-score AI to compute.
              </Typography>
            )}
          </Paper>

          {detailDialog?.image_urls && detailDialog.image_urls.length > 0 && (
            <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
              {detailDialog.image_urls.map((img, i) => (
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
          <Button onClick={() => setDetailDialog(null)} sx={{ color: 'rgba(255,255,255,0.7)' }}>Close</Button>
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

export default ControlDashboard;
