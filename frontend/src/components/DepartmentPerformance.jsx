import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Grid,
  Paper,
  CircularProgress,
  LinearProgress,
  Card,
  CardContent,
  Alert
} from '@mui/material';
import {
  Plumbing,
  WaterDrop,
  Waves,
  Science,
  Speed
} from '@mui/icons-material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';
import api from '../api';
import { darkGlassCard, formatIssueType } from '../utils/uiConstants';

const getIconForType = (type) => {
  switch (type) {
    case 'pipe_breakage': return <Plumbing fontSize="large" color="primary" />;
    case 'water_leakage': return <WaterDrop fontSize="large" color="info" />;
    case 'water_logging': return <Waves fontSize="large" color="secondary" />;
    case 'contamination': return <Science fontSize="large" color="error" />;
    case 'low_pressure': return <Speed fontSize="large" color="warning" />;
    default: return <WaterDrop fontSize="large" />;
  }
};

const DepartmentPerformance = ({ refreshSignal = 0 }) => {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/complaints/list?limit=500');
      if (response.data && response.data.success) {
        setComplaints(response.data.data || []);
        setError(null);
      } else {
        setError('Failed to fetch data');
      }
    } catch (err) {
      setError('Error connecting to server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints, refreshSignal]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress sx={{ color: '#fff' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={3}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  // Process data
  const issueTypes = ['pipe_breakage', 'water_leakage', 'water_logging', 'contamination', 'low_pressure'];
  
  const metricsByType = issueTypes.map(type => {
    const typeComplaints = complaints.filter(c => c.issue_type === type);
    const total = typeComplaints.length;
    const resolved = typeComplaints.filter(c => c.status === 'resolved' || c.status === 'closed').length;
    const inProgress = typeComplaints.filter(c => c.status === 'in_progress').length;
    const pending = typeComplaints.filter(c => c.status === 'pending').length;
    
    const resolutionRate = total > 0 ? (resolved / total) * 100 : 0;
    
    const totalPriority = typeComplaints.reduce((sum, c) => sum + (c.priority_score || 0), 0);
    const avgPriority = total > 0 ? totalPriority / total : 0;

    let totalResponseTime = 0;
    let responseCount = 0;
    
    typeComplaints.forEach(c => {
      if (c.status !== 'pending' && c.updated_at && c.created_at) {
        const created = new Date(c.created_at);
        const updated = new Date(c.updated_at);
        const diffHours = (updated - created) / (1000 * 60 * 60);
        if (diffHours > 0) {
          totalResponseTime += diffHours;
          responseCount++;
        }
      }
    });
    
    const avgResponseTimeHours = responseCount > 0 ? totalResponseTime / responseCount : null;

    return {
      type,
      name: formatIssueType(type),
      total,
      resolved,
      inProgress,
      pending,
      resolutionRate,
      avgPriority,
      avgResponseTimeHours
    };
  });

  const glassStyle = {
    ...darkGlassCard,
  };

  const cardStyle = {
    ...darkGlassCard,
    transition: 'transform 0.2s ease, border-color 0.2s ease',
    '&:hover': {
      transform: 'translateY(-4px)',
      borderColor: 'rgba(255,255,255,0.22)',
    }
  };

  return (
    <Box sx={{ color: '#fff' }}>
      <Typography variant="h5" gutterBottom sx={{ fontWeight: 700, mb: 3 }}>
        Department Performance Analytics
      </Typography>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        {metricsByType.map(metric => (
          <Grid item xs={12} sm={6} md={4} lg={2.4} key={metric.type}>
            <Card sx={cardStyle}>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <Box>
                    <Typography variant="subtitle2" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                      {metric.name}
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
                      {metric.total}
                    </Typography>
                  </Box>
                  <Box sx={{ p: 1, borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }}>
                    {getIconForType(metric.type)}
                  </Box>
                </Box>
                
                <Box mb={2} position="relative" display="flex" alignItems="center">
                  <Box position="relative" display="inline-flex" mr={2}>
                    <CircularProgress
                      variant="determinate"
                      value={100}
                      size={40}
                      sx={{ color: 'rgba(255,255,255,0.1)' }}
                    />
                    <CircularProgress
                      variant="determinate"
                      value={metric.resolutionRate}
                      size={40}
                      sx={{
                        color: metric.resolutionRate > 70 ? '#4caf50' : metric.resolutionRate > 40 ? '#ff9800' : '#f44336',
                        position: 'absolute',
                        left: 0,
                      }}
                    />
                    <Box
                      sx={{
                        top: 0,
                        left: 0,
                        bottom: 0,
                        right: 0,
                        position: 'absolute',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Typography variant="caption" component="div" sx={{ fontWeight: 'bold' }}>
                        {Math.round(metric.resolutionRate)}%
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                    Resolved: {metric.resolved}
                  </Typography>
                </Box>

                <Box mb={1}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                    Avg Priority: {metric.avgPriority.toFixed(1)} / 100
                  </Typography>
                  <LinearProgress 
                    variant="determinate" 
                    value={metric.avgPriority} 
                    sx={{ 
                      height: 6, 
                      borderRadius: 3,
                      mt: 0.5,
                      backgroundColor: 'rgba(255,255,255,0.1)',
                      '& .MuiLinearProgress-bar': {
                        backgroundColor: metric.avgPriority > 70 ? '#f44336' : metric.avgPriority > 40 ? '#ff9800' : '#4caf50'
                      }
                    }} 
                  />
                </Box>

                <Box mt={2}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                    Avg Response Time:{' '}
                    {metric.avgResponseTimeHours !== null 
                      ? `${metric.avgResponseTimeHours.toFixed(1)} hrs` 
                      : 'No data'}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        {/* Resolution Rate Comparison */}
        <Grid item xs={12} lg={6}>
          <Paper sx={{ ...glassStyle, p: 3, height: 400 }}>
            <Typography variant="h6" gutterBottom>Resolution Status by Issue Type</Typography>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={metricsByType} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="name" stroke="#fff" tick={{ fill: '#fff' }} />
                <YAxis stroke="#fff" tick={{ fill: '#fff' }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'rgba(10, 25, 47, 0.9)', borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Legend />
                <Bar dataKey="resolved" name="Resolved" fill="#4caf50" radius={[4, 4, 0, 0]} />
                <Bar dataKey="inProgress" name="In Progress" fill="#ff9800" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#f44336" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Status Distribution */}
        <Grid item xs={12} lg={6}>
          <Paper sx={{ ...glassStyle, p: 3, height: 400 }}>
            <Typography variant="h6" gutterBottom>Status Distribution (Stacked)</Typography>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={metricsByType} layout="vertical" margin={{ top: 20, right: 30, left: 50, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis type="number" stroke="#fff" tick={{ fill: '#fff' }} />
                <YAxis dataKey="name" type="category" stroke="#fff" tick={{ fill: '#fff' }} width={100} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'rgba(10, 25, 47, 0.9)', borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
                />
                <Legend />
                <Bar dataKey="pending" name="Pending" stackId="a" fill="#f44336" />
                <Bar dataKey="inProgress" name="In Progress" stackId="a" fill="#ff9800" />
                <Bar dataKey="resolved" name="Resolved" stackId="a" fill="#4caf50" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Average Priority Radar */}
        <Grid item xs={12} md={12}>
          <Paper sx={{ ...glassStyle, p: 3, height: 450 }}>
            <Typography variant="h6" gutterBottom align="center">Average Priority Score by Issue Type</Typography>
            <ResponsiveContainer width="100%" height="90%">
              <RadarChart cx="50%" cy="50%" outerRadius="70%" data={metricsByType}>
                <PolarGrid stroke="rgba(255,255,255,0.2)" />
                <PolarAngleAxis dataKey="name" stroke="#fff" tick={{ fill: '#fff', fontSize: 14 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="rgba(255,255,255,0.5)" tick={{ fill: '#fff' }} />
                <Radar name="Average Priority" dataKey="avgPriority" stroke="#3d6fd6" fill="#1e3a8a" fillOpacity={0.6} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'rgba(10, 25, 47, 0.9)', borderColor: 'rgba(255,255,255,0.2)' }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default DepartmentPerformance;
