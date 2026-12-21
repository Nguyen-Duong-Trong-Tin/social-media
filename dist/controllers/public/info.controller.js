"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// GET /v1/public
// Liet ke cac API public de nguoi goi tu tra cuu (chi tiet: docs/public-api.md).
const index = (req, res) => {
    var _a;
    const forwardedProto = req.headers["x-forwarded-proto"];
    const protocol = ((_a = (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto)) === null || _a === void 0 ? void 0 : _a.split(",")[0].trim()) || req.protocol;
    const base = `${protocol}://${req.get("host")}/v1/public`;
    const appHeader = { "X-App-Name": "<app name, e.g. kho-tai-lieu-static>" };
    const authHeader = Object.assign(Object.assign({}, appHeader), { Authorization: "Bearer <token>" });
    const optionalAuthHeader = Object.assign(Object.assign({}, appHeader), { Authorization: "Bearer <token> (optional)" });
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
                // Tai lieu & video: can header X-App-Name, MongoDB va kho luu file
                {
                    method: "GET",
                    url: `${base}/uploads/config`,
                    headers: appHeader,
                    returns: "{ storageConfigured, limits, formats, subjects, docTypes, grades, quotaMb, ... }",
                },
                {
                    method: "GET",
                    url: `${base}/uploads/usage`,
                    headers: authHeader,
                    returns: "{ usedBytes, quotaBytes }",
                },
                {
                    method: "POST",
                    url: `${base}/uploads/sign`,
                    headers: authHeader,
                    body: {
                        purpose: '"document" | "video" | "attachment" | "thumbnail"',
                        fileName: "string",
                        size: "number (bytes)",
                    },
                    returns: "{ key, uploadUrl, method, headers, expiresIn, maxBytes }",
                    note: "Then PUT the file to uploadUrl with the returned headers",
                },
                {
                    method: "DELETE",
                    url: `${base}/uploads`,
                    headers: authHeader,
                    body: { key: "string" },
                    note: "Delete an uploaded file that is not used by a post",
                },
                {
                    method: "POST",
                    url: `${base}/posts`,
                    headers: authHeader,
                    body: {
                        kind: '"document" | "video"',
                        title: "string",
                        subject: "string",
                        file: "{ key, name }",
                        "...": "see docs/public-api.md",
                    },
                    returns: "post detail",
                },
                {
                    method: "GET",
                    url: `${base}/posts?kind=&subject=&grade=&docType=&ext=&hasAnswer=1&q=&sort=newest|views|downloads&page=&limit=&mine=1&exclude=`,
                    headers: optionalAuthHeader,
                    returns: "{ items, pagination }",
                    note: "With a token, each video has myProgress = { position, duration, done, watchedAt } or null",
                },
                {
                    method: "GET",
                    url: `${base}/posts/:id`,
                    headers: optionalAuthHeader,
                    returns: "post detail with fileUrl, attachments[].url, isOwner, canDownload, myProgress (videos)",
                },
                {
                    method: "PATCH",
                    url: `${base}/posts/:id`,
                    headers: authHeader,
                    note: "Owner only. Edit title, description, subject, grade, docType, hasAnswer, tags, visibility, allowDownload",
                },
                {
                    method: "DELETE",
                    url: `${base}/posts/:id`,
                    headers: authHeader,
                    note: "Owner only. Deletes the post and its files",
                },
                {
                    method: "POST",
                    url: `${base}/posts/:id/view`,
                    headers: appHeader,
                    returns: "{ views }",
                },
                {
                    method: "POST",
                    url: `${base}/posts/:id/download?attachment=<index, optional>`,
                    headers: optionalAuthHeader,
                    returns: "{ url, fileName, size }",
                },
                // Tien do xem video theo tai khoan: can X-App-Name, dang nhap va MongoDB
                {
                    method: "PUT",
                    url: `${base}/progress`,
                    headers: authHeader,
                    body: {
                        items: "[{ postId, position (s), duration (s), done, watchedAt (ms) }] (1-100)",
                    },
                    returns: '{ items: [{ postId, status: "saved" | "stale" | "skipped" }] }',
                    note: "Newer watchedAt wins; done never turns off. 30 requests per minute per account",
                },
                {
                    method: "GET",
                    url: `${base}/progress?status=watching|done|all&page=&limit=`,
                    headers: authHeader,
                    returns: "{ items: [{ postId, position, duration, ratio, done, watchedAt, post }], pagination, summary }",
                },
                {
                    method: "DELETE",
                    url: `${base}/progress/:postId`,
                    headers: authHeader,
                    note: "Remove one video from my watch history",
                },
                {
                    method: "DELETE",
                    url: `${base}/progress`,
                    headers: authHeader,
                    note: "Clear my whole watch history in this app",
                },
            ],
        },
    });
};
const infoController = {
    index,
};
exports.default = infoController;
