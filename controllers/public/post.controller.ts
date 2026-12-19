import { Request, Response } from "express";

import publicErrorHelper from "../../helpers/publicError.helper";
import postService from "../../services/public/post.service";
import { PublicUser } from "../../utils/publicToken.util";
import { PublicPostInput, PublicPostListQuery } from "../../validates/public/post.validate";

// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res: Response, label: string, error: unknown) => {
  const { status, message } = publicErrorHelper.toHttpError(error);
  if (status >= 500) {
    console.error(`Public post ${label} error:`, error);
  }
  return res.status(status).json({ status: false, message });
};

// POST /v1/public/posts
const create = async (_req: Request, res: Response) => {
  try {
    const data = await postService.create({
      app: res.locals.publicApp as string,
      user: res.locals.publicUser as PublicUser,
      input: res.locals.postInput as PublicPostInput,
    });

    return res.status(201).json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "create", error);
  }
};

// GET /v1/public/posts
const list = async (_req: Request, res: Response) => {
  try {
    const data = await postService.list({
      app: res.locals.publicApp as string,
      viewer: (res.locals.publicUser as PublicUser | undefined) || null,
      query: res.locals.postQuery as PublicPostListQuery,
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "list", error);
  }
};

// GET /v1/public/posts/:id
const detail = async (req: Request, res: Response) => {
  try {
    const data = await postService.detail({
      app: res.locals.publicApp as string,
      id: req.params.id,
      viewer: (res.locals.publicUser as PublicUser | undefined) || null,
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "detail", error);
  }
};

const postController = {
  create,
  list,
  detail,
};
export default postController;
