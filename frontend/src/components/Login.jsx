// frontend/src/components/Login.jsx
import React, { useState } from 'react';
import {
    Box, Paper, Typography, TextField, Button, Alert, Divider,
    CircularProgress, IconButton, InputAdornment, Stack
} from '@mui/material';
import {
    WaterDrop, AdminPanelSettings, Engineering, Person,
    Visibility, VisibilityOff, MailOutline, LockOutlined,
    PersonOutline, PhoneOutlined, AutoAwesome, LocationOn, VerifiedUser
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { FieldLabel } from '../utils/uiConstants';

const HIGHLIGHTS = [
    {
        icon: <AutoAwesome sx={{ fontSize: 20, color: '#60a5fa' }} />,
        title: 'AI Hazard Scoring (1–100)',
        desc: 'Ranks burst pipes, contamination, and water-logging by weather, soil & terrain risk.',
    },
    {
        icon: <LocationOn sx={{ fontSize: 20, color: '#38bdf8' }} />,
        title: 'Live Pin & Address Detection',
        desc: 'Type any location or use GPS to place pins accurately on the real-time city map.',
    },
    {
        icon: <VerifiedUser sx={{ fontSize: 20, color: '#34d399' }} />,
        title: 'Transparent Resolution Loop',
        desc: 'Track progress from citizen report to field officer repair with proof photos.',
    },
];

const DEMO_ROLES = [
    { label: 'Admin', icon: <AdminPanelSettings sx={{ fontSize: 16 }} />, email: 'admin@example.com', color: '#60a5fa' },
    { label: 'Officer', icon: <Engineering sx={{ fontSize: 16 }} />, email: 'officer@example.com', color: '#fb923c' },
    { label: 'Citizen', icon: <Person sx={{ fontSize: 16 }} />, email: 'citizen@example.com', color: '#34d399' },
];

export default function Login() {
    const [mode, setMode] = useState('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [username, setUsername] = useState('');
    const [phone, setPhone] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState('');
    const { login, register } = useAuth();

    const handleDemoLogin = (demoEmail) => {
        setMode('login');
        setEmail(demoEmail);
        setPassword('password123');
        setError('');
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        if (!email || !password) {
            setError('Please enter both email and password.');
            return;
        }
        setLoading('login');
        const result = await login({ email, password });
        if (!result.success) setError(result.error);
        setLoading('');
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setError('');
        if (!username || !email || !password) {
            setError('Please fill in all required fields.');
            return;
        }
        if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }
        setLoading('register');
        const result = await register({ username, email, phone, password });
        if (!result.success) setError(result.error);
        setLoading('');
    };

    const switchMode = (newMode) => {
        setMode(newMode);
        setError('');
        setEmail('');
        setPassword('');
        setUsername('');
        setPhone('');
    };

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'radial-gradient(900px 500px at 10% 10%, rgba(59,130,246,0.16), transparent), radial-gradient(800px 500px at 90% 85%, rgba(16,185,129,0.10), transparent), linear-gradient(155deg, #070d1a 0%, #0d1b33 52%, #13294b 100%)',
                p: { xs: 2, md: 4 },
            }}
        >
            <Box
                sx={{
                    width: '100%',
                    maxWidth: 980,
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1.05fr 0.95fr' },
                    gap: { xs: 3, md: 5 },
                    alignItems: 'center',
                }}
            >
                {/* Left Showcase Column (Desktop) */}
                <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', gap: 3, pr: 2 }}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                        <Box
                            sx={{
                                width: 46,
                                height: 46,
                                borderRadius: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                                boxShadow: '0 8px 24px rgba(59,130,246,0.35)',
                            }}
                        >
                            <WaterDrop sx={{ fontSize: 26, color: '#fff' }} />
                        </Box>
                        <Box>
                            <Typography variant="h5" sx={{ color: '#f8fafc', fontWeight: 800, lineHeight: 1.1 }}>
                                AquaConnect
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#94a3b8', fontSize: '0.78rem' }}>
                                Smart Water Management System
                            </Typography>
                        </Box>
                    </Stack>

                    <Box>
                        <Typography variant="h3" sx={{ color: '#fff', fontWeight: 800, lineHeight: 1.15, mb: 1.5, fontSize: '2.25rem' }}>
                            Faster water-issue triage from pin to repair.
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#94a3b8', lineHeight: 1.6 }}>
                            Report leaks, burst mains, and flooding in seconds. ML scoring surfaces high-risk incidents so field teams act where it matters first.
                        </Typography>
                    </Box>

                    <Stack spacing={1.75}>
                        {HIGHLIGHTS.map((item) => (
                            <Box
                                key={item.title}
                                sx={{
                                    display: 'flex',
                                    gap: 1.75,
                                    p: 1.75,
                                    borderRadius: '14px',
                                    background: 'rgba(255, 255, 255, 0.03)',
                                    border: '1px solid rgba(255, 255, 255, 0.07)',
                                }}
                            >
                                <Box
                                    sx={{
                                        width: 38,
                                        height: 38,
                                        borderRadius: '10px',
                                        flexShrink: 0,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        background: 'rgba(255,255,255,0.05)',
                                    }}
                                >
                                    {item.icon}
                                </Box>
                                <Box>
                                    <Typography variant="subtitle2" sx={{ color: '#f1f5f9', fontWeight: 700 }}>
                                        {item.title}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: '#94a3b8', lineHeight: 1.45, display: 'block' }}>
                                        {item.desc}
                                    </Typography>
                                </Box>
                            </Box>
                        ))}
                    </Stack>
                </Box>

                {/* Right Auth Card */}
                <Paper
                    elevation={0}
                    sx={{
                        p: { xs: 3, sm: 4 },
                        width: '100%',
                        maxWidth: 440,
                        mx: 'auto',
                        background: 'rgba(13, 23, 44, 0.88)',
                        backdropFilter: 'blur(28px)',
                        WebkitBackdropFilter: 'blur(28px)',
                        borderRadius: '22px',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
                    }}
                >
                    {/* Mobile Brand Header */}
                    <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', alignItems: 'center', mb: 2.5 }}>
                        <Box
                            sx={{
                                width: 48,
                                height: 48,
                                borderRadius: '14px',
                                mb: 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                            }}
                        >
                            <WaterDrop sx={{ fontSize: 26, color: '#fff' }} />
                        </Box>
                        <Typography variant="h6" sx={{ color: '#fff', fontWeight: 800 }}>
                            AquaConnect
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                            Smart Water Management System
                        </Typography>
                    </Box>

                    {/* Segmented Mode Switcher */}
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: 0.75,
                            p: 0.6,
                            mb: 2.75,
                            borderRadius: '12px',
                            background: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid rgba(255, 255, 255, 0.07)',
                        }}
                    >
                        {[
                            { key: 'login', label: 'Sign In' },
                            { key: 'register', label: 'Create Account' },
                        ].map((tab) => {
                            const active = mode === tab.key;
                            return (
                                <Button
                                    key={tab.key}
                                    onClick={() => switchMode(tab.key)}
                                    sx={{
                                        py: 0.9,
                                        borderRadius: '9px',
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        color: active ? '#fff' : '#94a3b8',
                                        background: active ? 'rgba(59, 130, 246, 0.25)' : 'transparent',
                                        border: active ? '1px solid rgba(96, 165, 250, 0.35)' : '1px solid transparent',
                                        '&:hover': { background: active ? 'rgba(59, 130, 246, 0.3)' : 'rgba(255,255,255,0.05)' },
                                    }}
                                >
                                    {tab.label}
                                </Button>
                            );
                        })}
                    </Box>

                    {/* Quick Demo Access */}
                    <Box sx={{ mb: 2.5 }}>
                        <Typography
                            variant="overline"
                            sx={{ color: '#64748b', display: 'block', textAlign: 'center', mb: 1, fontSize: '0.65rem', letterSpacing: '1.4px' }}
                        >
                            Quick Demo Access
                        </Typography>
                        <Stack direction="row" spacing={1}>
                            {DEMO_ROLES.map((demo) => {
                                const selected = mode === 'login' && email === demo.email;
                                return (
                                    <Button
                                        key={demo.label}
                                        fullWidth
                                        variant="outlined"
                                        startIcon={demo.icon}
                                        disabled={!!loading}
                                        onClick={() => handleDemoLogin(demo.email)}
                                        sx={{
                                            py: 0.9,
                                            px: 1,
                                            borderRadius: '10px',
                                            fontSize: '0.74rem',
                                            fontWeight: 600,
                                            color: demo.color,
                                            borderColor: selected ? demo.color : `${demo.color}44`,
                                            background: selected ? `${demo.color}1A` : 'transparent',
                                            '&:hover': { borderColor: demo.color, background: `${demo.color}14` },
                                        }}
                                    >
                                        {demo.label}
                                    </Button>
                                );
                            })}
                        </Stack>
                    </Box>

                    <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)', mb: 2.5 }}>
                        <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.72rem' }}>
                            {mode === 'login' ? 'enter your credentials' : 'register as a citizen'}
                        </Typography>
                    </Divider>

                    {error && (
                        <Alert severity="error" sx={{ mb: 2, borderRadius: '10px', fontSize: '0.8rem' }}>
                            {error}
                        </Alert>
                    )}

                    {mode === 'login' ? (
                        <form onSubmit={handleLogin}>
                            <Stack spacing={2}>
                                <Box>
                                    <FieldLabel required>Email Address</FieldLabel>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        placeholder="you@example.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <MailOutline sx={{ fontSize: 18, color: '#64748b' }} />
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Box>

                                <Box>
                                    <FieldLabel required>Password</FieldLabel>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        placeholder="Enter your password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <LockOutlined sx={{ fontSize: 18, color: '#64748b' }} />
                                                </InputAdornment>
                                            ),
                                            endAdornment: (
                                                <InputAdornment position="end">
                                                    <IconButton
                                                        onClick={() => setShowPassword(!showPassword)}
                                                        edge="end"
                                                        size="small"
                                                        sx={{ color: '#94a3b8' }}
                                                    >
                                                        {showPassword ? <VisibilityOff sx={{ fontSize: 18 }} /> : <Visibility sx={{ fontSize: 18 }} />}
                                                    </IconButton>
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Box>

                                <Button
                                    fullWidth
                                    type="submit"
                                    variant="contained"
                                    disabled={!!loading}
                                    sx={{
                                        mt: 0.5,
                                        py: 1.25,
                                        borderRadius: '11px',
                                        fontWeight: 700,
                                        fontSize: '0.9rem',
                                        background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                                        boxShadow: '0 8px 24px rgba(59,130,246,0.35)',
                                    }}
                                >
                                    {loading === 'login' ? <CircularProgress size={20} sx={{ color: '#fff' }} /> : 'Sign In'}
                                </Button>
                            </Stack>
                        </form>
                    ) : (
                        <form onSubmit={handleRegister}>
                            <Stack spacing={1.75}>
                                <Box>
                                    <FieldLabel required>Full Name</FieldLabel>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        required
                                        placeholder="Jayesh Kumar"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <PersonOutline sx={{ fontSize: 18, color: '#64748b' }} />
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Box>

                                <Box>
                                    <FieldLabel required>Email Address</FieldLabel>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        required
                                        placeholder="you@example.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <MailOutline sx={{ fontSize: 18, color: '#64748b' }} />
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Box>

                                <Box>
                                    <FieldLabel>Phone (optional)</FieldLabel>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        placeholder="+91 98765 43210"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <PhoneOutlined sx={{ fontSize: 18, color: '#64748b' }} />
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Box>

                                <Box>
                                    <FieldLabel required>Password</FieldLabel>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        required
                                        placeholder="Min 6 characters"
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <LockOutlined sx={{ fontSize: 18, color: '#64748b' }} />
                                                </InputAdornment>
                                            ),
                                            endAdornment: (
                                                <InputAdornment position="end">
                                                    <IconButton
                                                        onClick={() => setShowPassword(!showPassword)}
                                                        edge="end"
                                                        size="small"
                                                        sx={{ color: '#94a3b8' }}
                                                    >
                                                        {showPassword ? <VisibilityOff sx={{ fontSize: 18 }} /> : <Visibility sx={{ fontSize: 18 }} />}
                                                    </IconButton>
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Box>

                                <Button
                                    fullWidth
                                    type="submit"
                                    variant="contained"
                                    disabled={!!loading}
                                    sx={{
                                        mt: 0.5,
                                        py: 1.25,
                                        borderRadius: '11px',
                                        fontWeight: 700,
                                        fontSize: '0.9rem',
                                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                        boxShadow: '0 8px 24px rgba(16,185,129,0.3)',
                                    }}
                                >
                                    {loading === 'register' ? <CircularProgress size={20} sx={{ color: '#fff' }} /> : 'Create Account'}
                                </Button>
                            </Stack>
                        </form>
                    )}
                </Paper>
            </Box>
        </Box>
    );
}
