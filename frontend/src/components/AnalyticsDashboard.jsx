// frontend/src/components/AnalyticsDashboard.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, Paper, Typography, Grid, ToggleButton, ToggleButtonGroup, Skeleton,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Alert
} from '@mui/material';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, Cell, AreaChart, Area, ReferenceLine
} from 'recharts';
import api from '../api';
import { darkGlassCard } from '../utils/uiConstants';

const AnalyticsDashboard = ({ refreshSignal = 0 }) => {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [timePeriod, setTimePeriod] = useState('30');

  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/complaints/list?limit=500');
      if (res.data?.success) {
        setComplaints(res.data.data || []);
        setError('');
      }
    } catch (err) {
      setError('Failed to fetch complaint analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints, refreshSignal]);

  const handleTimeChange = (event, newValue) => {
    if (newValue !== null) setTimePeriod(newValue);
  };

  const filteredComplaints = useMemo(() => {
    if (timePeriod === 'all') return complaints;
    const days = parseInt(timePeriod, 10);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    return complaints.filter((c) => new Date(c.created_at) >= cutoffDate);
  }, [complaints, timePeriod]);

  const volumeData = useMemo(() => {
    const countsByDate = {};
    filteredComplaints.forEach((c) => {
      const date = new Date(c.created_at).toISOString().split('T')[0];
      if (!countsByDate[date]) countsByDate[date] = { date, total: 0, resolved: 0 };
      countsByDate[date].total += 1;
      if (c.status === 'resolved' || c.status === 'closed') countsByDate[date].resolved += 1;
    });
    return Object.values(countsByDate).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredComplaints]);

  const priorityData = useMemo(() => {
    const buckets = [
      { name: '1-20', count: 0 },
      { name: '21-40', count: 0 },
      { name: '41-60', count: 0 },
      { name: '61-80', count: 0 },
      { name: '81-100', count: 0 },
    ];
    filteredComplaints.forEach((c) => {
      const score = c.priority_score || 0;
      if (score <= 20) buckets[0].count++;
      else if (score <= 40) buckets[1].count++;
      else if (score <= 60) buckets[2].count++;
      else if (score <= 80) buckets[3].count++;
      else buckets[4].count++;
    });
    return buckets;
  }, [filteredComplaints]);

  const hotspotsData = useMemo(() => {
    const areas = {};
    filteredComplaints.forEach((c) => {
      const address = c.address || 'Unknown';
      const area = address.split(',')[0].trim().substring(0, 20);
      if (!areas[area]) areas[area] = { count: 0, prioritySum: 0, issueTypes: {} };
      areas[area].count++;
      areas[area].prioritySum += c.priority_score || 0;
      areas[area].issueTypes[c.issue_type] = (areas[area].issueTypes[c.issue_type] || 0) + 1;
    });

    return Object.entries(areas)
      .map(([name, data]) => {
        let mostCommonIssue = '';
        let maxCount = 0;
        Object.entries(data.issueTypes).forEach(([type, count]) => {
          if (count > maxCount) {
            maxCount = count;
            mostCommonIssue = type;
          }
        });
        return {
          name,
          count: data.count,
          avgPriority: (data.prioritySum / data.count).toFixed(1),
          mostCommonIssue: mostCommonIssue.replace('_', ' '),
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [filteredComplaints]);

  const resolutionData = useMemo(() => {
    const monthlyStats = {};
    filteredComplaints.forEach((c) => {
      const d = new Date(c.created_at);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyStats[monthKey]) monthlyStats[monthKey] = { month: monthKey, total: 0, resolved: 0 };
      monthlyStats[monthKey].total++;
      if (c.status === 'resolved' || c.status === 'closed') monthlyStats[monthKey].resolved++;
    });
    return Object.values(monthlyStats)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((stat) => ({
        month: stat.month,
        rate: stat.total > 0 ? Number(((stat.resolved / stat.total) * 100).toFixed(1)) : 0,
      }));
  }, [filteredComplaints]);

  const summaryStats = useMemo(() => {
    if (filteredComplaints.length === 0) return { avgPriority: 0, topIssue: '-', busyDay: '-', resRate: 0 };
    let prioritySum = 0;
    let resolvedCount = 0;
    const issueTypes = {};
    const days = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    filteredComplaints.forEach((c) => {
      prioritySum += c.priority_score || 0;
      if (c.status === 'resolved' || c.status === 'closed') resolvedCount++;
      const type = c.issue_type || 'Unknown';
      issueTypes[type] = (issueTypes[type] || 0) + 1;
      days[new Date(c.created_at).getDay()]++;
    });

    let topIssue = '-';
    let maxIssueCount = 0;
    Object.entries(issueTypes).forEach(([type, count]) => {
      if (count > maxIssueCount) {
        maxIssueCount = count;
        topIssue = type;
      }
    });

    let busyDayIdx = 0;
    let maxDayCount = 0;
    Object.entries(days).forEach(([idx, count]) => {
      if (count > maxDayCount) {
        maxDayCount = count;
        busyDayIdx = idx;
      }
    });

    return {
      avgPriority: (prioritySum / filteredComplaints.length).toFixed(1),
      topIssue: topIssue.replace('_', ' '),
      busyDay: dayNames[busyDayIdx],
      resRate: ((resolvedCount / filteredComplaints.length) * 100).toFixed(1),
    };
  }, [filteredComplaints]);

  const priorityColors = ['#10b981', '#3b82f6', '#f59e0b', '#f97316', '#ef4444'];
  const chartTooltipStyle = {
    backgroundColor: 'rgba(13, 27, 51, 0.95)',
    borderRadius: 8,
    border: '1px solid rgba(255,255,255,0.15)',
    color: '#fff',
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 3, gap: 2 }}>
        <Typography variant="h5" sx={{ color: '#fff', fontWeight: 700 }}>
          Analytics & Insights
        </Typography>
        <Paper sx={{ ...darkGlassCard, p: 0.5 }}>
          <ToggleButtonGroup
            value={timePeriod}
            exclusive
            onChange={handleTimeChange}
            size="small"
            sx={{
              '& .MuiToggleButton-root': {
                color: 'rgba(255,255,255,0.65)',
                border: 'none',
                fontWeight: 600,
                px: 2,
                '&.Mui-selected': { background: 'rgba(96, 165, 250, 0.25)', color: '#fff' },
              },
            }}
          >
            <ToggleButton value="7">7 Days</ToggleButton>
            <ToggleButton value="30">30 Days</ToggleButton>
            <ToggleButton value="90">90 Days</ToggleButton>
            <ToggleButton value="all">All Time</ToggleButton>
          </ToggleButtonGroup>
        </Paper>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      {loading ? (
        <Grid container spacing={3}>
          {[1, 2, 3, 4].map((i) => (
            <Grid item xs={12} md={6} key={i}>
              <Skeleton variant="rectangular" height={300} sx={{ borderRadius: 4, background: 'rgba(255,255,255,0.1)' }} />
            </Grid>
          ))}
        </Grid>
      ) : filteredComplaints.length === 0 ? (
        <Paper sx={{ ...darkGlassCard, p: 4, textAlign: 'center' }}>
          <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.7)' }}>
            No data available for the selected time period.
          </Typography>
        </Paper>
      ) : (
        <>
          <Grid container spacing={3} sx={{ mb: 3 }}>
            {[
              { title: 'Avg Priority', value: summaryStats.avgPriority },
              { title: 'Top Issue', value: summaryStats.topIssue, isText: true },
              { title: 'Busiest Day', value: summaryStats.busyDay, isText: true },
              { title: 'Resolution Rate', value: `${summaryStats.resRate}%` },
            ].map((stat, i) => (
              <Grid item xs={12} sm={6} md={3} key={i}>
                <Paper sx={{ ...darkGlassCard, p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '104px' }}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: 700, textTransform: 'uppercase' }}>
                    {stat.title}
                  </Typography>
                  <Typography
                    variant={stat.isText ? 'h6' : 'h4'}
                    sx={{ color: '#93c5fd', fontWeight: 800, mt: 0.75, textTransform: stat.isText ? 'capitalize' : 'none', textAlign: 'center' }}
                  >
                    {stat.value}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={3}>
            <Grid item xs={12} md={8}>
              <Paper sx={{ ...darkGlassCard, p: 3, height: 350 }}>
                <Typography variant="h6" sx={{ color: '#fff', mb: 2, fontWeight: 700 }}>
                  Complaint Volume Trend
                </Typography>
                <ResponsiveContainer width="100%" height="85%">
                  <LineChart data={volumeData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="date" stroke="rgba(255,255,255,0.6)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }} />
                    <YAxis stroke="rgba(255,255,255,0.6)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Legend wrapperStyle={{ color: '#fff' }} />
                    <Line type="monotone" dataKey="total" name="Total Complaints" stroke="#60a5fa" strokeWidth={3} dot={{ r: 4, fill: '#60a5fa' }} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
                  </LineChart>
                </ResponsiveContainer>
              </Paper>
            </Grid>

            <Grid item xs={12} md={4}>
              <Paper sx={{ ...darkGlassCard, p: 3, height: 350 }}>
                <Typography variant="h6" sx={{ color: '#fff', mb: 2, fontWeight: 700 }}>
                  Priority Distribution
                </Typography>
                <ResponsiveContainer width="100%" height="85%">
                  <BarChart data={priorityData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="name" stroke="rgba(255,255,255,0.6)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }} />
                    <YAxis stroke="rgba(255,255,255,0.6)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.06)' }} contentStyle={chartTooltipStyle} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {priorityData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={priorityColors[index]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Paper>
            </Grid>

            <Grid item xs={12} md={6}>
              <Paper sx={{ ...darkGlassCard, p: 3, height: 350, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <Typography variant="h6" sx={{ color: '#fff', mb: 2, fontWeight: 700 }}>
                  Geographic Hotspots
                </Typography>
                <TableContainer sx={{ flexGrow: 1 }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ background: 'rgba(13,27,51,0.9)', fontWeight: 700, color: '#93c5fd', borderColor: 'rgba(255,255,255,0.1)' }}>Area</TableCell>
                        <TableCell align="center" sx={{ background: 'rgba(13,27,51,0.9)', fontWeight: 700, color: '#93c5fd', borderColor: 'rgba(255,255,255,0.1)' }}>Issues</TableCell>
                        <TableCell align="center" sx={{ background: 'rgba(13,27,51,0.9)', fontWeight: 700, color: '#93c5fd', borderColor: 'rgba(255,255,255,0.1)' }}>Avg Priority</TableCell>
                        <TableCell sx={{ background: 'rgba(13,27,51,0.9)', fontWeight: 700, color: '#93c5fd', borderColor: 'rgba(255,255,255,0.1)' }}>Top Issue</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {hotspotsData.map((row, index) => (
                        <TableRow key={index}>
                          <TableCell sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.08)' }}>{row.name}</TableCell>
                          <TableCell align="center" sx={{ color: 'rgba(255,255,255,0.8)', borderColor: 'rgba(255,255,255,0.08)' }}>{row.count}</TableCell>
                          <TableCell align="center" sx={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                            <Chip
                              size="small"
                              label={row.avgPriority}
                              color={Number(row.avgPriority) > 70 ? 'error' : Number(row.avgPriority) > 40 ? 'warning' : 'success'}
                              sx={{ fontWeight: 700 }}
                            />
                          </TableCell>
                          <TableCell sx={{ color: 'rgba(255,255,255,0.8)', textTransform: 'capitalize', borderColor: 'rgba(255,255,255,0.08)' }}>
                            {row.mostCommonIssue}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Grid>

            <Grid item xs={12} md={6}>
              <Paper sx={{ ...darkGlassCard, p: 3, height: 350 }}>
                <Typography variant="h6" sx={{ color: '#fff', mb: 2, fontWeight: 700 }}>
                  Resolution Rate Over Time
                </Typography>
                <ResponsiveContainer width="100%" height="85%">
                  <AreaChart data={resolutionData}>
                    <defs>
                      <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.7} />
                        <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="month" stroke="rgba(255,255,255,0.6)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }} />
                    <YAxis stroke="rgba(255,255,255,0.6)" tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }} domain={[0, 100]} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <ReferenceLine y={80} label={{ position: 'top', value: 'Target 80%', fill: '#93c5fd', fontSize: 12 }} stroke="#93c5fd" strokeDasharray="3 3" />
                    <Area type="monotone" dataKey="rate" stroke="#60a5fa" fillOpacity={1} fill="url(#colorRate)" name="Resolution Rate (%)" />
                  </AreaChart>
                </ResponsiveContainer>
              </Paper>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
};

export default AnalyticsDashboard;
