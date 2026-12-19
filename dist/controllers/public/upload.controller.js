"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const publicUpload_config_1 = __importDefault(require("../../configs/publicUpload.config"));
const storage_service_1 = __importDefault(require("../../services/public/storage.service"));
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
        console.error("Public upload config error:", error);
        return res.status(500).json({
            status: false,
            message: "Something went wrong.",
        });
    }
};
const uploadController = {
    getConfig,
};
exports.default = uploadController;
