"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const publicChat_enum_1 = require("../../enums/publicChat.enum");
// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.3)
const OBJECT_ID = /^[a-f\d]{24}$/i;
const MAX_CONTENT_LENGTH = 2000;
const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 50;
const INBOX_DEFAULT_LIMIT = 20;
const MAX_PAGE = 10000;
const INBOX_FILTERS = ["all", "unread", "mine"];
const badRequest = (res, message) => res.status(400).json({ status: false, message });
const firstQuery = (value) => {
    const first = Array.isArray(value) ? value[0] : value;
    return typeof first === "string" ? first.trim() : "";
};
// id MongoDB hop le (ObjectId 24 ky tu hex)
const isObjectId = (value) => typeof value === "string" && OBJECT_ID.test(value);
// Chu thuan: doi \r\n thanh \n, gop qua 2 dong trong lien nhau, trim
const normalizeContent = (value) => value
    .replace(/\r\n?/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
// GET messages: before / after (id tin), limit 1-50. Gia tri sai thi bo qua.
const messages = (req, res, next) => {
    const query = req.query || {};
    const before = firstQuery(query.before);
    const after = firstQuery(query.after);
    const rawLimit = Number(firstQuery(query.limit));
    const chatQuery = {
        before: isObjectId(before) ? before.toLowerCase() : null,
        after: isObjectId(after) ? after.toLowerCase() : null,
        limit: Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, MAX_LIMIT) : DEFAULT_LIMIT,
    };
    res.locals.chatQuery = chatQuery;
    return next();
};
// POST messages: { content, replyToId? }
const send = (req, res, next) => {
    const body = (req.body || {});
    if (typeof body.content !== "string") {
        return badRequest(res, "content is required");
    }
    const content = normalizeContent(body.content);
    if (!content || content.length > MAX_CONTENT_LENGTH) {
        return badRequest(res, `content must be 1-${MAX_CONTENT_LENGTH} characters`);
    }
    let replyToId = null;
    if (body.replyToId !== undefined && body.replyToId !== null && body.replyToId !== "") {
        if (!isObjectId(body.replyToId)) {
            return badRequest(res, "replyToId is invalid");
        }
        replyToId = body.replyToId.toLowerCase();
    }
    const input = { content, replyToId };
    res.locals.chatInput = input;
    return next();
};
// So nguyen trong [min, max]; sai thi dung mac dinh, lon qua thi lay max
const queryInt = (value, fallback, min, max) => {
    const raw = firstQuery(value);
    const number = Number(raw);
    if (!raw || !Number.isInteger(number) || number < min) {
        return fallback;
    }
    return Math.min(number, max);
};
// Body chi gom 1 truong boolean bat buoc; ket qua dat vao res.locals.chatFlag
const booleanBody = (field) => (req, res, next) => {
    const value = (req.body || {})[field];
    if (typeof value !== "boolean") {
        return badRequest(res, `${field} must be true or false`);
    }
    res.locals.chatFlag = value;
    return next();
};
// PUT /messages/:id/reactions: { emoji, on }
const reaction = (req, res, next) => {
    const { emoji, on } = (req.body || {});
    if (typeof emoji !== "string" || !publicChat_enum_1.PUBLIC_CHAT_EMOJIS.includes(emoji)) {
        return badRequest(res, `emoji must be one of: ${publicChat_enum_1.PUBLIC_CHAT_EMOJIS.join(" ")}`);
    }
    if (typeof on !== "boolean") {
        return badRequest(res, "on must be true or false");
    }
    res.locals.chatReaction = { emoji, on };
    return next();
};
// PUT /posts/:postId/membership: { following?, muted? }, it nhat 1 truong
const membership = (req, res, next) => {
    const body = (req.body || {});
    const input = {};
    for (const field of ["following", "muted"]) {
        if (body[field] === undefined)
            continue;
        if (typeof body[field] !== "boolean") {
            return badRequest(res, `${field} must be true or false`);
        }
        input[field] = body[field];
    }
    if (!Object.keys(input).length) {
        return badRequest(res, "Nothing to update (following, muted)");
    }
    res.locals.chatMembership = input;
    return next();
};
// GET /inbox: filter all | unread | mine, page, limit (mac dinh 20, toi da 50). Gia tri sai thi bo qua.
const inbox = (req, res, next) => {
    const query = req.query || {};
    const filter = firstQuery(query.filter).toLowerCase();
    const inboxQuery = {
        filter: INBOX_FILTERS.includes(filter) ? filter : "all",
        page: queryInt(query.page, 1, 1, MAX_PAGE),
        limit: queryInt(query.limit, INBOX_DEFAULT_LIMIT, 1, MAX_LIMIT),
    };
    res.locals.chatInboxQuery = inboxQuery;
    return next();
};
const chatValidate = {
    MAX_CONTENT_LENGTH,
    isObjectId,
    messages,
    send,
    reaction,
    pin: booleanBody("pinned"),
    block: booleanBody("blocked"),
    membership,
    inbox,
};
exports.default = chatValidate;
