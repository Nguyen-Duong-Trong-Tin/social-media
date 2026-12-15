import express, { Router } from "express";
const router: Router = express.Router();

import publicAuthMiddleware from "../../middlewares/public/auth.middleware";
import publicAuthController from "../../controllers/public/auth.controller";

router.get("/google", publicAuthController.googleLogin);
router.get("/google/callback", publicAuthController.googleCallback);
router.get("/me", publicAuthMiddleware.requireUser, publicAuthController.me);

export default router;
