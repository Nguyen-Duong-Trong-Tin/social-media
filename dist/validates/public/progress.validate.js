"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Tien do xem (docs/PLAN-luu-tien-do-xem.md muc 3.2)
const MAX_ITEMS = 100;
const MAX_DURATION_SEC = 24 * 60 * 60;
// position duoc lon hon duration toi da 5 giay (lam tron, video ket thuc som hon thoi luong khai)
const POSITION_SLACK_SEC = 5;
const OBJECT_ID = /^[a-f\d]{24}$/i;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const MAX_PAGE = 10000;
const STATUSES = ["watching", "done", "all"];
const badRequest = (res, message) => res.status(400).json({ status: false, message });
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const round1 = (value) => Math.round(value * 10) / 10;
// Doc 1 muc; sai (so am, position qua duration > 5 giay...) thi tra null, khong lam hong ca request
const parseItem = (raw, now) => {
    const postId = raw.postId;
    const { position, duration, done, watchedAt } = raw;
    if (!OBJECT_ID.test(postId))
        return null;
    if (!isNumber(duration) || duration < 1 || duration > MAX_DURATION_SEC)
        return null;
    if (!isNumber(position) || position < 0 || position > duration + POSITION_SLACK_SEC)
        return null;
    if (done !== undefined && typeof done !== "boolean")
        return null;
    if (!isNumber(watchedAt) || watchedAt <= 0)
        return null;
    return {
        postId: postId.toLowerCase(),
        position: round1(Math.min(position, duration)),
        duration: round1(duration),
        done: done === true,
        // Dong ho may nguoi xem chay nhanh: khong de ban ghi "o tuong lai" thang mai
        watchedAt: Math.min(Math.round(watchedAt), now),
    };
};
// PUT /v1/public/progress. Body { items: [{ postId, position, duration, done, watchedAt }] }.
// Sai ca request -> 400; sai tung muc -> muc do "skipped". Ket qua dat vao res.locals.progressEntries.
const save = (req, res, next) => {
    const items = (req.body || {}).items;
    if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) {
        return badRequest(res, `items must be an array of 1-${MAX_ITEMS} entries`);
    }
    for (let index = 0; index < items.length; index++) {
        const raw = items[index];
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            return badRequest(res, `items[${index}] must be an object`);
        }
        if (typeof raw.postId !== "string" || !raw.postId.trim() || raw.postId.length > 64) {
            return badRequest(res, `items[${index}].postId must be a string`);
        }
    }
    // Bo trung postId: giu muc watchedAt moi nhat (bang nhau thi muc sau); muc hop le thang muc sai
    const now = Date.now();
    const entries = new Map();
    items.forEach((raw) => {
        const item = parseItem(raw, now);
        const postId = item ? item.postId : raw.postId.trim();
        const current = entries.get(postId);
        if (!current || (item && (!current.item || item.watchedAt >= current.item.watchedAt))) {
            entries.set(postId, { postId, item });
        }
    });
    res.locals.progressEntries = [...entries.values()];
    return next();
};
const firstQuery = (value) => {
    const first = Array.isArray(value) ? value[0] : value;
    return typeof first === "string" ? first.trim() : "";
};
// So nguyen trong khoang [min, max]; sai thi dung mac dinh, lon qua thi lay max
const queryInt = (value, fallback, min, max) => {
    const raw = firstQuery(value);
    const number = Number(raw);
    if (!raw || !Number.isInteger(number) || number < min) {
        return fallback;
    }
    return Math.min(number, max);
};
// GET /v1/public/progress?status=&page=&limit=. Gia tri sai thi dung mac dinh, khong bao loi.
const list = (req, res, next) => {
    const query = req.query || {};
    const status = firstQuery(query.status).toLowerCase();
    const progressQuery = {
        status: STATUSES.includes(status) ? status : "all",
        page: queryInt(query.page, 1, 1, MAX_PAGE),
        limit: queryInt(query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT),
    };
    res.locals.progressQuery = progressQuery;
    return next();
};
// id bai dang hop le (ObjectId 24 ky tu hex)
const isPostId = (id) => typeof id === "string" && OBJECT_ID.test(id);
const progressValidate = {
    save,
    list,
    isPostId,
};
exports.default = progressValidate;
