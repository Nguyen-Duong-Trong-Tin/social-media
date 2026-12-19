"use strict";
// Dat CORS cho bucket chua tai lieu & video cua API public, de trinh duyet tai tep thang len kho (PUT)
// va doc tep (GET, HEAD, Range khi tua video). Xem docs/PLAN-dang-tai-file-video.md muc 0.1 va 9.
//
// Chay trong thu muc social-media:
//   npx ts-node scripts/publicStorageCors.ts          dat quy tac CORS roi in quy tac hien tai
//   npx ts-node scripts/publicStorageCors.ts --show   chi in quy tac hien tai
//
// Key trong .env (chi cap cho 1 bucket) thuong khong duoc sua cai dat bucket. Khi bi AccessDenied, nhap tam
// key quan tri vao bien B2_ADMIN_KEY_ID, B2_ADMIN_KEY trong terminal; khong ghi vao .env hay Vercel.
// Script chay tay, index.ts khong import file nay.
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
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const crypto_1 = __importDefault(require("crypto"));
const client_s3_1 = require("@aws-sdk/client-s3");
const publicUpload_config_1 = __importDefault(require("../configs/publicUpload.config"));
const storage_service_1 = __importDefault(require("../services/public/storage.service"));
const DEFAULT_ORIGINS = [
    "https://kho-tai-lieu-static.vercel.app",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
];
// Origin mac dinh + PUBLIC_REDIRECT_ORIGINS. Co "*" thi chi dung "*" (B2 bat buoc "*" dung mot minh).
const getAllowedOrigins = () => {
    const fromEnv = (process.env.PUBLIC_REDIRECT_ORIGINS || "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
    if (fromEnv.includes("*")) {
        return ["*"];
    }
    const origins = new Set(DEFAULT_ORIGINS);
    for (const value of fromEnv) {
        try {
            const url = new URL(value);
            if (url.protocol !== "http:" && url.protocol !== "https:") {
                throw new Error("not http");
            }
            origins.add(url.origin);
        }
        catch (_a) {
            console.warn(`Bỏ qua origin không hợp lệ trong PUBLIC_REDIRECT_ORIGINS: ${value}`);
        }
    }
    return Array.from(origins);
};
const buildRule = () => ({
    ID: "public-api-upload",
    AllowedOrigins: getAllowedOrigins(),
    AllowedMethods: ["GET", "PUT", "HEAD"],
    AllowedHeaders: ["content-type", "range"],
    ExposeHeaders: ["ETag", "Content-Length", "Content-Range"],
    MaxAgeSeconds: 3600,
});
// PutBucketCors bat buoc co checksum cua body. Ban SDK moi gui x-amz-checksum-crc32, con nhieu kho chuan S3
// chi nhan Content-MD5, nen tu tinh Content-MD5 va bo header CRC32.
const useContentMd5 = (client) => {
    client.middlewareStack.add((next) => (args) => __awaiter(void 0, void 0, void 0, function* () {
        const request = args.request;
        const body = request === null || request === void 0 ? void 0 : request.body;
        if ((request === null || request === void 0 ? void 0 : request.headers) && (typeof body === "string" || body instanceof Uint8Array)) {
            for (const name of Object.keys(request.headers)) {
                const lower = name.toLowerCase();
                if (lower.startsWith("x-amz-checksum-") || lower === "x-amz-sdk-checksum-algorithm") {
                    delete request.headers[name];
                }
            }
            request.headers["content-md5"] = crypto_1.default.createHash("md5").update(body).digest("base64");
        }
        return next(args);
    }), { step: "build", priority: "low", name: "publicStorageContentMd5" });
};
const printRules = (client, bucket) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const result = yield client.send(new client_s3_1.GetBucketCorsCommand({ Bucket: bucket }));
        console.log("Quy tắc CORS hiện tại của bucket:");
        console.log(JSON.stringify(result.CORSRules || [], null, 2));
    }
    catch (error) {
        // AWS tra "NoSuchCORSConfiguration", B2 tra "NoSuchCorsConfiguration"
        const { name } = (error || {});
        if ((name || "").toLowerCase() === "nosuchcorsconfiguration") {
            console.log("Bucket chưa có quy tắc CORS nào (đặt qua S3 API).");
            return;
        }
        throw error;
    }
});
const printError = (error) => {
    const { name, message, $metadata } = (error || {});
    const status = $metadata === null || $metadata === void 0 ? void 0 : $metadata.httpStatusCode;
    console.error(`\nLỗi: ${name || "Error"}${status ? ` (HTTP ${status})` : ""}: ${message || error}`);
    if (name === "InvalidAccessKeyId" || name === "SignatureDoesNotMatch") {
        console.error("Key sai: kiểm tra lại keyID / applicationKey (PUBLIC_STORAGE_* hoặc B2_ADMIN_*).");
        return;
    }
    if (name === "AccessDenied" || status === 401 || status === 403) {
        console.error([
            "",
            "Key này không có quyền sửa cài đặt bucket (key chỉ cấp cho một bucket thường như vậy).",
            "Làm theo mục 0.1 của docs/PLAN-dang-tai-file-video.md:",
            "  1. Trên B2 tạo key mới loại \"All buckets\", quyền \"Read and Write\" (dùng xong thì xóa),",
            "     hoặc dùng Master Application Key.",
            "  2. Nhập tạm key đó trong terminal Git Bash (không ghi vào .env hay Vercel) rồi chạy lại:",
            "     read -rp \"B2 keyID: \" B2_ADMIN_KEY_ID; read -rsp \"B2 applicationKey: \" B2_ADMIN_KEY; echo",
            "     B2_ADMIN_KEY_ID=\"$B2_ADMIN_KEY_ID\" B2_ADMIN_KEY=\"$B2_ADMIN_KEY\" npx ts-node scripts/publicStorageCors.ts",
            "     unset B2_ADMIN_KEY_ID B2_ADMIN_KEY",
        ].join("\n"));
        return;
    }
    console.error("Nếu trước đây đã bật CORS ở giao diện web B2 (Bucket Settings → CORS Rules), chọn \"Do not share\" rồi chạy lại script.");
};
const main = () => __awaiter(void 0, void 0, void 0, function* () {
    const showOnly = process.argv.includes("--show");
    const { endpoint, region, bucket } = publicUpload_config_1.default.getStorageConfig();
    if (!endpoint || !region || !bucket) {
        console.error("Thiếu PUBLIC_STORAGE_ENDPOINT, PUBLIC_STORAGE_REGION hoặc PUBLIC_STORAGE_BUCKET trong .env");
        process.exitCode = 1;
        return;
    }
    const adminKeyId = (process.env.B2_ADMIN_KEY_ID || "").trim();
    const adminKey = (process.env.B2_ADMIN_KEY || "").trim();
    const useAdminKey = Boolean(adminKeyId && adminKey);
    const client = storage_service_1.default.createClient(useAdminKey ? { accessKeyId: adminKeyId, secretAccessKey: adminKey } : undefined);
    useContentMd5(client);
    console.log(`Bucket: ${bucket} (${endpoint})`);
    console.log(`Key: ${useAdminKey ? "B2_ADMIN_KEY_ID (key quản trị nhập tạm)" : "PUBLIC_STORAGE_ACCESS_KEY_ID trong .env"}`);
    if (!showOnly) {
        const rule = buildRule();
        yield client.send(new client_s3_1.PutBucketCorsCommand({
            Bucket: bucket,
            CORSConfiguration: { CORSRules: [rule] },
        }));
        console.log(`Đã đặt CORS cho ${rule.AllowedOrigins.length} origin: ${rule.AllowedOrigins.join(", ")}`);
    }
    yield printRules(client, bucket);
});
main().catch((error) => {
    printError(error);
    process.exitCode = 1;
});
