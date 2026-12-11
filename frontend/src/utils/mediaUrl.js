// frontend/src/utils/mediaUrl.js
// Resolves relative backend upload paths (/uploads/...) against REACT_APP_API_URL
// while leaving absolute cloud URLs (e.g. Cloudinary https://...) unchanged.
export function resolveMediaUrl(url) {
    if (!url) return '';
    if (/^https?:\/\//i.test(url) || url.startsWith('data:')) {
        return url;
    }
    const base = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');
    const normalized = url.startsWith('/') ? url : `/${url}`;
    return `${base}${normalized}`;
}
