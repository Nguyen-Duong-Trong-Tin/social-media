"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const MAX_MESSAGE_LENGTH = 4000;
const MAX_SYSTEM_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 50;
const MAX_HISTORY_CONTENT_LENGTH = 8000;
const badRequest = (res, message) => res.status(400).json({ status: false, message });
// Body: { message: string, history?: [{ role: "user" | "model" | "assistant", content: string }], system?: string }
const chat = (req, res, next) => {
    const { message, history, system } = req.body || {};
    if (typeof message !== "string" || !message.trim()) {
        return badRequest(res, "Input required!");
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
        return badRequest(res, `message must be at most ${MAX_MESSAGE_LENGTH} characters`);
    }
    if (system !== undefined && typeof system !== "string") {
        return badRequest(res, "system must be a string");
    }
    if (typeof system === "string" && system.length > MAX_SYSTEM_LENGTH) {
        return badRequest(res, `system must be at most ${MAX_SYSTEM_LENGTH} characters`);
    }
    if (history !== undefined) {
        if (!Array.isArray(history) || history.length > MAX_HISTORY_ITEMS) {
            return badRequest(res, `history must be an array of at most ${MAX_HISTORY_ITEMS} items`);
        }
        for (const turn of history) {
            const validRole = ["user", "model", "assistant"].includes(turn === null || turn === void 0 ? void 0 : turn.role);
            const validContent = typeof (turn === null || turn === void 0 ? void 0 : turn.content) === "string" &&
                turn.content.length <= MAX_HISTORY_CONTENT_LENGTH;
            if (!validRole || !validContent) {
                return badRequest(res, 'history items must be { role: "user" | "model" | "assistant", content: string }');
            }
        }
    }
    return next();
};
const aiValidate = {
    chat,
};
exports.default = aiValidate;
