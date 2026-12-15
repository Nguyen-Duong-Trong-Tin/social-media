"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const ai_service_1 = __importDefault(require("../../services/public/ai.service"));
// POST /v1/public/ai/chat
const chat = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { message, history = [], system } = req.body;
        const turns = history
            .filter((turn) => turn.content.trim())
            .map((turn) => ({
            role: turn.role === "user" ? "user" : "model",
            content: turn.content,
        }));
        const { reply, model } = yield ai_service_1.default.chat({
            message: message.trim(),
            history: turns,
            system: (system === null || system === void 0 ? void 0 : system.trim()) || undefined,
        });
        return res.status(200).json({
            status: true,
            message: "OK",
            data: { reply, model },
        });
    }
    catch (error) {
        console.error("Public AI chat error:", error);
        const { status, message } = ai_service_1.default.toHttpError(error);
        return res.status(status).json({ status: false, message });
    }
});
const aiController = {
    chat,
};
exports.default = aiController;
