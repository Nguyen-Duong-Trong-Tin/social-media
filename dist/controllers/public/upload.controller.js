"use strict";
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
const publicUpload_config_1 = __importDefault(require("../../configs/publicUpload.config"));
const publicError_helper_1 = __importDefault(require("../../helpers/publicError.helper"));
const storage_service_1 = __importDefault(require("../../services/public/storage.service"));
const upload_service_1 = __importDefault(require("../../services/public/upload.service"));
// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res, label, error) => {
    const { status, message } = publicError_helper_1.default.toHttpError(error);
    if (status >= 500) {
        console.error(`Public upload ${label} error:`, error);
    }
    return res.status(status).json({ status: false, message });
};
// GET /v1/public/uploads/config
// Gioi han, dinh dang, danh sach mon / loai tai lieu / lop cho trang dang bai. Khong can database.
const getConfig = (_req, res) => {
    try {
        return res.status(200).json({
            status: true,
            message: "OK",
            data: {
                app: res.locals.publicApp,
                storageConfigured: storage_service_1.default.isConfigured(),
                limits: publicUpload_config_1.default.getLimitsMb(),
                formats: publicUpload_config_1.default.getFormats(),
                subjects: publicUpload_config_1.default.SUBJECTS,
                docTypes: publicUpload_config_1.default.DOC_TYPES,
                grades: publicUpload_config_1.default.GRADES,
                quotaMb: publicUpload_config_1.default.getQuotaMb(),
                maxAttachments: publicUpload_config_1.default.MAX_ATTACHMENTS,
                maxTags: publicUpload_config_1.default.MAX_TAGS,
            },
        });
    }
    catch (error) {
        return sendError(res, "config", error);
    }
};
// POST /v1/public/uploads/sign
const sign = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { purpose, fileName, size } = req.body;
        const data = yield upload_service_1.default.sign({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
            purpose,
            fileName,
            size,
        });
        return res.status(200).json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "sign", error);
    }
});
// DELETE /v1/public/uploads
const cancel = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield upload_service_1.default.cancel({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
            key: req.body.key.trim(),
        });
        return res.status(200).json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "cancel", error);
    }
});
// GET /v1/public/uploads/usage
const usage = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield upload_service_1.default.usage({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
        });
        return res.status(200).json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "usage", error);
    }
});
const uploadController = {
    getConfig,
    sign,
    cancel,
    usage,
};
exports.default = uploadController;
