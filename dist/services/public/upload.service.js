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
const crypto_1 = __importDefault(require("crypto"));
const publicUpload_config_1 = __importDefault(require("../../configs/publicUpload.config"));
const publicPost_enum_1 = require("../../enums/publicPost.enum");
const publicError_helper_1 = require("../../helpers/publicError.helper");
const publicUpload_model_1 = __importDefault(require("../../models/publicUpload.model"));
const storage_service_1 = __importDefault(require("./storage.service"));
const MB = 1024 * 1024;
const RANDOM_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
// Tep pending va used tinh vao dung luong; deleted thi khong.
const ACTIVE_STATUSES = [publicPost_enum_1.EPublicUploadStatus.pending, publicPost_enum_1.EPublicUploadStatus.used];
const formatMb = (bytes) => `${Math.round((bytes / MB) * 10) / 10} MB`;
const randomString = (length) => Array.from({ length }, () => RANDOM_CHARS[crypto_1.default.randomInt(RANDOM_CHARS.length)]).join("");
// Ten tep goc: bo duong dan, ky tu dieu khien, khoang trang thua
const cleanFileName = (fileName) => fileName
    .split(/[\\/]/)
    .pop()
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .normalize("NFC");
// Key: <app>/<purpose>/<yyyyMMdd>-<10 ky tu ngau nhien>/<ten-tep-bo-dau>.<duoi> (muc 3.4).
// Khong dua ownerId vao key: key nam trong URL ky ma nguoi xem thay duoc.
const createKey = (app, purpose, fileName) => {
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return `${app}/${purpose}/${day}-${randomString(10)}/${storage_service_1.default.toAsciiFileName(fileName)}`;
};
// Tong size cac tep dang tinh dung luong; khong truyen app/ownerId = ca kho (moi app dung chung 1 bucket).
const sumSize = (...args_1) => __awaiter(void 0, [...args_1], void 0, function* (filter = {}) {
    const [result] = yield publicUpload_model_1.default.aggregate([
        { $match: Object.assign(Object.assign({}, filter), { status: { $in: ACTIVE_STATUSES } }) },
        { $group: { _id: null, total: { $sum: "$size" } } },
    ]);
    return (result === null || result === void 0 ? void 0 : result.total) || 0;
});
const getUsedBytes = (app, ownerId) => sumSize({ app, ownerId });
// Moc xoa lai tep da xoa: sau khi URL tai len (ky luc xin URL) chac chan het han, chua them 5 phut.
const getCleanAfter = () => new Date(Date.now() + (publicUpload_config_1.default.URL_EXPIRES_IN.upload + 5 * 60) * 1000);
// Danh dau cac tep la deleted va hen xoa lai tren kho (xem cleanAfter trong model).
const markDeleted = (filter, extra = {}) => publicUpload_model_1.default.updateMany(filter, Object.assign(Object.assign({}, extra), { status: publicPost_enum_1.EPublicUploadStatus.deleted, cleanAfter: getCleanAfter() }));
const PURGE_BATCH = 10;
// Xoa lai tren kho cac tep deleted da toi moc cleanAfter (moi app). Goi moi lan xin URL tai len,
// vi chi luc do kho moi tang dung luong. Loi thi chi ghi log, lan sau thu lai.
const purgeDeleted = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const uploads = yield publicUpload_model_1.default.find({
            status: publicPost_enum_1.EPublicUploadStatus.deleted,
            cleanAfter: { $lte: new Date() },
        })
            .sort({ cleanAfter: 1 })
            .limit(PURGE_BATCH)
            .select({ key: 1 })
            .lean();
        if (!uploads.length) {
            return;
        }
        const { deleted } = yield storage_service_1.default.deleteObjects(uploads.map((upload) => upload.key));
        if (deleted.length) {
            yield publicUpload_model_1.default.updateMany({ key: { $in: deleted }, status: publicPost_enum_1.EPublicUploadStatus.deleted }, { cleanAfter: null });
        }
    }
    catch (error) {
        console.error("Public upload purge error:", error);
    }
});
// POST /uploads/sign: kiem tra quyen, dinh dang, dung luong, han muc; ghi publicUploads (pending); ky URL PUT.
const sign = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user, purpose, fileName, size, }) {
    if (!storage_service_1.default.isConfigured()) {
        throw new publicError_helper_1.PublicHttpError(503, "File storage is not configured");
    }
    if (!publicUpload_config_1.default.isEmailAllowed(user.email)) {
        throw new publicError_helper_1.PublicHttpError(403, "Your account is not allowed to upload files");
    }
    const name = cleanFileName(fileName);
    const ext = publicUpload_config_1.default.getExt(name);
    if (!publicUpload_config_1.default.isExtAllowed(purpose, ext)) {
        const allowed = publicUpload_config_1.default.getFormats()[purpose].join(", ");
        throw new publicError_helper_1.PublicHttpError(400, `File type is not allowed for ${purpose}. Allowed: ${allowed}`);
    }
    const maxBytes = publicUpload_config_1.default.getMaxBytes(purpose);
    if (size > maxBytes) {
        throw new publicError_helper_1.PublicHttpError(413, `File is too large: maximum ${formatMb(maxBytes)} for ${purpose}`);
    }
    yield purgeDeleted();
    const key = createKey(app, purpose, name);
    const mimeType = publicUpload_config_1.default.getMimeType(ext);
    const expiresIn = publicUpload_config_1.default.URL_EXPIRES_IN.upload;
    // Ghi ban ghi truoc roi moi cong dung luong (da gom tep nay): nhieu request gui cung luc thi
    // request cong sau luon thay ban ghi cua request truoc, nen khong cung lot qua han muc.
    const record = yield publicUpload_model_1.default.create({
        app,
        ownerId: user.id,
        purpose,
        key,
        name,
        size,
        mimeType,
        ext,
        status: publicPost_enum_1.EPublicUploadStatus.pending,
        postId: null,
    });
    try {
        const quotaBytes = publicUpload_config_1.default.getQuotaBytes();
        if (quotaBytes !== null) {
            const usedBytes = yield getUsedBytes(app, user.id);
            if (usedBytes > quotaBytes) {
                throw new publicError_helper_1.PublicHttpError(413, `Upload quota exceeded: used ${formatMb(usedBytes - size)} of ${formatMb(quotaBytes)}`);
            }
        }
        const totalQuotaBytes = publicUpload_config_1.default.getTotalQuotaBytes();
        if (totalQuotaBytes !== null && (yield sumSize()) > totalQuotaBytes) {
            throw new publicError_helper_1.PublicHttpError(413, "Storage is full, please contact the administrator");
        }
        // Ky kem Content-Length: B2 tu choi (403) tep khac dung luong da khai (bang kiem chung muc 3.4)
        const upload = yield storage_service_1.default.createUploadUrl({
            key,
            contentType: mimeType,
            contentLength: size,
            expiresIn,
        });
        return {
            key,
            uploadUrl: upload.url,
            method: "PUT",
            headers: upload.headers,
            expiresIn,
            maxBytes,
        };
    }
    catch (error) {
        // Chua tra URL nen chua co tep nao: xoa ban ghi de khong tinh dung luong
        yield publicUpload_model_1.default.deleteOne({ _id: record._id }).catch(() => undefined);
        throw error;
    }
});
// DELETE /uploads: huy tep da tai len nhung chua dang (nut X, Huy).
// Doi pending -> deleted truoc (co dieu kien), de tep khong bi xoa trong luc dang duoc dung de tao bai.
const cancel = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user, key }) {
    if (!storage_service_1.default.isConfigured()) {
        throw new publicError_helper_1.PublicHttpError(503, "File storage is not configured");
    }
    const upload = yield publicUpload_model_1.default.findOneAndUpdate({ app, ownerId: user.id, key, status: publicPost_enum_1.EPublicUploadStatus.pending }, { status: publicPost_enum_1.EPublicUploadStatus.deleted, cleanAfter: getCleanAfter() }, { new: true });
    if (!upload) {
        const existing = yield publicUpload_model_1.default.findOne({ app, ownerId: user.id, key }).lean();
        if ((existing === null || existing === void 0 ? void 0 : existing.status) === publicPost_enum_1.EPublicUploadStatus.used) {
            throw new publicError_helper_1.PublicHttpError(409, "File is already used by a post");
        }
        throw new publicError_helper_1.PublicHttpError(404, "File not found");
    }
    const { failed } = yield storage_service_1.default.deleteObjects([key]);
    if (failed.length) {
        // Tra lai pending de nguoi dung bam huy lai
        yield publicUpload_model_1.default.updateOne({ _id: upload._id, status: publicPost_enum_1.EPublicUploadStatus.deleted }, { status: publicPost_enum_1.EPublicUploadStatus.pending, cleanAfter: null });
        throw new publicError_helper_1.PublicHttpError(503, "File storage is unavailable, please try again later");
    }
    return { key };
});
// GET /uploads/usage
const usage = (_a) => __awaiter(void 0, [_a], void 0, function* ({ app, user }) {
    return ({
        usedBytes: yield getUsedBytes(app, user.id),
        quotaBytes: publicUpload_config_1.default.getQuotaBytes(),
    });
});
const uploadService = {
    getUsedBytes,
    markDeleted,
    purgeDeleted,
    sign,
    cancel,
    usage,
};
exports.default = uploadService;
