"use strict";
// Kiem chung kho B2 tren bucket that cho tinh nang tai lieu & video (docs/PLAN-dang-tai-file-video.md muc 3.4).
// Chay trong thu muc social-media, sau khi da dat CORS bang scripts/publicStorageCors.ts:
//   npx ts-node scripts/publicStorageCheck.ts
// Tao 1 tep thu duoi prefix _healthcheck/, in bang ✓/✗ cho 5 dong cua bang "Ket qua kiem chung B2",
// cuoi cung luon xoa tep thu, ke ca khi co buoc loi. Khong in khoa bi mat: URL ky chi in ten tham so.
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
const http_1 = __importDefault(require("http"));
const https_1 = __importDefault(require("https"));
const client_s3_1 = require("@aws-sdk/client-s3");
const publicUpload_config_1 = __importDefault(require("../configs/publicUpload.config"));
const storage_service_1 = __importDefault(require("../services/public/storage.service"));
const ORIGIN = "http://localhost:8080";
const DOWNLOAD_NAME = "Đề thi thử.pdf";
const CONTENT_TYPE = "text/plain";
const URL_EXPIRES_IN = 10 * 60;
const TIMEOUT_MS = 20000;
// Dung y nguyen cac dong cua bang trong PLAN de dan lai duoc ngay
const ROWS = [
    "Preflight CORS cho PUT từ `http://localhost:8080` được chấp nhận",
    "URL ký không chứa tham số checksum",
    "PUT sai dung lượng đã ký bị từ chối (403)",
    "`response-content-disposition` có tác dụng",
    "GET có header `Range` trả 206 (tua video)",
];
const results = ROWS.map(() => null);
// Gui request bang http/https cua Node (khong dung fetch) de tu dat Origin, Content-Length.
const send = (url, options = {}) => new Promise((resolve, reject) => {
    const target = new URL(url);
    const method = options.method || "GET";
    const request = (target.protocol === "http:" ? http_1.default : https_1.default).request(target, { method, headers: options.headers, timeout: TIMEOUT_MS }, (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("error", reject);
        response.on("end", () => resolve({
            status: response.statusCode || 0,
            headers: response.headers,
            body: Buffer.concat(chunks),
        }));
    });
    request.on("timeout", () => request.destroy(new Error(`hết thời gian chờ ${method} ${target.host}`)));
    request.on("error", reject);
    request.end(options.body);
});
const header = (result, name) => {
    const value = result.headers[name.toLowerCase()];
    return Array.isArray(value) ? value.join(", ") : value || "";
};
// Ma loi S3 trong body XML (vd SignatureDoesNotMatch)
const errorCode = (result) => {
    var _a;
    const code = (_a = /<Code>([^<]+)<\/Code>/.exec(result.body.toString("utf8"))) === null || _a === void 0 ? void 0 : _a[1];
    return code ? ` ${code}` : "";
};
const errorMessage = (error) => (error === null || error === void 0 ? void 0 : error.message) || String(error);
// Chay 1 dong kiem tra; loi (mang, kho...) thi ghi ✗ kem thong bao, khong dung ca script.
const check = (index, run) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        results[index] = yield run();
    }
    catch (error) {
        results[index] = { ok: false, detail: `lỗi: ${errorMessage(error)}` };
    }
});
// Xoa han tep thu (moi phien ban) roi kiem tra lai tren kho.
const cleanup = (key) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { failed } = yield storage_service_1.default.deleteObjects([key]);
        if (failed.length) {
            console.log(`✗ Chưa xóa được tệp thử ${key}: hãy xóa tay trên B2 (Browse Files).`);
            return;
        }
        const { bucket } = publicUpload_config_1.default.getStorageConfig();
        const listed = yield storage_service_1.default
            .createClient()
            .send(new client_s3_1.ListObjectVersionsCommand({ Bucket: bucket, Prefix: key }));
        const left = [...(listed.Versions || []), ...(listed.DeleteMarkers || [])].filter((item) => item.Key === key).length;
        console.log(left === 0
            ? "✓ Đã xóa hẳn tệp thử, trên kho không còn phiên bản nào."
            : `✗ Tệp thử còn ${left} phiên bản trên kho (bị ẩn nhưng vẫn tính dung lượng): báo lại cho AI.`);
    }
    catch (error) {
        console.log(`? Không kiểm tra được việc xóa tệp thử ${key}: ${errorMessage(error)}`);
    }
});
const printTable = () => {
    console.log("\nKết quả kiểm chứng B2 (dán nguyên bảng này cho AI để điền mục 3.4 của PLAN):\n");
    console.log("| Kiểm tra | Kết quả |");
    console.log("|---|---|");
    ROWS.forEach((label, index) => {
        const result = results[index];
        const cell = result ? `${result.ok ? "✓" : "✗"} ${result.detail}` : "✗ chưa chạy được";
        console.log(`| ${label} | ${cell.replace(/\|/g, "/").replace(/\s+/g, " ")} |`);
    });
};
const main = () => __awaiter(void 0, void 0, void 0, function* () {
    if (!storage_service_1.default.isConfigured()) {
        console.error("Thiếu biến PUBLIC_STORAGE_* trong .env (xem mục 3.7 của PLAN).");
        process.exitCode = 1;
        return;
    }
    const { endpoint, bucket } = publicUpload_config_1.default.getStorageConfig();
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const key = `_healthcheck/${day}-${crypto_1.default.randomBytes(5).toString("hex")}/kiem-tra.txt`;
    const content = Buffer.from(`kho-tai-lieu-static healthcheck ${new Date().toISOString()}\n`);
    console.log(`Bucket ${bucket} (${endpoint}), tệp thử ${key} (${content.length} byte)\n`);
    try {
        const upload = yield storage_service_1.default.createUploadUrl({
            key,
            contentType: CONTENT_TYPE,
            contentLength: content.length,
            expiresIn: URL_EXPIRES_IN,
        });
        yield check(0, () => __awaiter(void 0, void 0, void 0, function* () {
            const result = yield send(upload.url, {
                method: "OPTIONS",
                headers: {
                    Origin: ORIGIN,
                    "Access-Control-Request-Method": "PUT",
                    "Access-Control-Request-Headers": "content-type",
                },
            });
            const allowOrigin = header(result, "access-control-allow-origin");
            const ok = result.status >= 200 &&
                result.status < 300 &&
                (allowOrigin === ORIGIN || allowOrigin === "*");
            return {
                ok,
                detail: `HTTP ${result.status}, allow-origin: ${allowOrigin || "(không có)"}, ` +
                    `allow-methods: ${header(result, "access-control-allow-methods") || "(không có)"}, ` +
                    `allow-headers: ${header(result, "access-control-allow-headers") || "(không có)"}` +
                    (ok ? "" : ". Chạy scripts/publicStorageCors.ts trước"),
            };
        }));
        yield check(1, () => __awaiter(void 0, void 0, void 0, function* () {
            const params = Array.from(new URL(upload.url).searchParams.keys());
            const checksumParams = params.filter((param) => /^x-amz-(checksum-|sdk-checksum-algorithm)/i.test(param));
            return checksumParams.length
                ? { ok: false, detail: `có ${checksumParams.join(", ")}` }
                : { ok: true, detail: `tham số: ${params.join(", ")}` };
        }));
        let uploaded = false;
        yield check(2, () => __awaiter(void 0, void 0, void 0, function* () {
            const put = yield send(upload.url, {
                method: "PUT",
                headers: Object.assign(Object.assign({}, upload.headers), { "Content-Length": content.length, Origin: ORIGIN }),
                body: content,
            });
            if (put.status !== 200) {
                return {
                    ok: false,
                    detail: `PUT đúng dung lượng cũng lỗi: HTTP ${put.status}${errorCode(put)}`,
                };
            }
            uploaded = true;
            const bigger = Buffer.concat([content, Buffer.from("x")]);
            const wrong = yield send(upload.url, {
                method: "PUT",
                headers: Object.assign(Object.assign({}, upload.headers), { "Content-Length": bigger.length }),
                body: bigger,
            });
            return {
                ok: wrong.status === 403,
                detail: `PUT đúng ${content.length} byte: HTTP 200 (allow-origin: ${header(put, "access-control-allow-origin") || "(không có)"}, ` +
                    `expose: ${header(put, "access-control-expose-headers") || "(không có)"}); ` +
                    `PUT ${bigger.length} byte: HTTP ${wrong.status}${errorCode(wrong)}`,
            };
        }));
        if (!uploaded) {
            results[3] = { ok: false, detail: "bỏ qua: chưa tải được tệp thử lên" };
            results[4] = { ok: false, detail: "bỏ qua: chưa tải được tệp thử lên" };
        }
        else {
            yield checkDownload(key);
        }
    }
    catch (error) {
        console.error(`Lỗi: ${errorMessage(error)}`);
    }
    finally {
        yield cleanup(key);
    }
    printTable();
});
// Dong 4 va 5: GET tep thu bang URL tai xuong (Content-Disposition) va URL xem (Range).
const checkDownload = (key) => __awaiter(void 0, void 0, void 0, function* () {
    yield check(3, () => __awaiter(void 0, void 0, void 0, function* () {
        const url = yield storage_service_1.default.createDownloadUrl({
            key,
            fileName: DOWNLOAD_NAME,
            expiresIn: URL_EXPIRES_IN,
        });
        const signed = new URL(url).searchParams.get("response-content-disposition") || "";
        const result = yield send(url, { headers: { Origin: ORIGIN } });
        const disposition = header(result, "content-disposition");
        return {
            ok: result.status === 200 && /^attachment/i.test(disposition),
            detail: `HTTP ${result.status}, Content-Disposition: ${disposition || "(không có)"}` +
                (disposition && disposition === signed ? " (khớp giá trị đã ký)" : "") +
                `, allow-origin cho GET: ${header(result, "access-control-allow-origin") || "(không có)"}`,
        };
    }));
    yield check(4, () => __awaiter(void 0, void 0, void 0, function* () {
        const url = yield storage_service_1.default.createViewUrl({
            key,
            fileName: "kiem-tra.txt",
            expiresIn: URL_EXPIRES_IN,
        });
        const result = yield send(url, { headers: { Range: "bytes=0-9" } });
        return {
            ok: result.status === 206,
            detail: `HTTP ${result.status}, Content-Range: ${header(result, "content-range") || "(không có)"}, nhận ${result.body.length} byte`,
        };
    }));
});
main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
