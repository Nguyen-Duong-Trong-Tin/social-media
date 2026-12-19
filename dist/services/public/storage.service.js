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
exports.PublicStorageNotConfiguredError = void 0;
const client_s3_1 = require("@aws-sdk/client-s3");
const s3_request_presigner_1 = require("@aws-sdk/s3-request-presigner");
// Thu vien slug khong kem kieu TypeScript
const slug = require("slug");
const publicUpload_config_1 = __importDefault(require("../../configs/publicUpload.config"));
const publicError_helper_1 = require("../../helpers/publicError.helper");
// Kho file cua API public: Backblaze B2, goi qua API chuan S3 (docs/PLAN-dang-tai-file-video.md muc 2, 3.4).
// Doi sang kho chuan S3 khac (Cloudflare R2, AWS S3...) chi can doi 5 bien PUBLIC_STORAGE_* va dat lai CORS.
// Khong gui x-amz-acl, x-amz-tagging (B2 khong ho tro): bucket private, moi lan doc deu qua URL ky.
// Kho chua khai bien moi truong: controller tra 503 (publicErrorHelper.toHttpError)
class PublicStorageNotConfiguredError extends publicError_helper_1.PublicHttpError {
    constructor() {
        super(503, "File storage is not configured");
        this.name = "PublicStorageNotConfiguredError";
    }
}
exports.PublicStorageNotConfiguredError = PublicStorageNotConfiguredError;
const MAX_NAME_LENGTH = 60;
const DELETE_CONCURRENCY = 5;
const MAX_VERSION_PAGES = 10;
const isConfigured = () => {
    const config = publicUpload_config_1.default.getStorageConfig();
    return Boolean(config.endpoint &&
        config.region &&
        config.bucket &&
        config.accessKeyId &&
        config.secretAccessKey);
};
// Tao S3Client moi. credentials: dung cap key khac key trong .env (vd key quan tri o scripts/publicStorageCors.ts).
const createClient = (credentials) => {
    const config = publicUpload_config_1.default.getStorageConfig();
    const accessKeyId = (credentials === null || credentials === void 0 ? void 0 : credentials.accessKeyId) || config.accessKeyId;
    const secretAccessKey = (credentials === null || credentials === void 0 ? void 0 : credentials.secretAccessKey) || config.secretAccessKey;
    if (!config.endpoint || !config.region || !config.bucket || !accessKeyId || !secretAccessKey) {
        throw new PublicStorageNotConfiguredError();
    }
    return new client_s3_1.S3Client({
        endpoint: config.endpoint,
        region: config.region,
        credentials: { accessKeyId, secretAccessKey },
        // URL dang <endpoint>/<bucket>/<key>, dung duoc voi moi kho chuan S3
        forcePathStyle: true,
        // Ban SDK moi tu them checksum CRC32 vao request va URL ky (x-amz-checksum-*), lam trinh duyet
        // tai len that bai. Chi tinh checksum khi thao tac bat buoc phai co.
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
    });
};
// Dung lai 1 client cho moi request; tao lai khi bien moi truong doi.
let cachedClient = null;
const getClient = () => {
    if (!isConfigured()) {
        throw new PublicStorageNotConfiguredError();
    }
    const config = publicUpload_config_1.default.getStorageConfig();
    const signature = [
        config.endpoint,
        config.region,
        config.accessKeyId,
        config.secretAccessKey,
    ].join("\n");
    if (!cachedClient || cachedClient.signature !== signature) {
        cachedClient = { signature, client: createClient() };
    }
    return { client: cachedClient.client, bucket: config.bucket };
};
// Ten tep khong dau, an toan cho key va header: "Đề thi thử – Sóng cơ (bản 2).pdf" -> "de-thi-thu-song-co-ban-2.pdf".
// Tach duoi truoc roi moi slug phan ten (slug xoa ca dau cham), cat ten con toi da 60 ky tu, rong thi dung "tep".
// Goi slug voi fallback: false: utils/slug.util.ts de mac dinh nen ten khong co chu cai ("!!!", "日本語")
// bi doi thanh chuoi base64 kho doc thay vi chuoi rong.
const toAsciiFileName = (fileName) => {
    const ext = publicUpload_config_1.default.getExt(fileName);
    const base = ext ? fileName.slice(0, fileName.length - ext.length - 1) : fileName;
    const name = slug(base, { fallback: false })
        .slice(0, MAX_NAME_LENGTH)
        .replace(/^-+|-+$/g, "") || "tep";
    return ext ? `${name}.${ext}` : name;
};
// Ma hoa theo RFC 5987 cho filename*=UTF-8''...
const encodeRfc5987 = (value) => encodeURIComponent(value).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
// Header Content-Disposition kem ten tep: filename="<ten khong dau>" cho trinh duyet cu,
// filename*=UTF-8''<ten goc da ma hoa> de trinh duyet moi luu dung ten tieng Viet.
const contentDisposition = (type, fileName) => {
    const name = (fileName || "")
        .split(/[\\/]/)
        .pop()
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .normalize("NFC");
    if (!name) {
        return type;
    }
    return `${type}; filename="${toAsciiFileName(name)}"; filename*=UTF-8''${encodeRfc5987(name)}`;
};
// URL PUT ky san de trinh duyet day tep thang len kho. Content-Type (va Content-Length neu co) duoc ky vao URL:
// trinh duyet phai gui dung cac header tra ve trong headers, sai thi kho tra 403.
// Content-Length thi trinh duyet tu gui theo dung kich thuoc tep.
const createUploadUrl = (_a) => __awaiter(void 0, [_a], void 0, function* ({ key, contentType, contentLength, expiresIn, }) {
    const { client, bucket } = getClient();
    const signableHeaders = new Set(["content-type"]);
    if (contentLength !== undefined) {
        signableHeaders.add("content-length");
    }
    const url = yield (0, s3_request_presigner_1.getSignedUrl)(client, new client_s3_1.PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: contentLength,
    }), { expiresIn, signableHeaders });
    return { url, headers: { "Content-Type": contentType } };
});
const createGetUrl = (key, disposition, expiresIn) => __awaiter(void 0, void 0, void 0, function* () {
    const { client, bucket } = getClient();
    return (0, s3_request_presigner_1.getSignedUrl)(client, new client_s3_1.GetObjectCommand({
        Bucket: bucket,
        Key: key,
        ResponseContentDisposition: disposition,
    }), { expiresIn });
});
// URL xem / phat tren trang (<iframe>, <video>, <img>): Content-Disposition inline
const createViewUrl = ({ key, fileName, expiresIn, }) => createGetUrl(key, contentDisposition("inline", fileName), expiresIn);
// URL tai xuong: Content-Disposition attachment kem ten tep goc (muc 3.4 "Tai xuong dung ten tep goc")
const createDownloadUrl = ({ key, fileName, expiresIn, }) => createGetUrl(key, contentDisposition("attachment", fileName), expiresIn);
const isNotFound = (error) => {
    const { name, $metadata } = (error || {});
    return name === "NotFound" || name === "NoSuchKey" || ($metadata === null || $metadata === void 0 ? void 0 : $metadata.httpStatusCode) === 404;
};
// Thong tin tep that tren kho; khong co tep thi tra null.
const headObject = (key) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { client, bucket } = getClient();
    try {
        const result = yield client.send(new client_s3_1.HeadObjectCommand({ Bucket: bucket, Key: key }));
        return {
            size: (_a = result.ContentLength) !== null && _a !== void 0 ? _a : 0,
            contentType: result.ContentType || "",
        };
    }
    catch (error) {
        if (isNotFound(error)) {
            return null;
        }
        throw error;
    }
});
// Moi phien ban cua dung key nay (ke ca dau "an" tep).
const listVersionIds = (client, bucket, key) => __awaiter(void 0, void 0, void 0, function* () {
    const versionIds = [];
    let keyMarker;
    let versionIdMarker;
    for (let page = 0; page < MAX_VERSION_PAGES; page++) {
        const result = yield client.send(new client_s3_1.ListObjectVersionsCommand({
            Bucket: bucket,
            Prefix: key,
            KeyMarker: keyMarker,
            VersionIdMarker: versionIdMarker,
        }));
        for (const item of [...(result.Versions || []), ...(result.DeleteMarkers || [])]) {
            if (item.Key === key && item.VersionId) {
                versionIds.push(item.VersionId);
            }
        }
        if (!result.IsTruncated) {
            break;
        }
        keyMarker = result.NextKeyMarker;
        versionIdMarker = result.NextVersionIdMarker;
    }
    return versionIds;
});
// Xoa han 1 key. B2 giu moi phien ban: DeleteObject khong kem VersionId chi "an" tep, du lieu van tinh
// vao dung luong; PUT lai cung URL ky cung tao them phien ban. Nen xoa tung phien ban.
// Kho khong liet ke duoc phien ban (vd kho khong bat versioning) thi xoa thuong.
const deleteKey = (client, bucket, key) => __awaiter(void 0, void 0, void 0, function* () {
    let versionIds;
    try {
        versionIds = yield listVersionIds(client, bucket, key);
    }
    catch (error) {
        console.error("Public storage list versions error:", error);
        yield client.send(new client_s3_1.DeleteObjectCommand({ Bucket: bucket, Key: key }));
        return;
    }
    for (const versionId of versionIds) {
        yield client.send(new client_s3_1.DeleteObjectCommand({ Bucket: bucket, Key: key, VersionId: versionId }));
    }
});
// Xoa han cac tep. Xoa tung key (DeleteObject) thay vi DeleteObjects: DeleteObjects bat buoc checksum,
// ban SDK moi gui CRC32 thay cho Content-MD5 ma nhieu kho chuan S3 khong nhan.
// Khong nem loi khi 1 tep xoa that bai: tra ve danh sach failed de noi goi tu quyet dinh.
const deleteObjects = (keys) => __awaiter(void 0, void 0, void 0, function* () {
    const { client, bucket } = getClient();
    const queue = Array.from(new Set(keys.filter(Boolean)));
    const deleted = [];
    const failed = [];
    const worker = () => __awaiter(void 0, void 0, void 0, function* () {
        for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
            try {
                yield deleteKey(client, bucket, key);
                deleted.push(key);
            }
            catch (error) {
                console.error("Public storage delete error:", key, error);
                failed.push(key);
            }
        }
    });
    yield Promise.all(Array.from({ length: Math.min(DELETE_CONCURRENCY, queue.length) }, worker));
    return { deleted, failed };
});
const storageService = {
    isConfigured,
    createClient,
    toAsciiFileName,
    createUploadUrl,
    createViewUrl,
    createDownloadUrl,
    headObject,
    deleteObjects,
};
exports.default = storageService;
