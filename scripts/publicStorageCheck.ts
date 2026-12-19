// Kiem chung kho B2 tren bucket that cho tinh nang tai lieu & video (docs/PLAN-dang-tai-file-video.md muc 3.4).
// Chay trong thu muc social-media, sau khi da dat CORS bang scripts/publicStorageCors.ts:
//   npx ts-node scripts/publicStorageCheck.ts
// Tao 1 tep thu duoi prefix _healthcheck/, in bang ✓/✗ cho 5 dong cua bang "Ket qua kiem chung B2",
// cuoi cung luon xoa tep thu, ke ca khi co buoc loi. Khong in khoa bi mat: URL ky chi in ten tham so.
// Script chay tay, index.ts khong import file nay.

import dotenv from "dotenv";
dotenv.config();

import crypto from "crypto";
import http from "http";
import https from "https";
import { ListObjectVersionsCommand } from "@aws-sdk/client-s3";

import publicUploadConfig from "../configs/publicUpload.config";
import storageService from "../services/public/storage.service";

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

interface RowResult {
  ok: boolean;
  detail: string;
}

interface HttpResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

const results: (RowResult | null)[] = ROWS.map(() => null);

// Gui request bang http/https cua Node (khong dung fetch) de tu dat Origin, Content-Length.
const send = (
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string | number>;
    body?: Buffer;
  } = {},
): Promise<HttpResult> =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const method = options.method || "GET";
    const request = (target.protocol === "http:" ? http : https).request(
      target,
      { method, headers: options.headers, timeout: TIMEOUT_MS },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("error", reject);
        response.on("end", () =>
          resolve({
            status: response.statusCode || 0,
            headers: response.headers,
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    request.on("timeout", () =>
      request.destroy(new Error(`hết thời gian chờ ${method} ${target.host}`)),
    );
    request.on("error", reject);
    request.end(options.body);
  });

const header = (result: HttpResult, name: string): string => {
  const value = result.headers[name.toLowerCase()];
  return Array.isArray(value) ? value.join(", ") : value || "";
};

// Ma loi S3 trong body XML (vd SignatureDoesNotMatch)
const errorCode = (result: HttpResult): string => {
  const code = /<Code>([^<]+)<\/Code>/.exec(result.body.toString("utf8"))?.[1];
  return code ? ` ${code}` : "";
};

const errorMessage = (error: unknown): string =>
  (error as { message?: string })?.message || String(error);

// Chay 1 dong kiem tra; loi (mang, kho...) thi ghi ✗ kem thong bao, khong dung ca script.
const check = async (index: number, run: () => Promise<RowResult>) => {
  try {
    results[index] = await run();
  } catch (error) {
    results[index] = { ok: false, detail: `lỗi: ${errorMessage(error)}` };
  }
};

// Xoa han tep thu (moi phien ban) roi kiem tra lai tren kho.
const cleanup = async (key: string) => {
  try {
    const { failed } = await storageService.deleteObjects([key]);
    if (failed.length) {
      console.log(`✗ Chưa xóa được tệp thử ${key}: hãy xóa tay trên B2 (Browse Files).`);
      return;
    }

    const { bucket } = publicUploadConfig.getStorageConfig();
    const listed = await storageService
      .createClient()
      .send(new ListObjectVersionsCommand({ Bucket: bucket, Prefix: key }));
    const left = [...(listed.Versions || []), ...(listed.DeleteMarkers || [])].filter(
      (item) => item.Key === key,
    ).length;

    console.log(
      left === 0
        ? "✓ Đã xóa hẳn tệp thử, trên kho không còn phiên bản nào."
        : `✗ Tệp thử còn ${left} phiên bản trên kho (bị ẩn nhưng vẫn tính dung lượng): báo lại cho AI.`,
    );
  } catch (error) {
    console.log(`? Không kiểm tra được việc xóa tệp thử ${key}: ${errorMessage(error)}`);
  }
};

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

const main = async () => {
  if (!storageService.isConfigured()) {
    console.error("Thiếu biến PUBLIC_STORAGE_* trong .env (xem mục 3.7 của PLAN).");
    process.exitCode = 1;
    return;
  }

  const { endpoint, bucket } = publicUploadConfig.getStorageConfig();
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const key = `_healthcheck/${day}-${crypto.randomBytes(5).toString("hex")}/kiem-tra.txt`;
  const content = Buffer.from(`kho-tai-lieu-static healthcheck ${new Date().toISOString()}\n`);
  console.log(`Bucket ${bucket} (${endpoint}), tệp thử ${key} (${content.length} byte)\n`);

  try {
    const upload = await storageService.createUploadUrl({
      key,
      contentType: CONTENT_TYPE,
      contentLength: content.length,
      expiresIn: URL_EXPIRES_IN,
    });

    await check(0, async () => {
      const result = await send(upload.url, {
        method: "OPTIONS",
        headers: {
          Origin: ORIGIN,
          "Access-Control-Request-Method": "PUT",
          "Access-Control-Request-Headers": "content-type",
        },
      });
      const allowOrigin = header(result, "access-control-allow-origin");
      const ok =
        result.status >= 200 &&
        result.status < 300 &&
        (allowOrigin === ORIGIN || allowOrigin === "*");

      return {
        ok,
        detail:
          `HTTP ${result.status}, allow-origin: ${allowOrigin || "(không có)"}, ` +
          `allow-methods: ${header(result, "access-control-allow-methods") || "(không có)"}, ` +
          `allow-headers: ${header(result, "access-control-allow-headers") || "(không có)"}` +
          (ok ? "" : ". Chạy scripts/publicStorageCors.ts trước"),
      };
    });

    await check(1, async () => {
      const params = Array.from(new URL(upload.url).searchParams.keys());
      const checksumParams = params.filter((param) =>
        /^x-amz-(checksum-|sdk-checksum-algorithm)/i.test(param),
      );

      return checksumParams.length
        ? { ok: false, detail: `có ${checksumParams.join(", ")}` }
        : { ok: true, detail: `tham số: ${params.join(", ")}` };
    });

    let uploaded = false;
    await check(2, async () => {
      const put = await send(upload.url, {
        method: "PUT",
        headers: { ...upload.headers, "Content-Length": content.length, Origin: ORIGIN },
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
      const wrong = await send(upload.url, {
        method: "PUT",
        headers: { ...upload.headers, "Content-Length": bigger.length },
        body: bigger,
      });

      return {
        ok: wrong.status === 403,
        detail:
          `PUT đúng ${content.length} byte: HTTP 200 (allow-origin: ${header(put, "access-control-allow-origin") || "(không có)"}, ` +
          `expose: ${header(put, "access-control-expose-headers") || "(không có)"}); ` +
          `PUT ${bigger.length} byte: HTTP ${wrong.status}${errorCode(wrong)}`,
      };
    });

    if (!uploaded) {
      results[3] = { ok: false, detail: "bỏ qua: chưa tải được tệp thử lên" };
      results[4] = { ok: false, detail: "bỏ qua: chưa tải được tệp thử lên" };
    } else {
      await checkDownload(key);
    }
  } catch (error) {
    console.error(`Lỗi: ${errorMessage(error)}`);
  } finally {
    await cleanup(key);
  }

  printTable();
};

// Dong 4 va 5: GET tep thu bang URL tai xuong (Content-Disposition) va URL xem (Range).
const checkDownload = async (key: string) => {
  await check(3, async () => {
    const url = await storageService.createDownloadUrl({
      key,
      fileName: DOWNLOAD_NAME,
      expiresIn: URL_EXPIRES_IN,
    });
    const signed = new URL(url).searchParams.get("response-content-disposition") || "";
    const result = await send(url, { headers: { Origin: ORIGIN } });
    const disposition = header(result, "content-disposition");

    return {
      ok: result.status === 200 && /^attachment/i.test(disposition),
      detail:
        `HTTP ${result.status}, Content-Disposition: ${disposition || "(không có)"}` +
        (disposition && disposition === signed ? " (khớp giá trị đã ký)" : "") +
        `, allow-origin cho GET: ${header(result, "access-control-allow-origin") || "(không có)"}`,
    };
  });

  await check(4, async () => {
    const url = await storageService.createViewUrl({
      key,
      fileName: "kiem-tra.txt",
      expiresIn: URL_EXPIRES_IN,
    });
    const result = await send(url, { headers: { Range: "bytes=0-9" } });

    return {
      ok: result.status === 206,
      detail: `HTTP ${result.status}, Content-Range: ${header(result, "content-range") || "(không có)"}, nhận ${result.body.length} byte`,
    };
  });
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
