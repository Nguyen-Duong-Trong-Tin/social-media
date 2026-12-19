"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Danh sach app (frontend khach hang) duoc dung tinh nang tai lieu & video cua API public.
// Moi frontend gui ten app trong header "X-App-Name"; du lieu cua moi app tach rieng.
// Them app moi bang bien moi truong PUBLIC_APPS (cach nhau bang dau phay), vd: PUBLIC_APPS=nhom-2,nhom-3
// Ten app khong phai co che bao mat: chi de tach du lieu, quyen sua / xoa van dua vao token Google.
const DEFAULT_APPS = ["kho-tai-lieu-static"];
// Chu thuong, so, dau gach ngang; dai 3-50 ky tu
const APP_NAME_PATTERN = /^[a-z0-9-]{3,50}$/;
const getAllowedApps = () => {
    const fromEnv = (process.env.PUBLIC_APPS || "")
        .split(",")
        .map((app) => app.trim().toLowerCase())
        .filter((app) => APP_NAME_PATTERN.test(app));
    return Array.from(new Set([...DEFAULT_APPS, ...fromEnv]));
};
const isAllowed = (app) => typeof app === "string" &&
    APP_NAME_PATTERN.test(app) &&
    getAllowedApps().includes(app);
const publicAppHelper = {
    getAllowedApps,
    isAllowed,
};
exports.default = publicAppHelper;
