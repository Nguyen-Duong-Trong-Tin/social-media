import crypto from "crypto";

import publicUploadConfig from "../../configs/publicUpload.config";
import { EPublicUploadPurpose, EPublicUploadStatus } from "../../enums/publicPost.enum";
import { PublicHttpError } from "../../helpers/publicError.helper";
import PublicUploadModel from "../../models/publicUpload.model";
import { PublicUser } from "../../utils/publicToken.util";
import storageService from "./storage.service";

const MB = 1024 * 1024;
const RANDOM_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";

// Tep pending va used tinh vao dung luong; deleted thi khong.
const ACTIVE_STATUSES = [EPublicUploadStatus.pending, EPublicUploadStatus.used];

const formatMb = (bytes: number): string => `${Math.round((bytes / MB) * 10) / 10} MB`;

const randomString = (length: number): string =>
  Array.from({ length }, () => RANDOM_CHARS[crypto.randomInt(RANDOM_CHARS.length)]).join("");

// Ten tep goc: bo duong dan, ky tu dieu khien, khoang trang thua
const cleanFileName = (fileName: string): string =>
  fileName
    .split(/[\\/]/)
    .pop()!
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .normalize("NFC");

// Key: <app>/<purpose>/<yyyyMMdd>-<10 ky tu ngau nhien>/<ten-tep-bo-dau>.<duoi> (muc 3.4).
// Khong dua ownerId vao key: key nam trong URL ky ma nguoi xem thay duoc.
const createKey = (app: string, purpose: EPublicUploadPurpose, fileName: string): string => {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `${app}/${purpose}/${day}-${randomString(10)}/${storageService.toAsciiFileName(fileName)}`;
};

// Tong size cac tep dang tinh dung luong; khong truyen app/ownerId = ca kho (moi app dung chung 1 bucket).
const sumSize = async (filter: { app?: string; ownerId?: string } = {}): Promise<number> => {
  const [result] = await PublicUploadModel.aggregate<{ total: number }>([
    { $match: { ...filter, status: { $in: ACTIVE_STATUSES } } },
    { $group: { _id: null, total: { $sum: "$size" } } },
  ]);
  return result?.total || 0;
};

const getUsedBytes = (app: string, ownerId: string): Promise<number> => sumSize({ app, ownerId });

// Moc xoa lai tep da xoa: sau khi URL tai len (ky luc xin URL) chac chan het han, chua them 5 phut.
const getCleanAfter = (): Date =>
  new Date(Date.now() + (publicUploadConfig.URL_EXPIRES_IN.upload + 5 * 60) * 1000);

