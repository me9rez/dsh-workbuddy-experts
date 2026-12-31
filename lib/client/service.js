/**
 * Browser-side client for the workbuddy-experts HTTP channel. The client talks
 * to the host through the web server's `/plugins/dsh-workbuddy-experts/*`
 * routes (the same relative-fetch channel dsh-agent-teams uses for its panel).
 */
function postJson(path, body) {
    return fetch(`${BASE}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    }).then((r) => parse(r));
}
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
/** Fetch the expert and team catalog (metadata only). */
export function fetchCatalog() {
    return fetch(`${BASE}/catalog`).then((r) => parse(r));
}
/** Fetch the currently selected expert/team for a session. */
export function fetchCurrent(sessionId) {
    return fetch(`${BASE}/current?id=${encodeURIComponent(sessionId)}`).then((r) => parse(r));
}
/** Select (or clear, with null) an expert/team for a session. */
export function selectSelection(sessionId, selection) {
    const body = selection === null
        ? { sessionId, kind: null, id: null }
        : { sessionId, kind: selection.kind, id: selection.id };
    return postJson('/select', body);
}
/** Fetch the local expert library catalog (all entries; filtering happens in the page). */
export function fetchMarketCatalog() {
    return fetch(`${BASE}/market/catalog`).then((r) => parse(r));
}
/** Fetch one local entry's detail (metadata + team members + skills, no persona bodies). */
export function fetchMarketDetail(id) {
    return fetch(`${BASE}/market/detail?id=${encodeURIComponent(id)}`).then((r) => parse(r));
}
/** Fetch one local skill's SKILL.md content and attachment list for preview. */
export function fetchMarketSkill(plugin, skill) {
    const query = `plugin=${encodeURIComponent(plugin)}&skill=${encodeURIComponent(skill)}`;
    return fetch(`${BASE}/market/skill?${query}`).then((r) => parse(r));
}
/** Fetch one text attachment inside a skill for preview. */
export function fetchMarketSkillFile(plugin, skill, path) {
    const query = `plugin=${encodeURIComponent(plugin)}&skill=${encodeURIComponent(skill)}&path=${encodeURIComponent(path)}`;
    return fetch(`${BASE}/market/skill-file?${query}`).then((r) => parse(r));
}
/** Fetch one team member's persona markdown (omit member for a single expert's primary persona). */
export function fetchMarketMember(plugin, member) {
    const query = `plugin=${encodeURIComponent(plugin)}${member ? `&member=${encodeURIComponent(member)}` : ''}`;
    return fetch(`${BASE}/market/member?${query}`).then((r) => parse(r));
}
