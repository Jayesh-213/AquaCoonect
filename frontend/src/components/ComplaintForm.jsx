// frontend/src/components/ComplaintForm.jsx
import React, { useState, useEffect, useRef } from 'react';
import {
    TextField, Select, MenuItem, Button, Box, Typography, CircularProgress,
    InputAdornment, IconButton, Alert, Snackbar, Paper, Chip, Stack, List,
    ListItemButton, ListItemText, Tooltip
} from '@mui/material';
import { Search as SearchIcon, MyLocation as MyLocationIcon, AutoAwesome, LocationOn } from '@mui/icons-material';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import api from '../api';
import { darkGlassCard, getPriorityMeta, FieldLabel } from '../utils/uiConstants';
import { geocodeAddress, reverseGeocode } from '../utils/geocode';

const LocationPicker = ({ position, onLocationSelect }) => {
    useMapEvents({
        click(e) {
            onLocationSelect(e.latlng.lat, e.latlng.lng);
        },
    });
    return <Marker position={position} />;
};

const MapFlyTo = ({ position, flyTrigger }) => {
    const map = useMap();
    useEffect(() => {
        if (flyTrigger > 0) {
            map.flyTo(position, 13, { duration: 0.7 });
        }
    }, [flyTrigger, position, map]);
    return null;
};

const DEFAULT_COORDS = { latitude: 23.2599, longitude: 77.4126 };

