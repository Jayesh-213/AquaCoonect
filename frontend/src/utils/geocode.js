// frontend/src/utils/geocode.js
// Minimal Nominatim geocoding & reverse-geocoding helpers for real-time map pinning.

export async function geocodeAddress(query, signal) {
    const trimmed = (query || '').trim();
    if (trimmed.length < 2) return [];

    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('Geocoding service unavailable');

    const data = await res.json();
    return (Array.isArray(data) ? data : []).map((item) => ({
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        label: item.display_name,
    }));
}

export async function reverseGeocode(lat, lon) {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return '';
    const data = await res.json();
    return data?.display_name || '';
}
