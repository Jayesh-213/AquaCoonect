// backend/src/services/eventBus.js
// Lightweight Server-Sent Events (SSE) broadcaster so dashboards stay synced
// in real time when complaints are submitted, assigned, updated, or rescored.

const clients = new Set();

function addClient(res, user) {
    const client = { res, user };
    clients.add(client);
    return () => clients.delete(client);
}

function broadcast(event, payload = {}) {
    const data = JSON.stringify({ event, ...payload, timestamp: new Date().toISOString() });
    const message = `event: ${event}\ndata: ${data}\n\n`;

    for (const client of clients) {
        // Citizens only receive updates relevant to their own complaints.
        if (
            client.user?.role === 'citizen' &&
            payload.user_id &&
            Number(payload.user_id) !== Number(client.user.id)
        ) {
            continue;
        }
        try {
            client.res.write(message);
        } catch {
            clients.delete(client);
        }
    }
}

function getClientCount() {
    return clients.size;
}

module.exports = { addClient, broadcast, getClientCount };
