"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const publicPost_enum_1 = require("../../enums/publicPost.enum");
const MAX_FILE_NAME_LENGTH = 255;
const MAX_KEY_LENGTH = 1024;
const PURPOSES = Object.values(publicPost_enum_1.EPublicUploadPurpose);
const badRequest = (res, message) => res.status(400).json({ status: false, message });
// Body: { purpose: "document" | "video" | "attachment" | "thumbnail", fileName: string, size: number (byte) }
const sign = (req, res, next) => {
    const { purpose, fileName, size } = req.body || {};
    if (!PURPOSES.includes(purpose)) {
        return badRequest(res, `purpose must be one of: ${PURPOSES.join(", ")}`);
    }
    if (typeof fileName !== "string" ||
        !fileName.trim() ||
        fileName.length > MAX_FILE_NAME_LENGTH) {
        return badRequest(res, `fileName must be 1-${MAX_FILE_NAME_LENGTH} characters`);
    }
    if (!Number.isInteger(size) || size <= 0) {
        return badRequest(res, "size must be a positive integer (bytes)");
    }
    return next();
};
// Body: { key: string }
const cancel = (req, res, next) => {
    const { key } = req.body || {};
    if (typeof key !== "string" || !key.trim() || key.length > MAX_KEY_LENGTH) {
        return badRequest(res, "key is required");
    }
    return next();
};
const uploadValidate = {
    sign,
    cancel,
};
exports.default = uploadValidate;
