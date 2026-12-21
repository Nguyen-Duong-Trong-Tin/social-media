"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const publicUpload_config_1 = __importDefault(require("../../configs/publicUpload.config"));
const publicPost_enum_1 = require("../../enums/publicPost.enum");
const publicPost_model_1 = __importDefault(require("../../models/publicPost.model"));
const publicWatchProgress_model_1 = __importDefault(require("../../models/publicWatchProgress.model"));
const progress_validate_1 = __importDefault(require("../../validates/public/progress.validate"));
const storage_service_1 = __importDefault(require("./storage.service"));
// Tien do xem video theo tai khoan (docs/PLAN-luu-tien-do-xem.md muc 3.1, 3.2)
// Xem qua 95% = da xem het; "dang xem" = 5% < ratio < 95% (giong "Tiep tuc xem" cua FE-6)
const WATCHED_RATIO = 0.95;
const WATCHING_MIN_RATIO = 0.05;
// Bai duoc luu / hien tien do: video cung app, chua xoa, public hoac bai rieng tu cua chinh nguoi xem
const visibleVideoFilter = (app, userId) => ({
    app,
    deleted: false,
    kind: publicPost_enum_1.EPublicPostKind.video,
    $or: [{ visibility: publicPost_enum_1.EPublicPostVisibility.public }, { "owner.id": userId }],
});
// Luat ghi (muc 3.1) trong 1 lenh cap nhat co dieu kien (pipeline), nen 2 request gui cung luc
// khong ghi de nhau sai thu tu: watchedAt gui len moi hon thi ghi de vi tri, cu hon thi giu nguyen;
// done = done cu HOAC done gui len HOAC ratio >= 95%. Moi bieu thuc trong $set doc ban ghi truoc khi doi.
const upsertOperation = (app, userId, item, now) => {
    const watchedAt = new Date(item.watchedAt);
    const ratio = Math.min(1, item.position / item.duration);
    const done = item.done || ratio >= WATCHED_RATIO;
    const isNewer = { $lt: [{ $ifNull: ["$watchedAt", new Date(0)] }, watchedAt] };
    return {
        updateOne: {
            filter: { app, userId, postId: new mongoose_1.default.Types.ObjectId(item.postId) },
            update: [
                {
                    $set: {
                        position: { $cond: [isNewer, item.position, "$position"] },
                        duration: { $cond: [isNewer, item.duration, "$duration"] },
                        ratio: { $cond: [isNewer, ratio, "$ratio"] },
                        done: { $or: [{ $eq: ["$done", true] }, done] },
                        watchedAt: { $cond: [isNewer, watchedAt, "$watchedAt"] },
                        createdAt: { $ifNull: ["$createdAt", now] },
                        updatedAt: now,
                    },
                },
            ],
            upsert: true,
        },
    };
};
// Ghi qua driver MongoDB (khong qua Mongoose) de cap nhat dang pipeline khong bi doi kieu.
// 2 request cung tao moi 1 ban ghi thi 1 ben trung khoa unique: chay lai cac lenh do 1 lan (ban ghi da co).
const bulkUpsert = (app, userId, items) => __awaiter(void 0, void 0, void 0, function* () {
    const now = new Date();
    const operations = items.map((item) => upsertOperation(app, userId, item, now));
    try {
        yield publicWatchProgress_model_1.default.collection.bulkWrite(operations, { ordered: false });
    }
    catch (error) {
        const raw = error.writeErrors;
        const writeErrors = Array.isArray(raw) ? raw : raw ? [raw] : [];
        const duplicateOnly = writeErrors.length > 0 &&
            writeErrors.every((writeError) => writeError.code === 11000 && writeError.index !== undefined);
        if (!duplicateOnly) {
            throw error;
        }
        const retry = writeErrors.map((writeError) => operations[writeError.index]);
        yield publicWatchProgress_model_1.default.collection.bulkWrite(retry, { ordered: false });
    }
});
// PUT /progress: luu nhieu muc 1 lan. Muc sai, bai khong co / khong xem duoc / khong phai video -> skipped;
// ban cu hon ban dang luu -> stale (van bat done neu xem qua 95%); con lai -> saved.
const save = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user, entries, }) {
    const statuses = new Map();
    entries.forEach((entry) => statuses.set(entry.postId, "skipped"));
    const items = entries
        .map((entry) => entry.item)
        .filter((item) => Boolean(item));
    if (items.length) {
        const postIds = items.map((item) => new mongoose_1.default.Types.ObjectId(item.postId));
        // 1 truy van cho ca request (khong truy van tung muc)
        const [posts, existing] = yield Promise.all([
            publicPost_model_1.default.find(Object.assign({ _id: { $in: postIds } }, visibleVideoFilter(app, user.id)))
                .select("_id")
                .lean(),
            publicWatchProgress_model_1.default.find({ app, userId: user.id, postId: { $in: postIds } })
                .select("postId watchedAt")
                .lean(),
        ]);
        const allowed = new Set(posts.map((post) => String(post._id)));
        const storedAt = new Map(existing.map((doc) => [String(doc.postId), new Date(doc.watchedAt).getTime()]));
        const writable = items.filter((item) => allowed.has(item.postId));
        // Trang thai tra ve doc truoc khi ghi; lenh ghi van dung du 2 request chen nhau
        writable.forEach((item) => {
            const at = storedAt.get(item.postId);
            statuses.set(item.postId, at === undefined || item.watchedAt > at ? "saved" : "stale");
        });
        if (writable.length) {
            yield bulkUpsert(app, user.id, writable);
        }
    }
    return {
        items: entries.map((entry) => ({
            postId: entry.postId,
            status: statuses.get(entry.postId),
        })),
    };
});
// Ky URL anh bia giong toListItem cua post.service (cung thoi han xem).
// Khong import post.service: post.service goi lai progress.service (myProgress, xoa bai) -> vong lap.
const thumbnailUrl = (key) => storage_service_1.default.isConfigured()
    ? storage_service_1.default.createViewUrl({ key, expiresIn: publicUpload_config_1.default.URL_EXPIRES_IN.view })
    : null;
