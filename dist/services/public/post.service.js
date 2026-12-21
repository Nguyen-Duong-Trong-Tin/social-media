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
const publicError_helper_1 = require("../../helpers/publicError.helper");
const publicText_helper_1 = __importDefault(require("../../helpers/publicText.helper"));
const publicPost_model_1 = __importDefault(require("../../models/publicPost.model"));
const publicUpload_model_1 = __importDefault(require("../../models/publicUpload.model"));
const post_validate_1 = __importDefault(require("../../validates/public/post.validate"));
const chat_service_1 = __importDefault(require("./chat.service"));
const progress_service_1 = __importDefault(require("./progress.service"));
const realtime_service_1 = __importDefault(require("./realtime.service"));
const storage_service_1 = __importDefault(require("./storage.service"));
const upload_service_1 = __importDefault(require("./upload.service"));
const FILE_NOT_FOUND = "File not found or already used, please upload again";
// Tep trong yeu cau: tep chinh, tai lieu kem, anh bia (muc 3.1 buoc 3)
const listClaims = (input) => {
    const claims = [
        {
            key: input.file.key,
            name: input.file.name,
            purpose: input.kind === publicPost_enum_1.EPublicPostKind.video
                ? publicPost_enum_1.EPublicUploadPurpose.video
                : publicPost_enum_1.EPublicUploadPurpose.document,
        },
        ...input.attachments.map((attachment) => ({
            key: attachment.key,
            name: attachment.name,
            purpose: publicPost_enum_1.EPublicUploadPurpose.attachment,
        })),
    ];
    if (input.thumbnail) {
        claims.push({ key: input.thumbnail.key, purpose: publicPost_enum_1.EPublicUploadPurpose.thumbnail });
    }
    return claims;
};
// Kiem tra tung tep: thuoc dung app, dung nguoi, dang pending, dung purpose; co that tren kho;
// dung luong that khong vuot gioi han. Cap nhat size that vao publicUploads.
const checkFiles = (app, ownerId, claims) => __awaiter(void 0, void 0, void 0, function* () {
    const uploads = yield publicUpload_model_1.default.find({
        app,
        ownerId,
        key: { $in: claims.map((claim) => claim.key) },
        status: publicPost_enum_1.EPublicUploadStatus.pending,
    }).lean();
    const pairs = claims.map((claim) => {
        const upload = uploads.find((item) => item.key === claim.key && item.purpose === claim.purpose);
        if (!upload) {
            throw new publicError_helper_1.PublicHttpError(400, FILE_NOT_FOUND);
        }
        return { claim, upload };
    });
    const heads = yield Promise.all(pairs.map(({ claim }) => storage_service_1.default.headObject(claim.key)));
    const checked = [];
    for (const [index, { claim, upload }] of pairs.entries()) {
        const head = heads[index];
        if (!head) {
            throw new publicError_helper_1.PublicHttpError(400, "File has not been uploaded yet, please upload again");
        }
        const maxBytes = publicUpload_config_1.default.getMaxBytes(claim.purpose);
        if (head.size > maxBytes) {
            yield storage_service_1.default.deleteObjects([claim.key]);
            yield upload_service_1.default.markDeleted({ _id: upload._id }, { size: head.size });
            throw new publicError_helper_1.PublicHttpError(400, `File ${upload.name} is too large, please upload again`);
        }
        if (head.size !== upload.size) {
            yield publicUpload_model_1.default.updateOne({ _id: upload._id }, { size: head.size });
        }
        checked.push(Object.assign(Object.assign({}, claim), { uploadId: upload._id, size: head.size, mimeType: upload.mimeType, ext: upload.ext, uploadName: upload.name }));
    }
    return checked;
});
// Tra cac tep da giu cho bai nay ve pending (khi tao bai loi giua chung)
const releaseFiles = (uploadIds, postId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!uploadIds.length) {
        return;
    }
    yield publicUpload_model_1.default.updateMany({ _id: { $in: uploadIds }, status: publicPost_enum_1.EPublicUploadStatus.used, postId }, { status: publicPost_enum_1.EPublicUploadStatus.pending, postId: null });
});
// Giu tep cho bai: pending -> used co dieu kien, de 1 tep khong bi dung cho 2 bai khi gui trung.
const claimFiles = (files, postId) => __awaiter(void 0, void 0, void 0, function* () {
    const claimed = [];
    for (const file of files) {
        const result = yield publicUpload_model_1.default.updateOne({ _id: file.uploadId, status: publicPost_enum_1.EPublicUploadStatus.pending }, { status: publicPost_enum_1.EPublicUploadStatus.used, postId });
        if (result.modifiedCount !== 1) {
            yield releaseFiles(claimed, postId);
            throw new publicError_helper_1.PublicHttpError(400, FILE_NOT_FOUND);
        }
        claimed.push(file.uploadId);
    }
    return claimed;
});
const toPostFile = (file) => ({
    key: file.key,
    name: file.name || file.uploadName,
    size: file.size,
    mimeType: file.mimeType,
    ext: file.ext,
});
// POST /posts
const create = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user, input, }) {
    if (!storage_service_1.default.isConfigured()) {
        throw new publicError_helper_1.PublicHttpError(503, "File storage is not configured");
    }
    const files = yield checkFiles(app, user.id, listClaims(input));
    const [mainFile, ...rest] = files;
    const attachments = rest.filter((file) => file.purpose === publicPost_enum_1.EPublicUploadPurpose.attachment);
    const thumbnail = rest.find((file) => file.purpose === publicPost_enum_1.EPublicUploadPurpose.thumbnail);
    const postId = new mongoose_1.default.Types.ObjectId();
    const claimed = yield claimFiles(files, postId.toString());
    try {
        const post = yield publicPost_model_1.default.create({
            _id: postId,
            app,
            kind: input.kind,
            title: input.title,
            description: input.description,
            subject: input.subject,
            grade: input.grade,
            docType: input.docType,
            hasAnswer: input.hasAnswer,
            tags: input.tags,
            visibility: input.visibility,
            allowDownload: input.allowDownload,
            allowQuestions: input.allowQuestions,
            file: toPostFile(mainFile),
            attachments: attachments.map(toPostFile),
            thumbnail: thumbnail
                ? { key: thumbnail.key, size: thumbnail.size, mimeType: thumbnail.mimeType }
                : null,
            durationSec: input.durationSec,
            owner: {
                id: user.id,
                email: user.email,
                name: user.name,
                picture: user.picture || "",
            },
            stats: { views: 0, downloads: 0 },
            searchText: publicText_helper_1.default.normalize([input.title, ...input.tags, user.name].join(" ")),
            deleted: false,
            deletedAt: null,
        });
        return toDetail(post.toObject(), user);
    }
    catch (error) {
        yield releaseFiles(claimed, postId.toString());
        yield publicPost_model_1.default.deleteOne({ _id: postId }).catch(() => undefined);
        throw error;
    }
});
const viewUrl = (key, fileName) => storage_service_1.default.createViewUrl({
    key,
    fileName,
    expiresIn: publicUpload_config_1.default.URL_EXPIRES_IN.view,
});
// Phan tu danh sach (muc 3.5). Khong tra email, owner.id, searchText, key.
const toListItem = (post) => __awaiter(void 0, void 0, void 0, function* () {
    return ({
        id: String(post._id),
        kind: post.kind,
        title: post.title,
        subject: post.subject,
        subjectLabel: publicUpload_config_1.default.getSubjectLabel(post.subject),
        grade: post.grade,
        docType: post.docType,
        docTypeLabel: post.docType ? publicUpload_config_1.default.getDocTypeLabel(post.docType) : null,
        hasAnswer: post.hasAnswer,
        tags: post.tags,
        visibility: post.visibility,
        file: {
            name: post.file.name,
            size: post.file.size,
            ext: post.file.ext,
        },
        durationSec: post.durationSec,
        thumbnailUrl: post.thumbnail ? yield viewUrl(post.thumbnail.key) : null,
        owner: {
            name: post.owner.name,
            picture: post.owner.picture,
        },
        stats: {
            views: post.stats.views,
            downloads: post.stats.downloads,
        },
        createdAt: post.createdAt,
    });
});
// myProgress (docs/PLAN-luu-tien-do-xem.md muc 3.2): chi bai video co truong nay;
// nguoi xem chua dang nhap hoac chua xem -> null. Bai tai lieu: khong them truong.
const withMyProgress = (item, post, progress) => post.kind === publicPost_enum_1.EPublicPostKind.video
    ? Object.assign(Object.assign({}, item), { myProgress: progress.get(String(post._id)) || null }) : item;
