import express, { Request, Response, Router } from "express";
const router: Router = express.Router();

import publicAppMiddleware from "../../middlewares/public/app.middleware";
import publicAuthMiddleware from "../../middlewares/public/auth.middleware";
import publicDatabaseMiddleware from "../../middlewares/public/database.middleware";
import rateLimit from "../../middlewares/public/rateLimit.middleware";
import chatValidate from "../../validates/public/chat.validate";
import chatController from "../../controllers/public/chat.controller";
import { PublicUser } from "../../utils/publicToken.util";

const { requireApp } = publicAppMiddleware;
const { requireUser, optionalUser } = publicAuthMiddleware;
const { requireDatabase } = publicDatabaseMiddleware;

// Dem theo tai khoan (ca lop hoc dung chung 1 IP); khach (chua dang nhap) dem theo IP.
// Chay sau requireApp + requireUser / optionalUser.
const byUser = (_req: Request, res: Response) => {
  const user = res.locals.publicUser as PublicUser | undefined;
  return user ? `user:${res.locals.publicApp}:${user.id}` : null;
};
const sendRateLimit = rateLimit({ windowMs: 60 * 1000, max: 10, keyBy: byUser });
const defaultRateLimit = rateLimit({ windowMs: 60 * 1000, max: 60, keyBy: byUser });
const reactRateLimit = rateLimit({ windowMs: 60 * 1000, max: 30, keyBy: byUser });
const tokenRateLimit = rateLimit({ windowMs: 60 * 1000, max: 20, keyBy: byUser });

// Hoi dap theo bai dang: docs/PLAN-hoi-dap-theo-bai.md muc 3.3
router.get(
  "/posts/:postId/messages",
  requireApp,
  optionalUser,
  defaultRateLimit,
  chatValidate.messages,
  requireDatabase,
  chatController.messages,
);

router.post(
  "/posts/:postId/messages",
  requireApp,
  requireUser,
  sendRateLimit,
  chatValidate.send,
  requireDatabase,
  chatController.send,
);

router.delete(
  "/messages/:id",
  requireApp,
  requireUser,
  defaultRateLimit,
  requireDatabase,
  chatController.remove,
);

router.put(
  "/messages/:id/reactions",
  requireApp,
  requireUser,
  reactRateLimit,
  chatValidate.reaction,
  requireDatabase,
  chatController.react,
);

router.put(
  "/messages/:id/pin",
  requireApp,
  requireUser,
  defaultRateLimit,
  chatValidate.pin,
  requireDatabase,
  chatController.pin,
);

router.put(
  "/messages/:id/block-author",
  requireApp,
  requireUser,
  defaultRateLimit,
  chatValidate.block,
  requireDatabase,
  chatController.blockAuthor,
);

router.put(
  "/posts/:postId/membership",
  requireApp,
  requireUser,
  defaultRateLimit,
  chatValidate.membership,
  requireDatabase,
  chatController.membership,
);

router.post(
  "/posts/:postId/read",
  requireApp,
  requireUser,
  defaultRateLimit,
  requireDatabase,
  chatController.read,
);

router.get(
  "/inbox",
  requireApp,
  requireUser,
  defaultRateLimit,
  chatValidate.inbox,
  requireDatabase,
  chatController.inbox,
);

router.get("/unread", requireApp, requireUser, defaultRateLimit, requireDatabase, chatController.unread);

router.post(
  "/realtime-token",
  requireApp,
  requireUser,
  tokenRateLimit,
  requireDatabase,
  chatController.realtimeToken,
);

export default router;
