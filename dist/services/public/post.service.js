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
const storage_service_1 = __importDefault(require("./storage.service"));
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
            yield publicUpload_model_1.default.updateOne({ _id: upload._id }, { status: publicPost_enum_1.EPublicUploadStatus.deleted, size: head.size });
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
// Chi tiet bai (muc 3.5): phan tu danh sach + mo ta, URL xem tep chinh va tai lieu kem, quyen cua nguoi xem.
// viewer: nguoi xem da dang nhap (co the khong co).
const toDetail = (post, viewer) => __awaiter(void 0, void 0, void 0, function* () {
    const isOwner = Boolean(viewer && viewer.id === post.owner.id);
    return Object.assign(Object.assign({}, (yield toListItem(post))), { description: post.description, allowDownload: post.allowDownload, fileUrl: yield viewUrl(post.file.key, post.file.name), attachments: yield Promise.all(post.attachments.map((attachment) => __awaiter(void 0, void 0, void 0, function* () {
            return ({
                name: attachment.name,
                size: attachment.size,
                ext: attachment.ext,
                url: yield viewUrl(attachment.key, attachment.name),
            });
        }))), isOwner, canDownload: post.allowDownload || isOwner, updatedAt: post.updatedAt });
});
const postService = {
    create,
    toListItem,
    toDetail,
};
exports.default = postService;
