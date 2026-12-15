"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Gioi han so request theo IP, luu trong bo nho.
// Tren Vercel moi instance co bo dem rieng nen day chi la gioi han "best effort",
// du de chan spam don gian vao API public (vd: dot quota Gemini).
const rateLimit = ({ windowMs, max }) => {
    const hits = new Map();
    return (req, res, next) => {
        var _a;
        const now = Date.now();
        if (hits.size > 5000) {
            hits.forEach((entry, key) => {
                if (entry.resetAt <= now)
                    hits.delete(key);
            });
        }
        const forwardedFor = req.headers["x-forwarded-for"];
        const ip = ((_a = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)) === null || _a === void 0 ? void 0 : _a.split(",")[0].trim()) ||
            req.ip ||
            "unknown";
        let entry = hits.get(ip);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(ip, entry);
        }
        entry.count++;
        res.setHeader("X-RateLimit-Limit", String(max));
        res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - entry.count)));
        if (entry.count > max) {
            res.setHeader("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
            return res.status(429).json({
                status: false,
                message: "Too many requests, please try again later",
            });
        }
        return next();
    };
};
exports.default = rateLimit;
