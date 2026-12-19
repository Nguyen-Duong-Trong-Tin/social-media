import { EPublicUploadPurpose } from "../enums/publicPost.enum";

// Cau hinh tinh nang dang tai lieu & video cua API public (docs/PLAN-dang-tai-file-video.md muc 3).
// Bien moi truong doc luc goi ham, khong doc luc import (giong utils/publicToken.util.ts).

const MB = 1024 * 1024;
// Kho chuan S3 chi nhan toi da 5 GB moi lan PUT
const MAX_SINGLE_UPLOAD_MB = 5 * 1024;

export interface PublicStorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface PublicOption<T = string> {
  value: T;
  label: string;
}

// Duoi tep -> MIME. Server tu quyet Content-Type theo duoi tep, khong tin trinh duyet.
const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
};

const DOCUMENT_FORMATS = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "jpg", "jpeg", "png", "webp"];
const FORMATS: Record<EPublicUploadPurpose, string[]> = {
  [EPublicUploadPurpose.document]: DOCUMENT_FORMATS,
  [EPublicUploadPurpose.video]: ["mp4", "webm"],
  [EPublicUploadPurpose.attachment]: DOCUMENT_FORMATS,
  [EPublicUploadPurpose.thumbnail]: ["jpg", "jpeg", "png", "webp"],
};

// value trung ten class CSS sub-* cua frontend
const SUBJECTS: PublicOption[] = [
  { value: "toan", label: "Toán" },
  { value: "ly", label: "Vật lí" },
  { value: "hoa", label: "Hóa học" },
  { value: "sinh", label: "Sinh học" },
  { value: "van", label: "Ngữ văn" },
  { value: "anh", label: "Tiếng Anh" },
  { value: "su", label: "Lịch sử" },
  { value: "dia", label: "Địa lí" },
  { value: "gdcd", label: "GDCD" },
  { value: "tin", label: "Tin học" },
  { value: "khac", label: "Khác" },
];

const DOC_TYPES: PublicOption[] = [
  { value: "de-thi", label: "Đề thi thử" },
  { value: "chuyen-de", label: "Chuyên đề" },
  { value: "ly-thuyet", label: "Tóm tắt lý thuyết" },
  { value: "so-do-tu-duy", label: "Sơ đồ tư duy" },
  { value: "khac", label: "Khác" },
];

const GRADES: PublicOption<number>[] = [10, 11, 12].map((grade) => ({
  value: grade,
  label: `Lớp ${grade}`,
}));

const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const MAX_ATTACHMENTS = 3;

// Thoi han URL ky (giay): tai len 2 gio, xem / phat 6 gio, tai xuong 10 phut
const URL_EXPIRES_IN = {
  upload: 2 * 60 * 60,
  view: 6 * 60 * 60,
  download: 10 * 60,
};

// Doc so tu bien moi truong; trong hoac sai thi dung mac dinh.
const readNumber = (name: string, fallback: number, allowZero: boolean): number => {
  const raw = (process.env[name] || "").trim();
  if (!raw) {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || (value === 0 && !allowZero)) {
    return fallback;
  }
  return value;
};

const getStorageConfig = (): PublicStorageConfig => ({
  endpoint: (process.env.PUBLIC_STORAGE_ENDPOINT || "").trim(),
  region: (process.env.PUBLIC_STORAGE_REGION || "").trim(),
  bucket: (process.env.PUBLIC_STORAGE_BUCKET || "").trim(),
  accessKeyId: (process.env.PUBLIC_STORAGE_ACCESS_KEY_ID || "").trim(),
  secretAccessKey: (process.env.PUBLIC_STORAGE_SECRET_ACCESS_KEY || "").trim(),
});

