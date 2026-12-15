// Danh sach frontend duoc phep nhan token sau khi dang nhap Google qua API public.
// Them frontend moi bang bien moi truong PUBLIC_REDIRECT_ORIGINS (cach nhau bang dau phay),
// vd: PUBLIC_REDIRECT_ORIGINS=https://abc.vercel.app,https://xyz.netlify.app
// Dat PUBLIC_REDIRECT_ORIGINS=* de cho phep moi trang (chi nen dung khi demo).
const DEFAULT_ORIGINS = ["https://kho-tai-lieu-static.vercel.app"];
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

const normalizeOrigin = (origin: string) => origin.trim().replace(/\/+$/, "");

const getAllowedOrigins = (): string[] => {
  const fromEnv = (process.env.PUBLIC_REDIRECT_ORIGINS || "")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

  return [...DEFAULT_ORIGINS, ...fromEnv];
};

const isAllowed = (redirect: unknown): redirect is string => {
  if (typeof redirect !== "string" || !redirect) {
    return false;
  }

  let url: URL;
  try {
    url = new URL(redirect);
  } catch {
    return false;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return false;
  }

  if (LOCAL_HOSTS.includes(url.hostname)) {
    return true;
  }

  const allowed = getAllowedOrigins();
  return allowed.includes("*") || allowed.includes(url.origin);
};

// Dua ket qua vao phan "#..." cua URL de token khong bi gui len server/log cua frontend.
const withHashParams = (redirect: string, params: Record<string, string>) => {
  const url = new URL(redirect);
  url.hash = new URLSearchParams(params).toString();
  return url.toString();
};

const publicRedirectHelper = {
  isAllowed,
  withHashParams,
};
export default publicRedirectHelper;
