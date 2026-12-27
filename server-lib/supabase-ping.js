const {
    getSupabaseUrl,
    getValidatedServiceRoleKey,
    validateServiceRoleKey,
    buildServiceRoleHeaders
} = require("./supabase-config");

function parseSupabaseHost(url) {
    if (!url) return null;
    try {
        const normalized = /^https?:\/\//i.test(url) ? url : "https://" + url;
        return new URL(normalized).hostname;
    } catch (e) {
        return null;
    }
}

function friendlyFetchError(message, host) {
    const raw = String(message || "Unknown error");
    if (/fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|getaddrinfo/i.test(raw)) {
        return (
            "Cannot reach Supabase" + (host ? " at " + host : "") +
            ". In Supabase Dashboard, confirm the project is not paused. In Vercel, set SUPABASE_URL to " +
            "https://YOUR-PROJECT.supabase.co (Settings → API → Project URL), then redeploy."
        );
    }
    if (/aborted|timed out/i.test(raw)) {
        return (
            "Supabase request timed out" + (host ? " (" + host + ")" : "") +
            ". The project may be paused or SUPABASE_URL may be wrong in Vercel."
        );
    }
    return raw;
}

/**
 * Live connectivity check — env vars alone are not enough.
 */
async function probeSupabaseConnectivity() {
    const url = getSupabaseUrl();
    const host = parseSupabaseHost(url);
    const resolved = getValidatedServiceRoleKey();

    if (!url) {
        return { ok: false, host: null, error: "SUPABASE_URL is not set in Vercel." };
    }
    if (!host) {
        return { ok: false, host: null, error: "SUPABASE_URL is not a valid URL: " + url };
    }
    if (!/\.supabase\.co$/i.test(host)) {
        return {
            ok: false,
            host: host,
            error:
                "SUPABASE_URL must be your Supabase project URL (*.supabase.co). " +
                "Current host is " + host + " — fix Vercel env and redeploy."
        };
    }
    if (!resolved.key) {
        return { ok: false, host: host, error: "SUPABASE_SERVICE_ROLE_KEY is not set in Vercel." };
    }

    let serviceRoleKey;
    try {
        serviceRoleKey = validateServiceRoleKey(resolved.key, resolved.source);
    } catch (e) {
        return { ok: false, host: host, error: e.message };
    }

    const headers = buildServiceRoleHeaders(serviceRoleKey);
    const probeUrl = url.replace(/\/$/, "") + "/rest/v1/email_verifications?select=id&limit=1";

    try {
        const controller = new AbortController();
        const timer = setTimeout(function() {
            controller.abort();
        }, 12000);

        const res = await fetch(probeUrl, {
            method: "GET",
            headers: headers,
            signal: controller.signal
        });
        clearTimeout(timer);

        if (res.ok) {
            return { ok: true, host: host, status: res.status };
        }

        const text = await res.text();
        const snippet = text.replace(/\s+/g, " ").slice(0, 240);
        if (res.status === 404 && /email_verifications/i.test(text)) {
            return {
                ok: false,
                host: host,
                error: "Table email_verifications is missing. Run supabase/migrations/001_email_verifications.sql."
            };
        }
        return {
            ok: false,
            host: host,
            error: "Supabase HTTP " + res.status + (snippet ? ": " + snippet : "")
        };
    } catch (e) {
        const message = e && e.message ? e.message : String(e);
        return {
            ok: false,
            host: host,
            error: friendlyFetchError(message, host),
            detail: message
        };
    }
}

module.exports = {
    probeSupabaseConnectivity,
    friendlyFetchError,
    parseSupabaseHost
};