import { NextFunction, Request, Response } from "express";

import { EPublicUploadPurpose } from "../../enums/publicPost.enum";

const MAX_FILE_NAME_LENGTH = 255;
const MAX_KEY_LENGTH = 1024;

const PURPOSES = Object.values(EPublicUploadPurpose) as string[];

const badRequest = (res: Response, message: string) =>
  res.status(400).json({ status: false, message });

// Body: { purpose: "document" | "video" | "attachment" | "thumbnail", fileName: string, size: number (byte) }
const sign = (req: Request, res: Response, next: NextFunction) => {
  const { purpose, fileName, size } = req.body || {};

  if (!PURPOSES.includes(purpose)) {
    return badRequest(res, `purpose must be one of: ${PURPOSES.join(", ")}`);
  }
  if (
    typeof fileName !== "string" ||
    !fileName.trim() ||
    fileName.length > MAX_FILE_NAME_LENGTH
  ) {
    return badRequest(res, `fileName must be 1-${MAX_FILE_NAME_LENGTH} characters`);
  }
  if (!Number.isInteger(size) || size <= 0) {
    return badRequest(res, "size must be a positive integer (bytes)");
  }

  return next();
};

// Body: { key: string }
const cancel = (req: Request, res: Response, next: NextFunction) => {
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
export default uploadValidate;
