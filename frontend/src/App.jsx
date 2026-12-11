// frontend/src/App.jsx
import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
    Box,
    AppBar,
    Toolbar,
    Typography,
    IconButton,
    CircularProgress,
    Chip,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import { Menu as MenuIcon, FiberManualRecord } from '@mui/icons-material';
import Sidebar, { DRAWER_WIDTH } from './components/Sidebar';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './components/Login';
import { useComplaintStream } from './hooks/useComplaintStream';

// Lazy-load heavy dashboard views for faster initial load
const ControlDashboard = lazy(() => import('./components/ControlDashboard'));
const ComplaintMap = lazy(() => import('./components/ComplaintMap'));
const DepartmentPerformance = lazy(() => import('./components/DepartmentPerformance'));
const AnalyticsDashboard = lazy(() => import('./components/AnalyticsDashboard'));
const ComplaintDashboard = lazy(() => import('./components/ComplaintDashboard'));
const ComplaintForm = lazy(() => import('./components/ComplaintForm'));
const WorkerBoard = lazy(() => import('./components/WorkerBoard'));
const CitizenDashboard = lazy(() => import('./components/CitizenDashboard'));

function getDefaultViewForRole(role) {
    if (role === 'officer') return 'worker';
    if (role === 'citizen') return 'citizen_dash';
    return 'dashboard';
}

function LoadingFallback() {
    return (
        <Box
            sx={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '60vh',
            }}
        >
            <CircularProgress sx={{ color: 'rgba(255,255,255,0.6)' }} />
        </Box>
    );
}

function AppContent() {
    const { user, loading, logout } = useAuth();
    const [activeView, setActiveView] = useState('dashboard');
    const [mobileOpen, setMobileOpen] = useState(false);
    const [refreshSignal, setRefreshSignal] = useState(0);
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    // Keep sidebar highlight synchronized with the user's role on login.
    useEffect(() => {
        if (user?.role) {
            setActiveView(getDefaultViewForRole(user.role));
        }
    }, [user?.id, user?.role]);

    const handleStreamEvent = useCallback(() => {
        setRefreshSignal((prev) => prev + 1);
    }, []);

    const liveConnected = useComplaintStream(user, handleStreamEvent);

    if (loading) {
        return <LoadingFallback />;
    }

    if (!user) {
        return <Login />;
    }

    const renderView = () => {
        switch (activeView) {
            case 'dashboard':
                if (user.role === 'officer') return <WorkerBoard refreshSignal={refreshSignal} />;
                if (user.role === 'citizen') return <CitizenDashboard refreshSignal={refreshSignal} />;
                return <ControlDashboard refreshSignal={refreshSignal} />;
            case 'map':
                return <ComplaintMap refreshSignal={refreshSignal} />;
            case 'performance':
                return <DepartmentPerformance refreshSignal={refreshSignal} />;
            case 'analytics':
                return <AnalyticsDashboard refreshSignal={refreshSignal} />;
            case 'officer':
                return <ComplaintDashboard refreshSignal={refreshSignal} />;
            case 'worker':
                return <WorkerBoard refreshSignal={refreshSignal} />;
            case 'citizen_dash':
                return <CitizenDashboard refreshSignal={refreshSignal} />;
            case 'report':
                return <ComplaintForm onSubmitted={() => setRefreshSignal((p) => p + 1)} />;
            default:
                if (user.role === 'officer') return <WorkerBoard refreshSignal={refreshSignal} />;
                if (user.role === 'citizen') return <CitizenDashboard refreshSignal={refreshSignal} />;
                return <ControlDashboard refreshSignal={refreshSignal} />;
        }
    };

    const viewTitles = {
        dashboard: user.role === 'admin' ? 'Control Dashboard' : user.role === 'officer' ? 'Worker Board' : 'My Complaints',
        map: 'Live Complaints Map',
        performance: 'Department Performance',
        analytics: 'Analytics & Insights',
        officer: 'Officer Panel',
        worker: 'Worker Board',
        citizen_dash: 'My Complaints',
        report: 'Report an Issue',
    };

    return (
        <Box sx={{ display: 'flex', minHeight: '100vh' }}>
            <Sidebar
                user={user}
                activeView={activeView}
                onNavigate={setActiveView}
                mobileOpen={mobileOpen}
                onMobileClose={() => setMobileOpen(false)}
                onLogout={logout}
            />

            {/* Main content area */}
            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                {/* Top bar */}
                <AppBar
                    position="sticky"
                    sx={{
                        background: 'rgba(10, 22, 45, 0.5)',
                        backdropFilter: 'blur(18px)',
                        WebkitBackdropFilter: 'blur(18px)',
                        borderBottom: '1px solid rgba(255,255,255,0.06)',
                        boxShadow: 'none',
                    }}
                >
                    <Toolbar sx={{ minHeight: { xs: 56, md: 64 } }}>
                        {isMobile && (
                            <IconButton
                                onClick={() => setMobileOpen(true)}
                                sx={{ mr: 1.5, color: 'rgba(255,255,255,0.8)' }}
                            >
                                <MenuIcon />
                            </IconButton>
                        )}
                        <Typography
                            variant="h6"
                            sx={{
                                fontWeight: 700,
                                color: '#fff',
                                fontSize: { xs: '1rem', md: '1.15rem' },
                            }}
                        >
                            {viewTitles[activeView] || 'Dashboard'}
                        </Typography>
                        <Box sx={{ flexGrow: 1 }} />
                        <Chip
                            size="small"
                            icon={<FiberManualRecord sx={{ fontSize: '10px !important', color: liveConnected ? '#10b981 !important' : '#9ca3af !important' }} />}
                            label={liveConnected ? 'Live' : 'Connecting'}
                            sx={{
                                mr: 2,
                                display: { xs: 'none', sm: 'inline-flex' },
                                background: liveConnected ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255,255,255,0.06)',
                                color: liveConnected ? '#6ee7b7' : 'rgba(255,255,255,0.55)',
                                border: '1px solid rgba(255,255,255,0.08)',
                                fontWeight: 600,
                            }}
                        />
                        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', mr: 1 }}>
                            {user.username || user.email}
                        </Typography>
                        <Typography variant="caption" sx={{
                            color: '#6b8cff', fontWeight: 700, textTransform: 'uppercase',
                            background: 'rgba(107,140,255,0.12)', px: 1.5, py: 0.5, borderRadius: 2
                        }}>
                            {user.role}
                        </Typography>
                    </Toolbar>
                </AppBar>

                {/* Content */}
                <Box
                    sx={{
                        flex: 1,
                        p: { xs: 2, md: 3 },
                        overflow: 'auto',
                    }}
                >
                    <Suspense fallback={<LoadingFallback />}>
                        {renderView()}
                    </Suspense>
                </Box>
            </Box>
        </Box>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <AppContent />
        </AuthProvider>
    );
}
