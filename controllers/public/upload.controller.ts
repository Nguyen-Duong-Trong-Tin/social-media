import { Request, Response } from "express";

import publicUploadConfig from "../../configs/publicUpload.config";
import storageService from "../../services/public/storage.service";

// GET /v1/public/uploads/config
// Gioi han, dinh dang, danh sach mon / loai tai lieu / lop cho trang dang bai. Khong can database.
const getConfig = (_req: Request, res: Response) => {
  try {
    return res.status(200).json({
      status: true,
      message: "OK",
      data: {
        app: res.locals.publicApp as string,
        storageConfigured: storageService.isConfigured(),
        limits: publicUploadConfig.getLimitsMb(),
        formats: publicUploadConfig.getFormats(),
        subjects: publicUploadConfig.SUBJECTS,
        docTypes: publicUploadConfig.DOC_TYPES,
        grades: publicUploadConfig.GRADES,
        quotaMb: publicUploadConfig.getQuotaMb(),
        maxAttachments: publicUploadConfig.MAX_ATTACHMENTS,
        maxTags: publicUploadConfig.MAX_TAGS,
      },
    });
  } catch (error) {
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
export default uploadController;
