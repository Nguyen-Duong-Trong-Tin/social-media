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
const post_validate_1 = __importDefault(require("../../validates/public/post.validate"));
const post_controller_1 = __importDefault(require("../../controllers/public/post.controller"));
const { requireApp } = app_middleware_1.default;
const { requireUser } = auth_middleware_1.default;
const { requireDatabase } = database_middleware_1.default;
const createRateLimit = (0, rateLimit_middleware_1.default)({ windowMs: 60 * 1000, max: 20 });
router.post("/", createRateLimit, requireApp, requireUser, post_validate_1.default.create, requireDatabase, post_controller_1.default.create);
exports.default = router;
