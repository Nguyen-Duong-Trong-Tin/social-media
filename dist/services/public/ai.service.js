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
Object.defineProperty(exports, "__esModule", { value: true });
const genai_1 = require("@google/genai");
const DEFAULT_SYSTEM_PROMPT = "You are a helpful assistant. Answer in the same language as the user. Keep answers clear and concise.";
const MAX_HISTORY_TURNS = 20;
let client = null;
const getClient = () => {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error("Missing GEMINI_API_KEY");
    }
    if (!client) {
        client = new genai_1.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    return client;
};
const getModel = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";
// Khong luu gi vao database: lich su hoi thoai do frontend tu giu va gui len moi lan.
const chat = (_a) => __awaiter(void 0, [_a], void 0, function* ({ message, history = [], system, }) {
    var _b;
    const model = getModel();
    const contents = history.slice(-MAX_HISTORY_TURNS).map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.content }],
    }));
    contents.push({ role: "user", parts: [{ text: message }] });
    const config = {
        systemInstruction: system || DEFAULT_SYSTEM_PROMPT,
        maxOutputTokens: 4096,
    };
    // Tat "thinking" o dong flash 2.5 de tra loi nhanh, tranh bi timeout tren Vercel.
    if (model.startsWith("gemini-2.5-flash")) {
        config.thinkingConfig = { thinkingBudget: 0 };
    }
    const response = yield getClient().models.generateContent({
        model,
        contents,
        config,
    });
    return { reply: ((_b = response.text) === null || _b === void 0 ? void 0 : _b.trim()) || "", model };
});
// Doi loi tu Gemini sang HTTP status + thong bao de tra ve cho frontend.
const toHttpError = (error) => {
    if (error instanceof Error && error.message === "Missing GEMINI_API_KEY") {
        return { status: 503, message: "AI is not configured on the server (GEMINI_API_KEY)" };
    }
    if (error instanceof genai_1.ApiError) {
        if (error.status === 429) {
            return { status: 429, message: "AI quota exceeded, please try again later" };
        }
        if (error.status === 400) {
            return { status: 400, message: "AI rejected the request" };
        }
        return { status: 502, message: "AI service is unavailable, please try again" };
    }
    return { status: 500, message: "Something went wrong." };
};
const aiService = {
    chat,
    toHttpError,
};
exports.default = aiService;
