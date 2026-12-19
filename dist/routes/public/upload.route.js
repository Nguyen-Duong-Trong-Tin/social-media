"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const router = express_1.default.Router();
const app_middleware_1 = __importDefault(require("../../middlewares/public/app.middleware"));
const upload_controller_1 = __importDefault(require("../../controllers/public/upload.controller"));
router.get("/config", app_middleware_1.default.requireApp, upload_controller_1.default.getConfig);
exports.default = router;
