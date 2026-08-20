/**
 * Browser-side client for the workbuddy-experts HTTP channel. The client talks
 * to the host through the web server's `/plugins/dsh-workbuddy-experts/*`
 * routes (the same relative-fetch channel dsh-agent-teams uses for its panel).
 */
const BASE = '/plugins/dsh-workbuddy-experts';
async function parse(res) {
    if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
            const body = (await res.json());
            if (body?.error)
                message = body.error;
        }
        catch { /* keep generic */ }
        throw new Error(message);
    }
    return (await res.json());
}
/** Fetch the expert catalog (metadata only). */
export function fetchCatalog() {
    return fetch(`${BASE}/catalog`).then((r) => parse(r));
}
/** Fetch the currently selected expert for a session. */
export function fetchCurrent(sessionId) {
    return fetch(`${BASE}/current?id=${encodeURIComponent(sessionId)}`).then((r) => parse(r));
}
/** Select (or clear, with null) an expert for a session. */
export function selectExpert(sessionId, expertId) {
    return fetch(`${BASE}/select`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId, expertId }),
    }).then((r) => parse(r));
}
