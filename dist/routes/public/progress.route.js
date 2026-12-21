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
const progress_validate_1 = __importDefault(require("../../validates/public/progress.validate"));
const progress_controller_1 = __importDefault(require("../../controllers/public/progress.controller"));
const { requireApp } = app_middleware_1.default;
const { requireUser } = auth_middleware_1.default;
const { requireDatabase } = database_middleware_1.default;
// Dem theo tai khoan (ca lop hoc dung chung 1 IP), chay sau requireApp + requireUser
const byUser = (_req, res) => {
    const user = res.locals.publicUser;
    return user ? `user:${res.locals.publicApp}:${user.id}` : null;
};
const saveRateLimit = (0, rateLimit_middleware_1.default)({ windowMs: 60 * 1000, max: 30, keyBy: byUser });
const readRateLimit = (0, rateLimit_middleware_1.default)({ windowMs: 60 * 1000, max: 60, keyBy: byUser });
// Tien do xem video theo tai khoan: docs/PLAN-luu-tien-do-xem.md muc 3.2
router.get("/", requireApp, requireUser, readRateLimit, progress_validate_1.default.list, requireDatabase, progress_controller_1.default.list);
router.put("/", requireApp, requireUser, saveRateLimit, progress_validate_1.default.save, requireDatabase, progress_controller_1.default.save);
router.delete("/", requireApp, requireUser, readRateLimit, requireDatabase, progress_controller_1.default.removeAll);
router.delete("/:postId", requireApp, requireUser, readRateLimit, requireDatabase, progress_controller_1.default.removeOne);
exports.default = router;
