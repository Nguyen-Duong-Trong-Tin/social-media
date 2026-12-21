import { Request, Response } from "express";

import publicErrorHelper from "../../helpers/publicError.helper";
import chatService from "../../services/public/chat.service";
import { PublicUser } from "../../utils/publicToken.util";
import {
  PublicChatInboxQuery,
  PublicChatMembershipInput,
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

// Bo khung chung: goi service, tra { status, message, data }; loi qua sendError
const handle =
  (label: string, run: (req: Request, res: Response) => Promise<unknown>) =>
  async (req: Request, res: Response) => {
    try {
      const data = await run(req, res);
      return res.json({ status: true, message: "OK", data });
    } catch (error) {
      return sendError(res, label, error);
    }
  };

const app = (res: Response) => res.locals.publicApp as string;
const user = (res: Response) => res.locals.publicUser as PublicUser;

// PUT /v1/public/chat/messages/:id/reactions
const react = handle("reaction", (req, res) => {
  const { emoji, on } = res.locals.chatReaction as { emoji: string; on: boolean };
  return chatService.react({ app: app(res), messageId: req.params.id, user: user(res), emoji, on });
});

// PUT /v1/public/chat/messages/:id/pin
const pin = handle("pin", (req, res) =>
  chatService.pin({
    app: app(res),
    messageId: req.params.id,
    user: user(res),
    pinned: res.locals.chatFlag as boolean,
  }),
);

// PUT /v1/public/chat/messages/:id/block-author
const blockAuthor = handle("block", (req, res) =>
  chatService.blockAuthor({
    app: app(res),
    messageId: req.params.id,
    user: user(res),
    blocked: res.locals.chatFlag as boolean,
  }),
);

// PUT /v1/public/chat/posts/:postId/membership
const membership = handle("membership", (req, res) =>
  chatService.updateMembership({
    app: app(res),
    postId: req.params.postId,
    user: user(res),
    input: res.locals.chatMembership as PublicChatMembershipInput,
  }),
);

// POST /v1/public/chat/posts/:postId/read
const read = handle("read", (req, res) =>
  chatService.markRead({ app: app(res), postId: req.params.postId, user: user(res) }),
);

// GET /v1/public/chat/inbox
const inbox = handle("inbox", (_req, res) =>
  chatService.inbox({
    app: app(res),
    user: user(res),
    query: res.locals.chatInboxQuery as PublicChatInboxQuery,
  }),
);

// GET /v1/public/chat/unread
const unread = handle("unread", (_req, res) => chatService.unread({ app: app(res), user: user(res) }));

// POST /v1/public/chat/realtime-token
const realtimeToken = handle("realtime token", (req, res) =>
  chatService.realtimeToken({
    app: app(res),
    postId: ((req.body || {}) as { postId?: unknown }).postId,
    user: user(res),
  }),
);

const chatController = {
  messages,
  send,
  remove,
  react,
  pin,
  blockAuthor,
  membership,
  read,
  inbox,
  unread,
  realtimeToken,
};
export default chatController;
