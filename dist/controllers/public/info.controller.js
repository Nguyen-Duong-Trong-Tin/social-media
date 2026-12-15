"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// GET /v1/public
// Liet ke cac API public de nguoi goi tu tra cuu (chi tiet: docs/public-api.md).
const index = (req, res) => {
    var _a;
    const forwardedProto = req.headers["x-forwarded-proto"];
    const protocol = ((_a = (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto)) === null || _a === void 0 ? void 0 : _a.split(",")[0].trim()) || req.protocol;
    const base = `${protocol}://${req.get("host")}/v1/public`;
    return res.status(200).json({
        status: true,
        message: "Public API is running",
        data: {
            endpoints: [
                {
                    method: "POST",
                    url: `${base}/ai/chat`,
                    body: {
                        message: "string (required)",
                        history: '[{ role: "user" | "model", content: string }] (optional)',
                        system: "string (optional) - system prompt",
                    },
                    returns: "{ reply, model }",
                },
                {
                    method: "GET",
                    url: `${base}/auth/google?redirect=<your page URL>`,
                    note: "Open in the browser. After login it returns to <redirect>#token=... or <redirect>#error=...",
                },
                {
                    method: "GET",
                    url: `${base}/auth/me`,
                    headers: { Authorization: "Bearer <token>" },
                    returns: "{ id, email, name, picture, provider }",
                },
            ],
        },
    });
};
const infoController = {
    index,
};
exports.default = infoController;