// Dung luong toi da cua 1 tep theo purpose (MB)
const getLimitsMb = (): Record<EPublicUploadPurpose, number> => {
  const documentMb = Math.min(
    readNumber("PUBLIC_UPLOAD_MAX_DOCUMENT_MB", 50, false),
    MAX_SINGLE_UPLOAD_MB,
  );
  const videoMb = Math.min(
    readNumber("PUBLIC_UPLOAD_MAX_VIDEO_MB", 500, false),
    MAX_SINGLE_UPLOAD_MB,
  );

  return {
    [EPublicUploadPurpose.document]: documentMb,
    [EPublicUploadPurpose.video]: videoMb,
    [EPublicUploadPurpose.attachment]: documentMb,
    [EPublicUploadPurpose.thumbnail]: 2,
  };
};

const getMaxBytes = (purpose: EPublicUploadPurpose): number =>
  Math.floor(getLimitsMb()[purpose] * MB);

// Han muc moi nguoi moi app (MB); null = khong gioi han (PUBLIC_UPLOAD_QUOTA_MB=0)
const getQuotaMb = (): number | null => {
  const mb = readNumber("PUBLIC_UPLOAD_QUOTA_MB", 1024, true);
  return mb === 0 ? null : mb;
};

const getQuotaBytes = (): number | null => {
  const mb = getQuotaMb();
  return mb === null ? null : Math.floor(mb * MB);
};

// Han muc tong cua ca kho, moi app dung chung 1 bucket. Mac dinh 9 GB: chua 1 GB duoi muc mien phi 10 GB cua B2.
// null = khong gioi han (PUBLIC_UPLOAD_TOTAL_QUOTA_MB=0)
const getTotalQuotaBytes = (): number | null => {
  const mb = readNumber("PUBLIC_UPLOAD_TOTAL_QUOTA_MB", 9216, true);
  return mb === 0 ? null : Math.floor(mb * MB);
};

// PUBLIC_UPLOAD_ALLOWED_EMAILS=a@gmail.com,@truong.edu.vn (muc bat dau bang @ = ca ten mien).
// De trong = ai dang nhap cung duoc dang.
const isEmailAllowed = (email: string): boolean => {
  const rules = (process.env.PUBLIC_UPLOAD_ALLOWED_EMAILS || "")
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (!rules.length) {
    return true;
  }

  const normalized = email.trim().toLowerCase();
  return rules.some((rule) =>
    rule.startsWith("@") ? normalized.endsWith(rule) : normalized === rule,
  );
};

// Duoi tep viet thuong, khong co dau cham ("Bai 1.PDF" -> "pdf"). Khong co duoi thi tra "".
const getExt = (fileName: string): string => {
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) {
    return "";
  }

  const ext = fileName.slice(dot + 1).toLowerCase();
  return /^[a-z0-9]{1,10}$/.test(ext) ? ext : "";
};

// Ban sao bang duoi tep theo purpose (de noi goi khong sua duoc bang goc)
const getFormats = (): Record<EPublicUploadPurpose, string[]> => {
  const formats = {} as Record<EPublicUploadPurpose, string[]>;
  for (const purpose of Object.values(EPublicUploadPurpose)) {
    formats[purpose] = [...FORMATS[purpose]];
  }
  return formats;
};

const isExtAllowed = (purpose: EPublicUploadPurpose, ext: string): boolean =>
  (FORMATS[purpose] || []).includes(ext);

const getMimeType = (ext: string): string | null => MIME_TYPES[ext] || null;

const getSubjectLabel = (value: string): string =>
  SUBJECTS.find((subject) => subject.value === value)?.label || "";

const getDocTypeLabel = (value: string): string =>
  DOC_TYPES.find((docType) => docType.value === value)?.label || "";

const publicUploadConfig = {
  SUBJECTS,
  DOC_TYPES,
  GRADES,
  MAX_TITLE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_TAGS,
  MAX_TAG_LENGTH,
  MAX_ATTACHMENTS,
  URL_EXPIRES_IN,
  getStorageConfig,
  getLimitsMb,
  getMaxBytes,
  getQuotaMb,
  getQuotaBytes,
  getTotalQuotaBytes,
  isEmailAllowed,
  getExt,
  getFormats,
  isExtAllowed,
  getMimeType,
  getSubjectLabel,
  getDocTypeLabel,
};
export default publicUploadConfig;