// Chi tiet bai (muc 3.5): phan tu danh sach + mo ta, URL xem tep chinh va tai lieu kem, quyen cua nguoi xem.
// viewer: nguoi xem da dang nhap (co the khong co).
const toDetail = (post, viewer) => __awaiter(void 0, void 0, void 0, function* () {
    const isOwner = Boolean(viewer && viewer.id === post.owner.id);
    const progress = post.kind === publicPost_enum_1.EPublicPostKind.video
        ? yield progress_service_1.default.findMine(post.app, viewer === null || viewer === void 0 ? void 0 : viewer.id, [post._id])
        : new Map();
    return withMyProgress(Object.assign(Object.assign({}, (yield toListItem(post))), { description: post.description, allowDownload: post.allowDownload, allowQuestions: post.allowQuestions !== false, fileUrl: yield viewUrl(post.file.key, post.file.name), attachments: yield Promise.all(post.attachments.map((attachment) => __awaiter(void 0, void 0, void 0, function* () {
            return ({
                name: attachment.name,
                size: attachment.size,
                ext: attachment.ext,
                url: yield viewUrl(attachment.key, attachment.name),
            });
        }))), isOwner, canDownload: post.allowDownload || isOwner, updatedAt: post.updatedAt }), post, progress);
});
// Sap phu theo _id de phan trang on dinh khi nhieu bai cung gia tri
const SORT_FIELDS = {
    newest: { createdAt: -1, _id: -1 },
    views: { "stats.views": -1, _id: -1 },
    downloads: { "stats.downloads": -1, _id: -1 },
};
// Truong khong can cho danh sach (va khong bao gio tra ra ngoai)
const LIST_EXCLUDED_FIELDS = "-searchText -description -attachments -owner.email";
// GET /posts. viewer: nguoi xem da dang nhap (bat buoc khi mine = true, validate da kiem tra).
const list = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, viewer, query, }) {
    const filter = { app, deleted: false };
    if (query.mine && viewer) {
        filter["owner.id"] = viewer.id;
    }
    else {
        filter.visibility = publicPost_enum_1.EPublicPostVisibility.public;
    }
    if (query.kind)
        filter.kind = query.kind;
    if (query.subjects.length)
        filter.subject = { $in: query.subjects };
    if (query.grades.length)
        filter.grade = { $in: query.grades };
    if (query.docTypes.length)
        filter.docType = { $in: query.docTypes };
    if (query.exts.length)
        filter["file.ext"] = { $in: query.exts };
    if (query.hasAnswer)
        filter.hasAnswer = true;
    if (query.excludeId)
        filter._id = { $ne: new mongoose_1.default.Types.ObjectId(query.excludeId) };
    if (query.words.length) {
        // Tu nao cung phai co trong searchText (chuoi da bo dau)
        filter.$and = query.words.map((word) => ({
            searchText: { $regex: publicText_helper_1.default.escapeRegex(word) },
        }));
    }
    const { page, limit } = query;
    const [total, posts] = yield Promise.all([
        publicPost_model_1.default.countDocuments(filter),
        publicPost_model_1.default.find(filter)
            .sort(SORT_FIELDS[query.sort])
            .skip((page - 1) * limit)
            .limit(limit)
            .select(LIST_EXCLUDED_FIELDS)
            .lean(),
    ]);
    // Tien do xem cua nguoi dang nhap voi cac video trong trang: 1 truy van cho ca trang
    const pagePosts = posts;
    const progress = yield progress_service_1.default.findMine(app, viewer === null || viewer === void 0 ? void 0 : viewer.id, pagePosts.filter((post) => post.kind === publicPost_enum_1.EPublicPostKind.video).map((post) => post._id));
    // Ky URL la phep tinh cuc bo, khong goi kho qua mang
    const items = yield Promise.all(pagePosts.map((post) => __awaiter(void 0, void 0, void 0, function* () { return withMyProgress(yield toListItem(post), post, progress); })));
    return {
        items,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
});
// Bai nguoi xem duoc phep thay: cung app, chua xoa, public hoac la chu bai.
// Khong thoa (ke ca id sai dinh dang) -> 404 "Post not found". BE-5 dung lai cho sua, xoa, tai.
const findVisible = (app, id, viewer) => __awaiter(void 0, void 0, void 0, function* () {
    if (!post_validate_1.default.isPostId(id)) {
        throw new publicError_helper_1.PublicHttpError(404, "Post not found");
    }
    const post = (yield publicPost_model_1.default.findOne({ _id: id, app, deleted: false }).lean());
    const isOwner = Boolean(post && viewer && post.owner.id === viewer.id);
    if (!post || (post.visibility !== publicPost_enum_1.EPublicPostVisibility.public && !isOwner)) {
        throw new publicError_helper_1.PublicHttpError(404, "Post not found");
    }
    return post;
});
// GET /posts/:id
const detail = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, id, viewer, }) { return toDetail(yield findVisible(app, id, viewer), viewer); });
// Bai cua chinh nguoi dang nhap: khong thay (luat 404 o tren) -> 404, khong phai chu bai -> 403
const findOwned = (app, id, user) => __awaiter(void 0, void 0, void 0, function* () {
    const post = yield findVisible(app, id, user);
    if (post.owner.id !== user.id) {
        throw new publicError_helper_1.PublicHttpError(403, "You are not the owner of this post");
    }
    return post;
});
// PATCH /posts/:id: sua thong tin, khong doi tep. Tinh lai searchText.
const update = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, id, user, patch, }) {
    var _b, _c;
    const post = yield findOwned(app, id, user);
    const changes = Object.assign({}, patch);
    if (post.kind === publicPost_enum_1.EPublicPostKind.video) {
        // docType, hasAnswer chi cho tai lieu
        delete changes.docType;
        delete changes.hasAnswer;
    }
    if (changes.title !== undefined || changes.tags !== undefined) {
        const title = (_b = changes.title) !== null && _b !== void 0 ? _b : post.title;
        const tags = (_c = changes.tags) !== null && _c !== void 0 ? _c : post.tags;
        changes.searchText = publicText_helper_1.default.normalize([title, ...tags, post.owner.name].join(" "));
    }
    const updated = (yield publicPost_model_1.default.findOneAndUpdate({ _id: post._id, app, deleted: false, "owner.id": user.id }, { $set: changes }, { new: true }).lean());
    if (!updated) {
        throw new publicError_helper_1.PublicHttpError(404, "Post not found");
    }
    // Nguoi dang mo hoi dap cua bai thay ngay hoi dap bi tat / bat lai (PLAN-hoi-dap-theo-bai.md muc 3.4)
    if (changes.allowQuestions !== undefined && changes.allowQuestions !== (post.allowQuestions !== false)) {
        yield realtime_service_1.default.publish(app, post._id, "room.updated", {
            allowQuestions: changes.allowQuestions,
        });
    }
    return toDetail(updated, user);
});
// DELETE /posts/:id: xoa mem bai, xoa han tep trong kho, chuyen publicUploads cua bai sang deleted.
// Loi khi xoa trong kho chi ghi log; tep xoa loi se duoc xoa lai sau (uploadService.purgeDeleted).
const remove = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, id, user }) {
    const post = yield findOwned(app, id, user);
    const result = yield publicPost_model_1.default.updateOne({ _id: post._id, app, deleted: false, "owner.id": user.id }, { deleted: true, deletedAt: new Date() });
    if (result.modifiedCount !== 1) {
        throw new publicError_helper_1.PublicHttpError(404, "Post not found");
    }
    const keys = [
        post.file.key,
        ...post.attachments.map((attachment) => attachment.key),
        ...(post.thumbnail ? [post.thumbnail.key] : []),
    ];
    try {
        const { failed } = yield storage_service_1.default.deleteObjects(keys);
        if (failed.length) {
            console.error("Public post delete: files left in storage, will retry later:", failed);
        }
    }
    catch (error) {
        console.error("Public post delete: storage error, will retry later:", error);
    }
    yield upload_service_1.default.markDeleted({
        app,
        postId: String(post._id),
        status: publicPost_enum_1.EPublicUploadStatus.used,
    });
    // Tien do xem cua moi nguoi voi video nay (PLAN-luu-tien-do-xem.md TD-2).
    // Loi chi ghi log: bai van xoa xong, GET /progress da tu an muc co bai da xoa.
    if (post.kind === publicPost_enum_1.EPublicPostKind.video) {
        try {
            yield progress_service_1.default.removeForPost(app, post._id);
        }
        catch (error) {
            console.error("Public post delete: watch progress left, hidden from /progress:", error);
        }
    }
    // Hoi dap cua bai (PLAN-hoi-dap-theo-bai.md HD-2). Loi chi ghi log: bai van xoa xong,
    // hop tin va GET messages da tu an phong co bai da xoa.
    try {
        yield chat_service_1.default.removeForPost(app, post._id);
    }
    catch (error) {
        console.error("Public post delete: Q&A messages left, hidden from /chat:", error);
    }
    return { id: String(post._id) };
});
// POST /posts/:id/view: +1 luot xem, chi voi bai public chua xoa. Khong doi updatedAt.
const addView = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, id }) {
    if (!post_validate_1.default.isPostId(id)) {
        throw new publicError_helper_1.PublicHttpError(404, "Post not found");
    }
    const post = (yield publicPost_model_1.default.findOneAndUpdate({ _id: id, app, deleted: false, visibility: publicPost_enum_1.EPublicPostVisibility.public }, { $inc: { "stats.views": 1 } }, { new: true, timestamps: false, projection: { stats: 1 } }).lean());
    if (!post) {
        throw new publicError_helper_1.PublicHttpError(404, "Post not found");
    }
    return { views: post.stats.views };
});
// POST /posts/:id/download: kiem tra quyen tai, +1 luot tai, tra URL tai xuong 10 phut (muc 3.4).
// attachment: so thu tu tai lieu kem (bat dau tu 0); khong gui = tep chinh.
const download = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, id, viewer, attachment, }) {
    const post = yield findVisible(app, id, viewer);
    const isOwner = Boolean(viewer && viewer.id === post.owner.id);
    if (!post.allowDownload && !isOwner) {
        throw new publicError_helper_1.PublicHttpError(403, "The owner does not allow downloads");
    }
    let file = post.file;
    if (attachment !== undefined && attachment !== "") {
        const raw = typeof attachment === "string" ? attachment.trim() : "";
        const found = /^\d{1,2}$/.test(raw) ? post.attachments[Number(raw)] : undefined;
        if (!found) {
            throw new publicError_helper_1.PublicHttpError(404, "Attachment not found");
        }
        file = found;
    }
    if (!storage_service_1.default.isConfigured()) {
        throw new publicError_helper_1.PublicHttpError(503, "File storage is not configured");
    }
    const url = yield storage_service_1.default.createDownloadUrl({
        key: file.key,
        fileName: file.name,
        expiresIn: publicUpload_config_1.default.URL_EXPIRES_IN.download,
    });
    yield publicPost_model_1.default.updateOne({ _id: post._id, deleted: false }, { $inc: { "stats.downloads": 1 } }, { timestamps: false });
    return { url, fileName: file.name, size: file.size };
});
const postService = {
    create,
    list,
    detail,
    update,
    remove,
    addView,
    download,
    findVisible,
    toListItem,
    toDetail,
};
exports.default = postService;
