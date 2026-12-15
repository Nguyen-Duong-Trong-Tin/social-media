import express, { Router } from "express";
const router: Router = express.Router();

import rateLimit from "../../middlewares/public/rateLimit.middleware";
import aiValidate from "../../validates/public/ai.validate";
import aiController from "../../controllers/public/ai.controller";

const chatRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.PUBLIC_AI_RATE_LIMIT) || 20,
});

router.post("/chat", chatRateLimit, aiValidate.chat, aiController.chat);

export default router;