const statusFilter = (status) => {
    if (status === "watching")
        return { ratio: { $gt: WATCHING_MIN_RATIO, $lt: WATCHED_RATIO } };
    if (status === "done")
        return { done: true };
    return {};
};
// Phan tu GET /progress (muc 3.2). Khong tra owner.id, email, key tep.
const toListItem = (doc) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d;
    return ({
        postId: String(doc.postId),
        position: doc.position,
        duration: doc.duration,
        ratio: doc.ratio,
        done: doc.done,
        watchedAt: new Date(doc.watchedAt).getTime(),
        post: {
            id: String(doc.post._id),
            title: doc.post.title,
            subject: doc.post.subject,
            subjectLabel: publicUpload_config_1.default.getSubjectLabel(doc.post.subject),
            grade: (_a = doc.post.grade) !== null && _a !== void 0 ? _a : null,
            durationSec: (_b = doc.post.durationSec) !== null && _b !== void 0 ? _b : null,
            thumbnailUrl: doc.post.thumbnail ? yield thumbnailUrl(doc.post.thumbnail.key) : null,
            owner: {
                name: ((_c = doc.post.owner) === null || _c === void 0 ? void 0 : _c.name) || "",
                picture: ((_d = doc.post.owner) === null || _d === void 0 ? void 0 : _d.picture) || "",
            },
        },
    });
});
// GET /progress: lich su xem cua chinh nguoi dang nhap, moi nhat truoc.
// $lookup sang publicPosts de bo muc co bai da xoa / khong con xem duoc; total, summary chi dem muc con lai.
const list = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user, query, }) {
    var _b;
    const { page, limit } = query;
    const filter = statusFilter(query.status);
    const [result] = (yield publicWatchProgress_model_1.default.aggregate([
        { $match: { app, userId: user.id } },
        {
            $lookup: {
                from: publicPost_model_1.default.collection.name,
                let: { postId: "$postId" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$_id", "$$postId"] } } },
                    { $match: visibleVideoFilter(app, user.id) },
                    {
                        $project: {
                            title: 1,
                            subject: 1,
                            grade: 1,
                            durationSec: 1,
                            thumbnail: 1,
                            "owner.name": 1,
                            "owner.picture": 1,
                        },
                    },
                ],
                as: "post",
            },
        },
        { $unwind: "$post" },
        {
            $facet: {
                summary: [
                    {
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            watching: {
                                $sum: {
                                    $cond: [
                                        {
                                            $and: [
                                                { $gt: ["$ratio", WATCHING_MIN_RATIO] },
                                                { $lt: ["$ratio", WATCHED_RATIO] },
                                            ],
                                        },
                                        1,
                                        0,
                                    ],
                                },
                            },
                            done: { $sum: { $cond: ["$done", 1, 0] } },
                        },
                    },
                ],
                count: [{ $match: filter }, { $count: "total" }],
                items: [
                    { $match: filter },
                    { $sort: { watchedAt: -1, _id: -1 } },
                    { $skip: (page - 1) * limit },
                    { $limit: limit },
                ],
            },
        },
    ]));
    const summary = (result === null || result === void 0 ? void 0 : result.summary[0]) || { total: 0, watching: 0, done: 0 };
    const total = ((_b = result === null || result === void 0 ? void 0 : result.count[0]) === null || _b === void 0 ? void 0 : _b.total) || 0;
    const items = yield Promise.all(((result === null || result === void 0 ? void 0 : result.items) || []).map(toListItem));
    return {
        items,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
        summary: {
            total: summary.total,
            watching: summary.watching,
            done: summary.done,
        },
    };
});
// Tien do cua 1 nguoi voi nhieu bai trong 1 truy van ($in postId).
// Khong dang nhap hoac khong co bai nao -> Map rong, khong truy van.
const findMine = (app, userId, postIds) => __awaiter(void 0, void 0, void 0, function* () {
    const found = new Map();
    if (!userId || !postIds.length) {
        return found;
    }
    const docs = yield publicWatchProgress_model_1.default.find({ app, userId, postId: { $in: postIds } })
        .select("postId position duration done watchedAt")
        .lean();
    docs.forEach((doc) => {
        found.set(String(doc.postId), {
            position: doc.position,
            duration: doc.duration,
            done: Boolean(doc.done),
            watchedAt: new Date(doc.watchedAt).getTime(),
        });
    });
    return found;
});
// Xoa bai dang (post.service.remove): xoa tien do cua moi nguoi voi bai do trong app
const removeForPost = (app, postId) => __awaiter(void 0, void 0, void 0, function* () {
    const result = yield publicWatchProgress_model_1.default.deleteMany({ app, postId });
    return { deleted: result.deletedCount };
});
// DELETE /progress/:postId: xoa 1 muc khoi lich su cua chinh minh; khong co van tra ket qua (deleted 0)
const removeOne = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user, postId }) {
    if (!progress_validate_1.default.isPostId(postId)) {
        return { deleted: 0 };
    }
    const result = yield publicWatchProgress_model_1.default.deleteOne({
        app,
        userId: user.id,
        postId: new mongoose_1.default.Types.ObjectId(postId),
    });
    return { deleted: result.deletedCount };
});
// DELETE /progress: xoa toan bo lich su xem cua chinh minh trong app
const removeAll = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user }) {
    const result = yield publicWatchProgress_model_1.default.deleteMany({ app, userId: user.id });
    return { deleted: result.deletedCount };
});
const progressService = {
    WATCHED_RATIO,
    save,
    list,
    removeOne,
    removeAll,
    findMine,
    removeForPost,
};
exports.default = progressService;
