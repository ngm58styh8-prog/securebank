const { setCors, handleOptions } = require("../server-lib/cors");
const { parseApiBody } = require("../server-lib/parse-api-body");
const { verifyEmailCode } = require("../server-lib/verification");

module.exports = async function handler(req, res) {
    if (handleOptions(req, res)) return;
    setCors(res);

    if (req.method !== "POST") {
        res.status(405).json({ ok: false, error: "Method not allowed" });
        return;
    }

    try {
        const body = parseApiBody(req);
        const email = body.email;
        const code = body.code;
        const result = await verifyEmailCode(email, code);

        res.status(result.status).json(result);
    } catch (err) {
        console.error("[verify-email]", err);
        res.status(500).json({ ok: false, error: err.message || "Failed to verify email." });
    }
};
