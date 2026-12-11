// backend/src/services/mlService.js
const axios = require('axios');
const config = require('../config/config');
const { cacheGet, cacheSet } = require('./redisClient');

const CACHE_TTL_SECONDS = 300; // 5 minutes for nearby geospatial + weather scoring

function buildCacheKey({ latitude, longitude, issue_type }) {
    const lat = Number(latitude).toFixed(3);
    const lon = Number(longitude).toFixed(3);
    return `ml:priority:${issue_type}:${lat}:${lon}`;
}

/**
 * Ask the ML microservice to score a complaint's priority, caching repeated
 * geospatial lookups in Redis (with automatic in-memory fallback).
 * Treated as best-effort: falls back to a neutral score of 50 if unreachable.
 *
 * @param {{latitude:number, longitude:number, issue_type:string}} payload
 * @returns {Promise<{priority_score:number, risk_level:string, explanation:string[], fallback:boolean, environmental_data:any}>}
 */
async function callMLService(payload, { skipCache = false } = {}) {
    const cacheKey = buildCacheKey(payload);
    if (!skipCache) {
        const cached = await cacheGet(cacheKey);
        if (cached) {
            return { ...cached, cached: true };
        }
    }

    try {
        const { data } = await axios.post(
            `${config.mlServiceUrl}/predict/priority`,
            payload,
            { timeout: 10000 }
        );
        const result = {
            priority_score: data.priority_score,
            risk_level: data.risk_level || 'MEDIUM',
            explanation: Array.isArray(data.explanation) ? data.explanation : [],
            model_mode: data.model_mode || 'unknown',
            environmental_data: data.environmental_data || null,
            fallback: false,
        };
        await cacheSet(cacheKey, result, CACHE_TTL_SECONDS);
        return result;
    } catch (err) {
        console.error('ML service unavailable, using fallback score:', err.message);
        return {
            priority_score: 50,
            risk_level: 'MEDIUM',
            explanation: ['ML scoring service temporarily unavailable; queued for automatic re-scoring.'],
            model_mode: 'fallback',
            fallback: true,
            environmental_data: null,
        };
    }
}

module.exports = { callMLService, buildCacheKey };
