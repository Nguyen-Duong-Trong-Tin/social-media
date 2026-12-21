"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const router = express_1.default.Router();
const app_middleware_1 = __importDefault(require("../../middlewares/public/app.middleware"));
const auth_middleware_1 = __importDefault(require("../../middlewares/public/auth.middleware"));
const database_middleware_1 = __importDefault(require("../../middlewares/public/database.middleware"));
const rateLimit_middleware_1 = __importDefault(require("../../middlewares/public/rateLimit.middleware"));
const chat_validate_1 = __importDefault(require("../../validates/public/chat.validate"));
const chat_controller_1 = __importDefault(require("../../controllers/public/chat.controller"));
const { requireApp } = app_middleware_1.default;
const { requireUser, optionalUser } = auth_middleware_1.default;
const { requireDatabase } = database_middleware_1.default;
// Dem theo tai khoan (ca lop hoc dung chung 1 IP); khach (chua dang nhap) dem theo IP.
// Chay sau requireApp + requireUser / optionalUser.
const byUser = (_req, res) => {
    const user = res.locals.publicUser;
    return user ? `user:${res.locals.publicApp}:${user.id}` : null;
};
const sendRateLimit = (0, rateLimit_middleware_1.default)({ windowMs: 60 * 1000, max: 10, keyBy: byUser });
const defaultRateLimit = (0, rateLimit_middleware_1.default)({ windowMs: 60 * 1000, max: 60, keyBy: byUser });
// Hoi dap theo bai dang: docs/PLAN-hoi-dap-theo-bai.md muc 3.3
router.get("/posts/:postId/messages", requireApp, optionalUser, defaultRateLimit, chat_validate_1.default.messages, requireDatabase, chat_controller_1.default.messages);
router.post("/posts/:postId/messages", requireApp, requireUser, sendRateLimit, chat_validate_1.default.send, requireDatabase, chat_controller_1.default.send);
router.delete("/messages/:id", requireApp, requireUser, defaultRateLimit, requireDatabase, chat_controller_1.default.remove);
exports.default = router;
