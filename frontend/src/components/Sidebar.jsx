// frontend/src/components/Sidebar.jsx
import React from 'react';
import {
    Box,
    Drawer,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Typography,
    Avatar,
    Divider,
    IconButton,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {
    Dashboard as DashboardIcon,
    Map as MapIcon,
    Assessment as AssessmentIcon,
    BarChart as BarChartIcon,
    ReportProblem as ReportIcon,
    TableChart as TableIcon,
    Menu as MenuIcon,
    ChevronLeft as ChevronLeftIcon,
    WaterDrop,
    Logout as LogoutIcon,
} from '@mui/icons-material';

const DRAWER_WIDTH = 260;

export default function Sidebar({ user, activeView, onNavigate, mobileOpen, onMobileClose, onLogout }) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    const role = user?.role || 'citizen';
    let navItems = [];
    if (role === 'admin') {
        navItems = [
            { key: 'dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
            { key: 'map', label: 'Complaints Map', icon: <MapIcon /> },
            { key: 'performance', label: 'Dept. Performance', icon: <BarChartIcon /> },
            { key: 'analytics', label: 'Analytics', icon: <AssessmentIcon /> },
            { key: 'officer', label: 'Officer Panel', icon: <TableIcon /> },
            { key: 'worker', label: 'Worker Board', icon: <TableIcon /> },
            { key: 'report', label: 'Report Issue', icon: <ReportIcon /> },
            { key: 'citizen_dash', label: 'My Complaints', icon: <DashboardIcon /> },
        ];
    } else if (role === 'officer') {
        navItems = [
            { key: 'worker', label: 'Worker Board', icon: <TableIcon /> },
            { key: 'map', label: 'Live Map', icon: <MapIcon /> },
        ];
    } else {
        navItems = [
            { key: 'report', label: 'Report Issue', icon: <ReportIcon /> },
            { key: 'citizen_dash', label: 'My Complaints', icon: <DashboardIcon /> },
            { key: 'map', label: 'Live Map', icon: <MapIcon /> },
        ];
    }

    const drawerContent = (
        <Box
            sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                py: 2,
            }}
        >
            {/* Brand */}
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    px: 2.5,
                    pb: 2,
                    gap: 1.5,
                }}
            >
                <Avatar
                    sx={{
                        width: 42,
                        height: 42,
                        background: 'linear-gradient(135deg, #3b5bb5, #1e3a8a)',
                        fontSize: '1.3rem',
                        boxShadow: '0 4px 14px rgba(30, 58, 138, 0.4)',
                    }}
                >
                    <WaterDrop fontSize="small" />
                </Avatar>
                <Box>
                    <Typography
                        variant="h6"
                        sx={{
                            fontWeight: 800,
                            fontSize: '1.1rem',
                            lineHeight: 1.1,
                            color: '#fff',
                        }}
                    >
                        AquaConnect
                    </Typography>
                    <Typography
                        variant="caption"
                        sx={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.7rem' }}
                    >
                        Smart Water Management
                    </Typography>
                </Box>
                {isMobile && (
                    <IconButton
                        onClick={onMobileClose}
                        sx={{ ml: 'auto', color: 'rgba(255,255,255,0.6)' }}
                    >
                        <ChevronLeftIcon />
                    </IconButton>
                )}
            </Box>

            <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)', mx: 2 }} />

            {/* Navigation */}
            <List sx={{ flex: 1, px: 1.5, pt: 1.5 }}>
                {navItems.map((item) => {
                    const isActive = activeView === item.key;
                    return (
                        <ListItemButton
                            key={item.key}
                            selected={isActive}
                            onClick={() => {
                                onNavigate(item.key);
                                if (isMobile) onMobileClose();
                            }}
                            sx={{
                                borderRadius: 3,
                                mb: 0.5,
                                py: 1.2,
                                px: 2,
                                transition: 'all 0.2s ease',
                                color: isActive ? '#fff' : 'rgba(255,255,255,0.6)',
                                background: isActive
                                    ? 'linear-gradient(135deg, rgba(59,91,181,0.35), rgba(30,58,138,0.25))'
                                    : 'transparent',
                                backdropFilter: isActive ? 'blur(10px)' : 'none',
                                border: isActive
                                    ? '1px solid rgba(255,255,255,0.15)'
                                    : '1px solid transparent',
                                boxShadow: isActive
                                    ? '0 4px 15px rgba(30, 58, 138, 0.2)'
                                    : 'none',
                                '&:hover': {
                                    background: isActive
                                        ? 'linear-gradient(135deg, rgba(59,91,181,0.4), rgba(30,58,138,0.3))'
                                        : 'rgba(255,255,255,0.06)',
                                    color: '#fff',
                                },
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    color: 'inherit',
                                    minWidth: 40,
                                    '& .MuiSvgIcon-root': { fontSize: '1.3rem' },
                                }}
                            >
                                {item.icon}
                            </ListItemIcon>
                            <ListItemText
                                primary={item.label}
                                primaryTypographyProps={{
                                    fontWeight: isActive ? 700 : 500,
                                    fontSize: '0.9rem',
                                }}
                            />
                            {isActive && (
                                <Box
                                    sx={{
                                        width: 6,
                                        height: 6,
                                        borderRadius: '50%',
                                        background: '#6b8cff',
                                        boxShadow: '0 0 10px #6b8cff',
                                    }}
                                />
                            )}
                        </ListItemButton>
                    );
                })}
            </List>

            {/* Footer */}
            <Box sx={{ px: 2.5, pt: 1 }}>
                <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)', mb: 1.5 }} />
                <ListItemButton onClick={onLogout} sx={{ borderRadius: 3, mb: 1.5, py: 1.2, px: 2, color: 'rgba(255,255,255,0.6)', transition: 'all 0.2s ease', '&:hover': { background: 'rgba(255,255,255,0.06)', color: '#fff' } }}>
                    <ListItemIcon sx={{ color: 'inherit', minWidth: 40, '& .MuiSvgIcon-root': { fontSize: '1.3rem' } }}>
                        <LogoutIcon />
                    </ListItemIcon>
                    <ListItemText primary="Logout" primaryTypographyProps={{ fontWeight: 500, fontSize: '0.9rem' }} />
                </ListItemButton>
                <Typography
                    variant="caption"
                    sx={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.65rem' }}
                >
                    AquaConnect v3.0
                </Typography>
            </Box>
        </Box>
    );

    const drawerStyles = {
        width: DRAWER_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
            width: DRAWER_WIDTH,
            boxSizing: 'border-box',
            background: 'rgba(8, 16, 35, 0.85)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            borderRight: '1px solid rgba(255,255,255,0.06)',
            boxShadow: '4px 0 30px rgba(0,0,0,0.3)',
        },
    };

    return (
        <>
            {/* Mobile drawer */}
            {isMobile && (
                <Drawer
                    variant="temporary"
                    open={mobileOpen}
                    onClose={onMobileClose}
                    ModalProps={{ keepMounted: true }}
                    sx={drawerStyles}
                >
                    {drawerContent}
                </Drawer>
            )}
            {/* Desktop drawer */}
            {!isMobile && (
                <Drawer variant="permanent" sx={drawerStyles}>
                    {drawerContent}
                </Drawer>
            )}
        </>
    );
}

export { DRAWER_WIDTH };
