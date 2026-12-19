import { Request, Response } from "express";

import publicUploadConfig from "../../configs/publicUpload.config";
import { EPublicUploadPurpose } from "../../enums/publicPost.enum";
import publicErrorHelper from "../../helpers/publicError.helper";
import storageService from "../../services/public/storage.service";
import uploadService from "../../services/public/upload.service";
import { PublicUser } from "../../utils/publicToken.util";

// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res: Response, label: string, error: unknown) => {
  const { status, message } = publicErrorHelper.toHttpError(error);
  if (status >= 500) {
    console.error(`Public upload ${label} error:`, error);
  }
  return res.status(status).json({ status: false, message });
};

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
    return sendError(res, "config", error);
  }
};

// POST /v1/public/uploads/sign
const sign = async (req: Request, res: Response) => {
  try {
    const { purpose, fileName, size } = req.body as {
      purpose: EPublicUploadPurpose;
      fileName: string;
      size: number;
    };

    const data = await uploadService.sign({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
      purpose,
      fileName,
      size,
    });

    return res.status(200).json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "sign", error);
  }
};

// DELETE /v1/public/uploads
const cancel = async (req: Request, res: Response) => {
  try {
    const data = await uploadService.cancel({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
      key: (req.body.key as string).trim(),
    });

    return res.status(200).json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "cancel", error);
  }
};

// GET /v1/public/uploads/usage
const usage = async (_req: Request, res: Response) => {
  try {
    const data = await uploadService.usage({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
    });

    return res.status(200).json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "usage", error);
  }
};

const uploadController = {
  getConfig,
  sign,
  cancel,
  usage,
};
export default uploadController;
