"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Chuoi dung cho tim kiem cua API public: viet thuong, bo dau tieng Viet, gop khoang trang.
// "Sóng cơ – Đề thi" -> "song co – de thi"
const normalize = (text) => text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
// Thoat ky tu dac biet de dua chuoi nguoi dung go vao RegExp an toan
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const publicTextHelper = {
    normalize,
    escapeRegex,
};
exports.default = publicTextHelper;
