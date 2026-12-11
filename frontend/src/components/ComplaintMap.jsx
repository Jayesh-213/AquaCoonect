// frontend/src/components/ComplaintMap.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, Paper, Typography, FormGroup, FormControlLabel, Checkbox, Slider,
  Chip, Stack, Button, CircularProgress, Alert, Dialog, DialogTitle,
  DialogContent, DialogActions, IconButton
} from '@mui/material';
import { Close as CloseIcon, AutoAwesome } from '@mui/icons-material';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../api';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { formatIssueType, getPriorityMeta, getStatusMeta } from '../utils/uiConstants';

let MarkerClusterGroup;
try {
  MarkerClusterGroup = require('react-leaflet-cluster').default || require('react-leaflet-cluster');
} catch {
  MarkerClusterGroup = ({ children }) => <>{children}</>;
}

const getMarkerIcon = (priority) => {
  let color = '#9ca3af';
  if (priority >= 80) color = '#ef4444';
  else if (priority >= 60) color = '#f59e0b';
  else if (priority >= 40) color = '#3b82f6';
  else if (priority > 0) color = '#10b981';

  return L.divIcon({
    className: 'custom-div-icon',
    html: `<div style="background-color: ${color}; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 6px rgba(0,0,0,0.4);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
};

const ISSUE_TYPES = [
  'pipe_breakage',
  'water_leakage',
  'water_logging',
  'contamination',
  'low_pressure',
];

const STATUSES = ['pending', 'in_progress', 'resolved', 'closed'];

const FitMapToComplaints = ({ complaints }) => {
  const map = useMap();
  useEffect(() => {
    const valid = complaints
      .map((c) => [parseFloat(c.latitude), parseFloat(c.longitude)])
      .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
    if (valid.length === 1) {
      map.flyTo(valid[0], 13, { duration: 0.6 });
    } else if (valid.length > 1) {
      map.fitBounds(L.latLngBounds(valid), { padding: [50, 50], maxZoom: 13 });
    }
  }, [complaints, map]);
  return null;
};

const overlayCardStyles = {
  background: 'rgba(10, 22, 45, 0.85)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
  borderRadius: '16px',
  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.35)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  color: '#fff',
  p: 2,
};

const ComplaintMap = ({ refreshSignal = 0 }) => {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const [statusFilter, setStatusFilter] = useState({
    pending: true,
    in_progress: true,
    resolved: true,
    closed: true,
  });

  const [issueTypeFilter, setIssueTypeFilter] = useState(
    ISSUE_TYPES.reduce((acc, type) => ({ ...acc, [type]: true }), {})
  );

  const [priorityRange, setPriorityRange] = useState([0, 100]);

  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/complaints/list?limit=500');
      if (response.data?.success) {
        setComplaints(response.data.data || []);
        setError('');
      } else {
        setError('Failed to fetch complaints.');
      }
    } catch {
      setError('An error occurred while fetching complaints.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints, refreshSignal]);

  const handleStatusChange = (event) => {
    setStatusFilter({ ...statusFilter, [event.target.name]: event.target.checked });
  };

  const handleIssueTypeChange = (event) => {
    setIssueTypeFilter({ ...issueTypeFilter, [event.target.name]: event.target.checked });
  };

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (!c.latitude || !c.longitude) return false;
      const statusMatch = statusFilter[c.status] ?? true;
      const typeMatch = issueTypeFilter[c.issue_type] ?? true;
      const priority = c.priority_score || 0;
      return statusMatch && typeMatch && priority >= priorityRange[0] && priority <= priorityRange[1];
    });
  }, [complaints, statusFilter, issueTypeFilter, priorityRange]);

  return (
    <Box sx={{ position: 'relative', height: 'calc(100vh - 140px)', minHeight: '520px', width: '100%', borderRadius: '16px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.12)' }}>
      {loading && (
        <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 2000 }}>
          <CircularProgress />
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ position: 'absolute', top: 16, right: 16, zIndex: 2000 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ height: '100%', width: '100%' }}>
        <MapContainer
          center={[23.2599, 77.4126]}
          zoom={12}
          style={{ height: '100%', width: '100%', zIndex: 0 }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitMapToComplaints complaints={filteredComplaints} />

          <MarkerClusterGroup chunkedLoading>
            {filteredComplaints.map((complaint) => {
              const statusMeta = getStatusMeta(complaint.status);
              const priorityMeta = getPriorityMeta(complaint.priority_score);
              return (
                <Marker
                  key={complaint.id}
                  position={[parseFloat(complaint.latitude), parseFloat(complaint.longitude)]}
                  icon={getMarkerIcon(complaint.priority_score)}
                >
                  <Popup>
                    <Box sx={{ minWidth: 210 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5, color: '#1e3a8a' }}>
                        #{complaint.id} · {complaint.title}
                      </Typography>

                      <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
                        <Chip label={formatIssueType(complaint.issue_type)} size="small" />
                        <Chip label={statusMeta.label} size="small" color={statusMeta.color} />
                      </Stack>

                      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, fontWeight: 600 }}>
                        Priority: {complaint.priority_score ?? 'N/A'} ({priorityMeta.label})
                      </Typography>

                      {complaint.address && (
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                          {complaint.address}
                        </Typography>
                      )}

                      <Typography variant="caption" display="block" color="text.secondary" sx={{ mb: 1 }}>
                        Reported: {new Date(complaint.created_at).toLocaleDateString()}
                      </Typography>

                      <Button
                        size="small"
                        variant="contained"
                        onClick={() => setSelectedComplaint(complaint)}
                        sx={{ textTransform: 'none', py: 0.4, px: 1.5 }}
                      >
                        Inspect Details & AI Risk
                      </Button>
                    </Box>
                  </Popup>
                </Marker>
              );
            })}
          </MarkerClusterGroup>
        </MapContainer>
      </Box>

      {/* Filter Panel */}
      <Paper elevation={0} sx={{ ...overlayCardStyles, position: 'absolute', top: 16, left: 16, zIndex: 1000, width: 250, maxHeight: 'calc(100% - 32px)', overflowY: 'auto' }}>
        <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700, mb: 1.5 }}>
          Filters
        </Typography>

        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: 700, textTransform: 'uppercase' }}>
          Status
        </Typography>
        <FormGroup sx={{ mb: 1.5 }}>
          {STATUSES.map((status) => (
            <FormControlLabel
              key={status}
              control={
                <Checkbox
                  checked={statusFilter[status]}
                  onChange={handleStatusChange}
                  name={status}
                  size="small"
                  sx={{ color: 'rgba(255,255,255,0.6)', '&.Mui-checked': { color: '#60a5fa' } }}
                />
              }
              label={<Typography variant="body2" sx={{ textTransform: 'capitalize', color: '#fff' }}>{status.replace('_', ' ')}</Typography>}
            />
          ))}
        </FormGroup>

        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: 700, textTransform: 'uppercase' }}>
          Issue Type
        </Typography>
        <FormGroup sx={{ mb: 1.5 }}>
          {ISSUE_TYPES.map((type) => (
            <FormControlLabel
              key={type}
              control={
                <Checkbox
                  checked={issueTypeFilter[type]}
                  onChange={handleIssueTypeChange}
                  name={type}
                  size="small"
                  sx={{ color: 'rgba(255,255,255,0.6)', '&.Mui-checked': { color: '#60a5fa' } }}
                />
              }
              label={<Typography variant="body2" sx={{ color: '#fff' }}>{formatIssueType(type)}</Typography>}
            />
          ))}
        </FormGroup>

        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: 700, textTransform: 'uppercase' }}>
          Priority Range
        </Typography>
        <Slider
          value={priorityRange}
          onChange={(_, val) => setPriorityRange(val)}
          valueLabelDisplay="auto"
          min={0}
          max={100}
          sx={{ color: '#60a5fa', mb: 1 }}
        />

        <Typography variant="body2" sx={{ fontWeight: 700, color: '#93c5fd', textAlign: 'center', mt: 1 }}>
          Showing {filteredComplaints.length} complaints
        </Typography>
      </Paper>

      {/* Map Legend */}
      <Paper elevation={0} sx={{ ...overlayCardStyles, position: 'absolute', bottom: 16, right: 16, zIndex: 1000, p: 1.5 }}>
        <Typography variant="subtitle2" sx={{ color: '#fff', fontWeight: 700, mb: 1 }}>
          Priority Levels
        </Typography>
        <Stack spacing={0.75}>
          {[
            { label: 'Critical (80-100)', color: '#ef4444' },
            { label: 'High (60-79)', color: '#f59e0b' },
            { label: 'Medium (40-59)', color: '#3b82f6' },
            { label: 'Low (1-39)', color: '#10b981' },
            { label: 'Unscored', color: '#9ca3af' },
          ].map((item) => (
            <Stack direction="row" alignItems="center" spacing={1} key={item.label}>
              <Box sx={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: item.color, border: '1px solid white' }} />
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)' }}>{item.label}</Typography>
            </Stack>
          ))}
        </Stack>
      </Paper>

      {/* In-app Detail Modal */}
      <Dialog
        open={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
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
            #{selectedComplaint?.id} · {selectedComplaint?.title}
          </Typography>
          <IconButton onClick={() => setSelectedComplaint(null)} sx={{ color: 'rgba(255,255,255,0.65)' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: 'rgba(255,255,255,0.1)' }}>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)', mb: 2 }}>
            {selectedComplaint?.description || 'No description provided.'}
          </Typography>
          <Paper sx={{ p: 2, mb: 2, background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(96, 165, 250, 0.25)' }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <AutoAwesome sx={{ color: '#60a5fa', fontSize: 18 }} />
              <Typography variant="subtitle2" sx={{ color: '#bfdbfe', fontWeight: 700 }}>
                AI Priority Score: {selectedComplaint?.priority_score ?? 50}/100
              </Typography>
            </Stack>
            {selectedComplaint?.risk_factors && selectedComplaint.risk_factors.length > 0 ? (
              selectedComplaint.risk_factors.map((rf, i) => (
                <Typography key={i} variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                  • {rf}
                </Typography>
              ))
            ) : (
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                No detailed risk breakdown recorded.
              </Typography>
            )}
          </Paper>
          {selectedComplaint?.image_urls && selectedComplaint.image_urls.length > 0 && (
            <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
              {selectedComplaint.image_urls.map((img, i) => (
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
          <Button onClick={() => setSelectedComplaint(null)} sx={{ color: 'rgba(255,255,255,0.7)' }}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ComplaintMap;
