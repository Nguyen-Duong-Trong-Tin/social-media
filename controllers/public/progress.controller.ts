import { Request, Response } from "express";

import publicErrorHelper from "../../helpers/publicError.helper";
import progressService from "../../services/public/progress.service";
import { PublicUser } from "../../utils/publicToken.util";
import {
  PublicProgressEntry,
  PublicProgressListQuery,
} from "../../validates/public/progress.validate";

// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res: Response, label: string, error: unknown) => {
  const { status, message } = publicErrorHelper.toHttpError(error);
  if (status >= 500) {
    console.error(`Public progress ${label} error:`, error);
  }
  return res.status(status).json({ status: false, message });
};

// PUT /v1/public/progress
const save = async (_req: Request, res: Response) => {
  try {
    const data = await progressService.save({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
      entries: res.locals.progressEntries as PublicProgressEntry[],
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "save", error);
  }
};

// GET /v1/public/progress
const list = async (_req: Request, res: Response) => {
  try {
    const data = await progressService.list({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
      query: res.locals.progressQuery as PublicProgressListQuery,
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "list", error);
  }
};

// DELETE /v1/public/progress/:postId
const removeOne = async (req: Request, res: Response) => {
  try {
    const data = await progressService.removeOne({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
      postId: req.params.postId,
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "delete", error);
  }
};

// DELETE /v1/public/progress
const removeAll = async (_req: Request, res: Response) => {
  try {
    const data = await progressService.removeAll({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "clear", error);
  }
};

const progressController = {
  save,
  list,
  removeOne,
  removeAll,
};
export default progressController;
