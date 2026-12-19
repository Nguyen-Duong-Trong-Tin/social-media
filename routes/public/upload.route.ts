import express, { Router } from "express";
const router: Router = express.Router();

import publicAppMiddleware from "../../middlewares/public/app.middleware";
import publicAuthMiddleware from "../../middlewares/public/auth.middleware";
import publicDatabaseMiddleware from "../../middlewares/public/database.middleware";
import rateLimit from "../../middlewares/public/rateLimit.middleware";
import uploadValidate from "../../validates/public/upload.validate";
import uploadController from "../../controllers/public/upload.controller";

const { requireApp } = publicAppMiddleware;
const { requireUser } = publicAuthMiddleware;
const { requireDatabase } = publicDatabaseMiddleware;

const signRateLimit = rateLimit({ windowMs: 60 * 1000, max: 30 });

router.get("/config", requireApp, uploadController.getConfig);
router.get("/usage", requireApp, requireUser, requireDatabase, uploadController.usage);
router.post(
  "/sign",
  signRateLimit,
  requireApp,
  requireUser,
  uploadValidate.sign,
  requireDatabase,
  uploadController.sign,
);
router.delete(
  "/",
  requireApp,
  requireUser,
  uploadValidate.cancel,
  requireDatabase,
  uploadController.cancel,
);

export default router;
