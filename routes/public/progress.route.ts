import express, { Request, Response, Router } from "express";
const router: Router = express.Router();

import publicAppMiddleware from "../../middlewares/public/app.middleware";
import publicAuthMiddleware from "../../middlewares/public/auth.middleware";
import publicDatabaseMiddleware from "../../middlewares/public/database.middleware";
import rateLimit from "../../middlewares/public/rateLimit.middleware";
import progressValidate from "../../validates/public/progress.validate";
import progressController from "../../controllers/public/progress.controller";
import { PublicUser } from "../../utils/publicToken.util";

const { requireApp } = publicAppMiddleware;
const { requireUser } = publicAuthMiddleware;
const { requireDatabase } = publicDatabaseMiddleware;

// Dem theo tai khoan (ca lop hoc dung chung 1 IP), chay sau requireApp + requireUser
const byUser = (_req: Request, res: Response) => {
  const user = res.locals.publicUser as PublicUser | undefined;
  return user ? `user:${res.locals.publicApp}:${user.id}` : null;
};
const saveRateLimit = rateLimit({ windowMs: 60 * 1000, max: 30, keyBy: byUser });
const readRateLimit = rateLimit({ windowMs: 60 * 1000, max: 60, keyBy: byUser });

// Tien do xem video theo tai khoan: docs/PLAN-luu-tien-do-xem.md muc 3.2
router.get(
  "/",
  requireApp,
  requireUser,
  readRateLimit,
  progressValidate.list,
  requireDatabase,
  progressController.list,
);

router.put(
  "/",
  requireApp,
  requireUser,
  saveRateLimit,
  progressValidate.save,
  requireDatabase,
  progressController.save,
);

router.delete("/", requireApp, requireUser, readRateLimit, requireDatabase, progressController.removeAll);

router.delete(
  "/:postId",
  requireApp,
  requireUser,
  readRateLimit,
  requireDatabase,
  progressController.removeOne,
);

export default router;
