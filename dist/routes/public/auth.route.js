"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const router = express_1.default.Router();
const auth_middleware_1 = __importDefault(require("../../middlewares/public/auth.middleware"));
const auth_controller_1 = __importDefault(require("../../controllers/public/auth.controller"));
router.get("/google", auth_controller_1.default.googleLogin);
router.get("/google/callback", auth_controller_1.default.googleCallback);
router.get("/me", auth_middleware_1.default.requireUser, auth_controller_1.default.me);
exports.default = router;
