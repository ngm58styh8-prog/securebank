/**
 * Normalize Vercel / local API request bodies into a plain object.
 */
function parseApiBody(req) {
    const raw = req && req.body;
    if (raw == null || raw === "") {
        return {};
    }
    if (typeof raw === "string") {
        try {
            return JSON.parse(raw);
        } catch (e) {
            return {};
        }
    }
    if (typeof raw === "object" && !Buffer.isBuffer(raw)) {
        return raw;
    }
    return {};
}

module.exports = { parseApiBody };