// Danh dau cac tep la deleted va hen xoa lai tren kho (xem cleanAfter trong model).
const markDeleted = (filter: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  PublicUploadModel.updateMany(filter, {
    ...extra,
    status: EPublicUploadStatus.deleted,
    cleanAfter: getCleanAfter(),
  });

const PURGE_BATCH = 10;

// Xoa lai tren kho cac tep deleted da toi moc cleanAfter (moi app). Goi moi lan xin URL tai len,
// vi chi luc do kho moi tang dung luong. Loi thi chi ghi log, lan sau thu lai.
const purgeDeleted = async (): Promise<void> => {
  try {
    const uploads = await PublicUploadModel.find({
      status: EPublicUploadStatus.deleted,
      cleanAfter: { $lte: new Date() },
    })
      .sort({ cleanAfter: 1 })
      .limit(PURGE_BATCH)
      .select({ key: 1 })
      .lean();
    if (!uploads.length) {
      return;
    }

    const { deleted } = await storageService.deleteObjects(uploads.map((upload) => upload.key));
    if (deleted.length) {
      await PublicUploadModel.updateMany(
        { key: { $in: deleted }, status: EPublicUploadStatus.deleted },
        { cleanAfter: null },
      );
    }
  } catch (error) {
    console.error("Public upload purge error:", error);
  }
};

// POST /uploads/sign: kiem tra quyen, dinh dang, dung luong, han muc; ghi publicUploads (pending); ky URL PUT.
const sign = async ({
  app,
  user,
  purpose,
  fileName,
  size,
}: {
  app: string;
  user: PublicUser;
  purpose: EPublicUploadPurpose;
  fileName: string;
  size: number;
}) => {
  if (!storageService.isConfigured()) {
    throw new PublicHttpError(503, "File storage is not configured");
  }

  if (!publicUploadConfig.isEmailAllowed(user.email)) {
    throw new PublicHttpError(403, "Your account is not allowed to upload files");
  }

  const name = cleanFileName(fileName);
  const ext = publicUploadConfig.getExt(name);
  if (!publicUploadConfig.isExtAllowed(purpose, ext)) {
    const allowed = publicUploadConfig.getFormats()[purpose].join(", ");
    throw new PublicHttpError(400, `File type is not allowed for ${purpose}. Allowed: ${allowed}`);
  }

  const maxBytes = publicUploadConfig.getMaxBytes(purpose);
  if (size > maxBytes) {
    throw new PublicHttpError(413, `File is too large: maximum ${formatMb(maxBytes)} for ${purpose}`);
  }

  await purgeDeleted();

  const key = createKey(app, purpose, name);
  const mimeType = publicUploadConfig.getMimeType(ext) as string;
  const expiresIn = publicUploadConfig.URL_EXPIRES_IN.upload;

  // Ghi ban ghi truoc roi moi cong dung luong (da gom tep nay): nhieu request gui cung luc thi
  // request cong sau luon thay ban ghi cua request truoc, nen khong cung lot qua han muc.
  const record = await PublicUploadModel.create({
    app,
    ownerId: user.id,
    purpose,
    key,
    name,
    size,
    mimeType,
    ext,
    status: EPublicUploadStatus.pending,
    postId: null,
  });

  try {
    const quotaBytes = publicUploadConfig.getQuotaBytes();
    if (quotaBytes !== null) {
      const usedBytes = await getUsedBytes(app, user.id);
      if (usedBytes > quotaBytes) {
        throw new PublicHttpError(
          413,
          `Upload quota exceeded: used ${formatMb(usedBytes - size)} of ${formatMb(quotaBytes)}`,
        );
      }
    }

    const totalQuotaBytes = publicUploadConfig.getTotalQuotaBytes();
    if (totalQuotaBytes !== null && (await sumSize()) > totalQuotaBytes) {
      throw new PublicHttpError(413, "Storage is full, please contact the administrator");
    }

    // Ky kem Content-Length: B2 tu choi (403) tep khac dung luong da khai (bang kiem chung muc 3.4)
    const upload = await storageService.createUploadUrl({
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
  } catch (error) {
    // Chua tra URL nen chua co tep nao: xoa ban ghi de khong tinh dung luong
    await PublicUploadModel.deleteOne({ _id: record._id }).catch(() => undefined);
    throw error;
  }
};

// DELETE /uploads: huy tep da tai len nhung chua dang (nut X, Huy).
// Doi pending -> deleted truoc (co dieu kien), de tep khong bi xoa trong luc dang duoc dung de tao bai.
const cancel = async ({ app, user, key }: { app: string; user: PublicUser; key: string }) => {
  if (!storageService.isConfigured()) {
    throw new PublicHttpError(503, "File storage is not configured");
  }

  const upload = await PublicUploadModel.findOneAndUpdate(
    { app, ownerId: user.id, key, status: EPublicUploadStatus.pending },
    { status: EPublicUploadStatus.deleted, cleanAfter: getCleanAfter() },
    { new: true },
  );

  if (!upload) {
    const existing = await PublicUploadModel.findOne({ app, ownerId: user.id, key }).lean();
    if (existing?.status === EPublicUploadStatus.used) {
      throw new PublicHttpError(409, "File is already used by a post");
    }
    throw new PublicHttpError(404, "File not found");
  }

  const { failed } = await storageService.deleteObjects([key]);
  if (failed.length) {
    // Tra lai pending de nguoi dung bam huy lai
    await PublicUploadModel.updateOne(
      { _id: upload._id, status: EPublicUploadStatus.deleted },
      { status: EPublicUploadStatus.pending, cleanAfter: null },
    );
    throw new PublicHttpError(503, "File storage is unavailable, please try again later");
  }

  return { key };
};

// GET /uploads/usage
const usage = async ({ app, user }: { app: string; user: PublicUser }) => ({
  usedBytes: await getUsedBytes(app, user.id),
  quotaBytes: publicUploadConfig.getQuotaBytes(),
});

const uploadService = {
  getUsedBytes,
  markDeleted,
  purgeDeleted,
  sign,
  cancel,
  usage,
};
export default uploadService;
