import { NextFunction, Request, Response } from "express";

// Hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.3)
const OBJECT_ID = /^[a-f\d]{24}$/i;
const MAX_CONTENT_LENGTH = 2000;
const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 50;

// Query GET /chat/posts/:postId/messages da chuan hoa (res.locals.chatQuery)
export interface PublicChatMessagesQuery {
  before: string | null;
  after: string | null;
  limit: number;
}

// Body POST /chat/posts/:postId/messages da chuan hoa (res.locals.chatInput)
export interface PublicChatSendInput {
  content: string;
  replyToId: string | null;
}

const badRequest = (res: Response, message: string) =>
  res.status(400).json({ status: false, message });

const firstQuery = (value: unknown): string => {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first.trim() : "";
};

// id MongoDB hop le (ObjectId 24 ky tu hex)
const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && OBJECT_ID.test(value);

// Chu thuan: doi \r\n thanh \n, gop qua 2 dong trong lien nhau, trim
const normalizeContent = (value: string): string =>
  value
    .replace(/\r\n?/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();

// GET messages: before / after (id tin), limit 1-50. Gia tri sai thi bo qua.
const messages = (req: Request, res: Response, next: NextFunction) => {
  const query = req.query || {};
  const before = firstQuery(query.before);
  const after = firstQuery(query.after);
  const rawLimit = Number(firstQuery(query.limit));

  const chatQuery: PublicChatMessagesQuery = {
    before: isObjectId(before) ? before.toLowerCase() : null,
    after: isObjectId(after) ? after.toLowerCase() : null,
    limit:
      Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, MAX_LIMIT) : DEFAULT_LIMIT,
  };
  res.locals.chatQuery = chatQuery;
  return next();
};

// POST messages: { content, replyToId? }
const send = (req: Request, res: Response, next: NextFunction) => {
  const body = (req.body || {}) as Record<string, unknown>;

  if (typeof body.content !== "string") {
    return badRequest(res, "content is required");
  }
  const content = normalizeContent(body.content);
  if (!content || content.length > MAX_CONTENT_LENGTH) {
    return badRequest(res, `content must be 1-${MAX_CONTENT_LENGTH} characters`);
  }

  let replyToId: string | null = null;
  if (body.replyToId !== undefined && body.replyToId !== null && body.replyToId !== "") {
    if (!isObjectId(body.replyToId)) {
      return badRequest(res, "replyToId is invalid");
    }
    replyToId = body.replyToId.toLowerCase();
  }

  const input: PublicChatSendInput = { content, replyToId };
  res.locals.chatInput = input;
  return next();
};

const chatValidate = {
  MAX_CONTENT_LENGTH,
  isObjectId,
  messages,
  send,
};
export default chatValidate;
