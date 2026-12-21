import { Request, Response } from "express";

import publicErrorHelper from "../../helpers/publicError.helper";
import chatService from "../../services/public/chat.service";
import { PublicUser } from "../../utils/publicToken.util";
import {
  PublicChatMessagesQuery,
  PublicChatSendInput,
} from "../../validates/public/chat.validate";

// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res: Response, label: string, error: unknown) => {
  const { status, message } = publicErrorHelper.toHttpError(error);
  if (status >= 500) {
    console.error(`Public chat ${label} error:`, error);
  }
  return res.status(status).json({ status: false, message });
};

const viewer = (res: Response) => (res.locals.publicUser as PublicUser | undefined) || null;

// GET /v1/public/chat/posts/:postId/messages
const messages = async (req: Request, res: Response) => {
  try {
    const data = await chatService.messages({
      app: res.locals.publicApp as string,
      postId: req.params.postId,
      viewer: viewer(res),
      query: res.locals.chatQuery as PublicChatMessagesQuery,
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "messages", error);
  }
};

// POST /v1/public/chat/posts/:postId/messages
const send = async (req: Request, res: Response) => {
  try {
    const data = await chatService.send({
      app: res.locals.publicApp as string,
      postId: req.params.postId,
      user: res.locals.publicUser as PublicUser,
      input: res.locals.chatInput as PublicChatSendInput,
    });

    return res.status(201).json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "send", error);
  }
};

// DELETE /v1/public/chat/messages/:id
const remove = async (req: Request, res: Response) => {
  try {
    const data = await chatService.remove({
      app: res.locals.publicApp as string,
      messageId: req.params.id,
      user: res.locals.publicUser as PublicUser,
    });

    return res.json({ status: true, message: "OK", data });
  } catch (error) {
    return sendError(res, "delete", error);
  }
};

const chatController = {
  messages,
  send,
  remove,
};
export default chatController;
