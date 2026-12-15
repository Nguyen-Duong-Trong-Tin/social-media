"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const router = express_1.default.Router();
const rateLimit_middleware_1 = __importDefault(require("../../middlewares/public/rateLimit.middleware"));
const ai_validate_1 = __importDefault(require("../../validates/public/ai.validate"));
const ai_controller_1 = __importDefault(require("../../controllers/public/ai.controller"));
const chatRateLimit = (0, rateLimit_middleware_1.default)({
    windowMs: 60 * 1000,
    max: Number(process.env.PUBLIC_AI_RATE_LIMIT) || 20,
});
router.post("/chat", chatRateLimit, ai_validate_1.default.chat, ai_controller_1.default.chat);
exports.default = router;
