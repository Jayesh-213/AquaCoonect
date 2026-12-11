// backend/src/services/uploadStorage.js
// Persists uploaded multer files either to Cloudinary (when configured via env)
// or to local disk served under /uploads/<filename>.
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const axios = require('axios');
const config = require('../config/config');

function isCloudinaryConfigured(cfg = config.cloudinary) {
    return Boolean(cfg && cfg.cloudName && cfg.apiKey && cfg.apiSecret);
}

/**
 * Compute Cloudinary signed-upload SHA-1 signature over sorted non-empty params.
 */
function buildCloudinarySignature(params, apiSecret) {
    const serialized = Object.keys(params)
        .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
        .sort()
        .map((key) => `${key}=${params[key]}`)
        .join('&');
    return crypto.createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex');
}

function toLocalUploadUrl(file) {
    const filename = file.filename || path.basename(file.path || '');
    return filename ? `/uploads/${filename}` : '';
}

async function uploadFileToCloudinary(file, cfg = config.cloudinary) {
    const buffer = await fs.readFile(file.path);
    const dataUri = `data:${file.mimetype || 'image/jpeg'};base64,${buffer.toString('base64')}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'aquaconnect';
    const signature = buildCloudinarySignature({ folder, timestamp }, cfg.apiSecret);

    const formBody = new URLSearchParams({
        file: dataUri,
        api_key: cfg.apiKey,
        timestamp: String(timestamp),
        folder,
        signature,
    });

    const endpoint = `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`;
    const { data } = await axios.post(endpoint, formBody.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 15000,
    });

    // Clean up local temp file once safely stored in Cloudinary.
    await fs.unlink(file.path).catch(() => {});
    return data.secure_url || data.url;
}

/**
 * Persist an array of multer file objects and return public image URLs.
 * Falls back to local /uploads/<filename> URLs if Cloudinary is unset or fails.
 */
async function persistUploadedFiles(files = [], cfg = config.cloudinary) {
    if (!Array.isArray(files) || files.length === 0) return [];

    const useCloud = isCloudinaryConfigured(cfg);
    const urls = await Promise.all(
        files.map(async (file) => {
            if (useCloud) {
                try {
                    return await uploadFileToCloudinary(file, cfg);
                } catch (err) {
                    console.error('Cloudinary upload failed, falling back to local disk:', err.message);
                }
            }
            return toLocalUploadUrl(file);
        })
    );

    return urls.filter(Boolean);
}

module.exports = {
    isCloudinaryConfigured,
    buildCloudinarySignature,
    toLocalUploadUrl,
    persistUploadedFiles,
};
