// frontend/src/hooks/useComplaintStream.js
import { useEffect, useState } from 'react';

/**
 * Subscribes to the backend SSE stream (/api/complaints/stream) when a user
 * is logged in and invokes `onEvent` whenever complaints are created, updated,
 * or re-scored by the ML worker.
 */
export function useComplaintStream(user, onEvent) {
    const [liveConnected, setLiveConnected] = useState(false);

    useEffect(() => {
        if (!user) {
            setLiveConnected(false);
            return undefined;
        }

        const token = localStorage.getItem('token');
        if (!token || typeof EventSource === 'undefined') {
            return undefined;
        }

        const base = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');
        const url = `${base}/api/complaints/stream?token=${encodeURIComponent(token)}`;
        const source = new EventSource(url);

        const handleUpdate = (evt) => {
            if (typeof onEvent === 'function') {
                onEvent(evt);
            }
        };

        source.addEventListener('connected', () => setLiveConnected(true));
        source.addEventListener('complaint:created', handleUpdate);
        source.addEventListener('complaint:updated', handleUpdate);
        source.addEventListener('complaint:rescored', handleUpdate);

        source.onerror = () => {
            setLiveConnected(false);
        };

        return () => {
            setLiveConnected(false);
            source.close();
        };
    }, [user, onEvent]);

    return liveConnected;
}
