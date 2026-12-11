// frontend/src/utils/uiConstants.js
import React from 'react';
import { Typography, Box } from '@mui/material';

export function FieldLabel({ children, required = false }) {
    return (
        <Typography
            variant="caption"
            sx={{
                display: 'block',
                color: 'rgba(226, 232, 240, 0.85)',
                fontWeight: 600,
                mb: 0.75,
                fontSize: '0.8rem',
            }}
        >
            {children} {required && <Box component="span" sx={{ color: '#60a5fa' }}>*</Box>}
        </Typography>
    );
}

export const darkGlassCard = {
    background: 'rgba(255, 255, 255, 0.05)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.25)',
    color: '#fff',
};

export function formatIssueType(type) {
    return (type || 'unknown')
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
}

export function getPriorityMeta(score) {
    const val = Number(score) || 0;
    if (val >= 80) return { label: 'Critical', color: 'error', hex: '#ef4444' };
    if (val >= 60) return { label: 'High', color: 'warning', hex: '#f59e0b' };
    if (val >= 40) return { label: 'Medium', color: 'info', hex: '#3b82f6' };
    return { label: 'Low', color: 'success', hex: '#10b981' };
}

export function getStatusMeta(status) {
    switch (status) {
        case 'resolved':
            return { label: 'Resolved', color: 'success' };
        case 'closed':
            return { label: 'Closed', color: 'default' };
        case 'in_progress':
            return { label: 'In Progress', color: 'info' };
        default:
            return { label: 'Pending', color: 'warning' };
    }
}