const ComplaintForm = ({ onSubmitted }) => {
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        issue_type: '',
        address: '',
        ...DEFAULT_COORDS,
    });
    const [images, setImages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchingLocation, setSearchingLocation] = useState(false);
    const [suggestions, setSuggestions] = useState([]);
    const [flyTrigger, setFlyTrigger] = useState(0);
    const [locationPinned, setLocationPinned] = useState(false);
    const [lastResult, setLastResult] = useState(null);
    const [toast, setToast] = useState({ open: false, severity: 'info', message: '' });

    // Skip debounced lookup right after we programmatically fill the address (click/GPS/pick).
    const skipNextAutoSearch = useRef(false);

    const showToast = (message, severity = 'info') => {
        setToast({ open: true, severity, message });
    };

    const applyPlace = (lat, lon, label) => {
        skipNextAutoSearch.current = true;
        setFormData((prev) => ({
            ...prev,
            latitude: lat,
            longitude: lon,
            address: label || prev.address,
        }));
        setLocationPinned(true);
        setSuggestions([]);
        setFlyTrigger((n) => n + 1);
    };

    // Real-time debounced geocoding as the user types in Location Address.
    useEffect(() => {
        const query = formData.address.trim();
        if (skipNextAutoSearch.current) {
            skipNextAutoSearch.current = false;
            return undefined;
        }
        if (query.length < 3) {
            setSuggestions([]);
            return undefined;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setSearchingLocation(true);
            try {
                const matches = await geocodeAddress(query, controller.signal);
                setSuggestions(matches);
                if (matches.length > 0) {
                    // Auto-preview top match on map immediately so typed city/place reflects live.
                    setFormData((prev) => ({ ...prev, latitude: matches[0].lat, longitude: matches[0].lon }));
                    setLocationPinned(true);
                    setFlyTrigger((n) => n + 1);
                }
            } catch (err) {
                if (err.name !== 'AbortError') setSuggestions([]);
            } finally {
                setSearchingLocation(false);
            }
        }, 550);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [formData.address]);

    const handleAddressSearch = async () => {
        if (!formData.address.trim()) return;
        setSearchingLocation(true);
        try {
            const matches = await geocodeAddress(formData.address);
            if (matches.length > 0) {
                applyPlace(matches[0].lat, matches[0].lon, matches[0].label);
                showToast(`Pinned: ${matches[0].label.split(',').slice(0, 2).join(',')}`, 'success');
            } else {
                showToast('Place not found. Try a nearby landmark or click directly on the map.', 'warning');
            }
        } catch {
            showToast('Location lookup failed. Please click on the map to place the pin.', 'error');
        } finally {
            setSearchingLocation(false);
        }
    };

    const handleUseMyLocation = () => {
        if (!navigator.geolocation) {
            showToast('Geolocation is not supported by your browser.', 'warning');
            return;
        }
        setSearchingLocation(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                const addr = await reverseGeocode(latitude, longitude).catch(() => '');
                applyPlace(latitude, longitude, addr || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
                showToast('Detected your current GPS location.', 'success');
                setSearchingLocation(false);
            },
            () => {
                showToast('Unable to access GPS. Allow location permission or search by address.', 'warning');
                setSearchingLocation(false);
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    };

    const handleMapClick = async (lat, lng) => {
        setFormData((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        setLocationPinned(true);
        setSuggestions([]);
        const addr = await reverseGeocode(lat, lng).catch(() => '');
        if (addr) {
            skipNextAutoSearch.current = true;
            setFormData((prev) => ({ ...prev, address: addr }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setLastResult(null);

        // If the user typed an address without waiting for debounce, resolve it before submitting.
        let coords = { latitude: formData.latitude, longitude: formData.longitude };
        if (formData.address.trim() && !locationPinned) {
            try {
                const matches = await geocodeAddress(formData.address);
                if (matches.length > 0) {
                    coords = { latitude: matches[0].lat, longitude: matches[0].lon };
                }
            } catch {
                // Keep existing map pin if lookup fails.
            }
        }

        const formDataObj = new FormData();
        formDataObj.append('title', formData.title.trim());
        formDataObj.append('description', formData.description.trim());
        formDataObj.append('issue_type', formData.issue_type);
        formDataObj.append('address', formData.address.trim());
        formDataObj.append('latitude', coords.latitude);
        formDataObj.append('longitude', coords.longitude);
        images.forEach((image) => formDataObj.append('images', image));

        try {
            const response = await api.post('/api/complaints/submit', formDataObj, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            setLastResult({
                id: response.data?.data?.id,
                score: response.data?.priority_score,
                riskLevel: response.data?.risk_level,
                explanation: response.data?.explanation || [],
            });
            showToast(`Complaint submitted! ML Priority Score: ${response.data.priority_score}`, 'success');

            skipNextAutoSearch.current = true;
            setFormData({ title: '', description: '', issue_type: '', address: '', ...DEFAULT_COORDS });
            setLocationPinned(false);
            setSuggestions([]);
            setImages([]);
            if (typeof onSubmitted === 'function') onSubmitted();
        } catch (error) {
            const msg =
                error.response?.data?.error ||
                error.response?.data?.errors?.join('. ') ||
                error.message ||
                'Error submitting complaint';
            showToast('Submission failed: ' + msg, 'error');
        } finally {
            setLoading(false);
        }
    };

    const resultPriority = lastResult ? getPriorityMeta(lastResult.score) : null;

    return (
        <Box component="form" onSubmit={handleSubmit} sx={{ ...darkGlassCard, p: { xs: 2.5, md: 3.5 } }}>
            <Typography variant="h5" sx={{ mb: 0.5, fontWeight: 700, color: '#fff' }}>
                Report Water Issue
            </Typography>
            <Typography variant="body2" sx={{ mb: 3, color: 'rgba(255,255,255,0.6)' }}>
                Type any location, use GPS, or click the map — our ML service scores hazard severity automatically.
            </Typography>

            {lastResult && (
                <Paper sx={{ p: 2, mb: 3, background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1, flexWrap: 'wrap' }}>
                        <AutoAwesome sx={{ color: '#6ee7b7' }} />
                        <Typography variant="subtitle1" sx={{ color: '#fff', fontWeight: 700 }}>
                            Complaint #{lastResult.id} Submitted
                        </Typography>
                        <Chip
                            size="small"
                            label={`Priority ${lastResult.score}/100 · ${lastResult.riskLevel || resultPriority?.label}`}
                            color={resultPriority?.color || 'info'}
                            sx={{ fontWeight: 700 }}
                        />
                    </Stack>
                    {lastResult.explanation.map((line, i) => (
                        <Typography key={i} variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                            • {line}
                        </Typography>
                    ))}
                </Paper>
            )}

            <Stack spacing={2.25}>
                <Box>
                    <FieldLabel required>Title</FieldLabel>
                    <TextField
                        fullWidth
                        size="small"
                        placeholder="e.g., Main pipeline burst near market road"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        required
                    />
                </Box>

                <Box>
                    <FieldLabel>Description</FieldLabel>
                    <TextField
                        fullWidth
                        size="small"
                        multiline
                        rows={3}
                        placeholder="Describe severity, duration, or affected households..."
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                </Box>

                <Box>
                    <FieldLabel required>Issue Type</FieldLabel>
                    <Select
                        fullWidth
                        size="small"
                        value={formData.issue_type}
                        onChange={(e) => setFormData({ ...formData, issue_type: e.target.value })}
                        displayEmpty
                        required
                    >
                        <MenuItem value="" disabled>Select Issue Type</MenuItem>
                        <MenuItem value="pipe_breakage">Pipe Breakage</MenuItem>
                        <MenuItem value="water_leakage">Water Leakage</MenuItem>
                        <MenuItem value="water_logging">Water Logging</MenuItem>
                        <MenuItem value="contamination">Water Contamination</MenuItem>
                        <MenuItem value="low_pressure">Low Water Pressure</MenuItem>
                    </Select>
                </Box>

                <Box sx={{ position: 'relative' }}>
                    <FieldLabel>Location Address</FieldLabel>
                    <TextField
                        fullWidth
                        size="small"
                        value={formData.address}
                        onChange={(e) => {
                            setLocationPinned(false);
                            setFormData({ ...formData, address: e.target.value });
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddressSearch();
                            }
                        }}
                        placeholder="Type any city, area, or street (e.g., Sehore, MP Nagar)..."
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <Tooltip title="Detect my GPS location">
                                        <IconButton onClick={handleUseMyLocation} disabled={searchingLocation} size="small" sx={{ color: '#6ee7b7' }}>
                                            <MyLocationIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Search address on map">
                                        <IconButton onClick={handleAddressSearch} disabled={searchingLocation} size="small" sx={{ color: '#60a5fa' }}>
                                            {searchingLocation ? <CircularProgress size={18} /> : <SearchIcon fontSize="small" />}
                                        </IconButton>
                                    </Tooltip>
                                </InputAdornment>
                            ),
                        }}
                    />

                    {suggestions.length > 0 && (
                        <Paper
                            sx={{
                                mt: 0.5,
                                maxHeight: 170,
                                overflowY: 'auto',
                                background: 'rgba(13, 27, 51, 0.96)',
                                border: '1px solid rgba(96, 165, 250, 0.35)',
                            }}
                        >
                            <List dense disablePadding>
                                {suggestions.map((item, idx) => (
                                    <ListItemButton
                                        key={`${item.lat}-${item.lon}-${idx}`}
                                        onClick={() => applyPlace(item.lat, item.lon, item.label)}
                                        sx={{ '&:hover': { background: 'rgba(96, 165, 250, 0.14)' } }}
                                    >
                                        <LocationOn sx={{ fontSize: 16, color: '#60a5fa', mr: 1 }} />
                                        <ListItemText
                                            primary={item.label}
                                            primaryTypographyProps={{ fontSize: '0.8rem', color: '#f1f5f9', noWrap: true }}
                                        />
                                    </ListItemButton>
                                ))}
                            </List>
                        </Paper>
                    )}

                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)', mt: 0.75, display: 'block' }}>
                        Pinned coordinates: {formData.latitude.toFixed(4)}, {formData.longitude.toFixed(4)} — click anywhere on the map to adjust.
                    </Typography>
                </Box>

                <Box sx={{ height: '300px', width: '100%', borderRadius: 2, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.18)' }}>
                    <MapContainer
                        center={[formData.latitude, formData.longitude]}
                        zoom={13}
                        style={{ height: '100%', width: '100%' }}
                    >
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        <MapFlyTo position={[formData.latitude, formData.longitude]} flyTrigger={flyTrigger} />
                        <LocationPicker
                            position={[formData.latitude, formData.longitude]}
                            onLocationSelect={handleMapClick}
                        />
                    </MapContainer>
                </Box>

                <Box sx={{ display: 'flex', gap: 2, pt: 1, flexWrap: 'wrap' }}>
                    <Button
                        variant="outlined"
                        component="label"
                        sx={{ borderColor: 'rgba(255,255,255,0.28)', color: '#fff' }}
                    >
                        {images.length > 0 ? `${images.length} Photo(s) Selected` : 'Upload Photos'}
                        <input
                            type="file"
                            hidden
                            multiple
                            accept="image/*"
                            onChange={(e) => setImages([...e.target.files])}
                        />
                    </Button>

                    <Button
                        type="submit"
                        variant="contained"
                        color="primary"
                        disabled={loading}
                    >
                        {loading ? <CircularProgress size={22} sx={{ color: '#fff' }} /> : 'Submit Complaint'}
                    </Button>
                </Box>
            </Stack>

            <Snackbar
                open={toast.open}
                autoHideDuration={4500}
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

export default ComplaintForm;
