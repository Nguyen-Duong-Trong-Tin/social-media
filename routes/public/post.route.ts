import express, { Router } from "express";
const router: Router = express.Router();

import publicAppMiddleware from "../../middlewares/public/app.middleware";
import publicAuthMiddleware from "../../middlewares/public/auth.middleware";
import publicDatabaseMiddleware from "../../middlewares/public/database.middleware";
import rateLimit from "../../middlewares/public/rateLimit.middleware";
import postValidate from "../../validates/public/post.validate";
import postController from "../../controllers/public/post.controller";

const { requireApp } = publicAppMiddleware;
const { requireUser, optionalUser } = publicAuthMiddleware;
const { requireDatabase } = publicDatabaseMiddleware;

const createRateLimit = rateLimit({ windowMs: 60 * 1000, max: 20 });

router.get("/", requireApp, optionalUser, postValidate.list, requireDatabase, postController.list);

router.get("/:id", requireApp, optionalUser, requireDatabase, postController.detail);

router.post(
  "/",
  createRateLimit,
  requireApp,
  requireUser,
  postValidate.create,
  requireDatabase,
  postController.create,
);

export default router;
