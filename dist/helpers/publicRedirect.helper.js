"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Danh sach frontend duoc phep nhan token sau khi dang nhap Google qua API public.
// Them frontend moi bang bien moi truong PUBLIC_REDIRECT_ORIGINS (cach nhau bang dau phay),
// vd: PUBLIC_REDIRECT_ORIGINS=https://abc.vercel.app,https://xyz.netlify.app
// Dat PUBLIC_REDIRECT_ORIGINS=* de cho phep moi trang (chi nen dung khi demo).
const DEFAULT_ORIGINS = ["https://kho-tai-lieu-static.vercel.app"];
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
const normalizeOrigin = (origin) => origin.trim().replace(/\/+$/, "");
const getAllowedOrigins = () => {
    const fromEnv = (process.env.PUBLIC_REDIRECT_ORIGINS || "")
        .split(",")
        .map(normalizeOrigin)
        .filter(Boolean);
    return [...DEFAULT_ORIGINS, ...fromEnv];
};
const isAllowed = (redirect) => {
    if (typeof redirect !== "string" || !redirect) {
        return false;
    }
    let url;
    try {
        url = new URL(redirect);
    }
    catch (_a) {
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
const withHashParams = (redirect, params) => {
    const url = new URL(redirect);
    url.hash = new URLSearchParams(params).toString();
    return url.toString();
};
const publicRedirectHelper = {
    isAllowed,
    withHashParams,
};
exports.default = publicRedirectHelper;
