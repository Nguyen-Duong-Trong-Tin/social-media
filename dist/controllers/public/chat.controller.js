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
const publicError_helper_1 = __importDefault(require("../../helpers/publicError.helper"));
const chat_service_1 = __importDefault(require("../../services/public/chat.service"));
// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res, label, error) => {
    const { status, message } = publicError_helper_1.default.toHttpError(error);
    if (status >= 500) {
        console.error(`Public chat ${label} error:`, error);
    }
    return res.status(status).json({ status: false, message });
};
const viewer = (res) => res.locals.publicUser || null;
// GET /v1/public/chat/posts/:postId/messages
const messages = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield chat_service_1.default.messages({
            app: res.locals.publicApp,
            postId: req.params.postId,
            viewer: viewer(res),
            query: res.locals.chatQuery,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "messages", error);
    }
});
// POST /v1/public/chat/posts/:postId/messages
const send = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield chat_service_1.default.send({
            app: res.locals.publicApp,
            postId: req.params.postId,
            user: res.locals.publicUser,
            input: res.locals.chatInput,
        });
        return res.status(201).json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "send", error);
    }
});
// DELETE /v1/public/chat/messages/:id
const remove = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield chat_service_1.default.remove({
            app: res.locals.publicApp,
            messageId: req.params.id,
            user: res.locals.publicUser,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "delete", error);
    }
});
// Bo khung chung: goi service, tra { status, message, data }; loi qua sendError
const handle = (label, run) => (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield run(req, res);
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, label, error);
    }
});
const app = (res) => res.locals.publicApp;
const user = (res) => res.locals.publicUser;
// PUT /v1/public/chat/messages/:id/reactions
const react = handle("reaction", (req, res) => {
    const { emoji, on } = res.locals.chatReaction;
    return chat_service_1.default.react({ app: app(res), messageId: req.params.id, user: user(res), emoji, on });
});
// PUT /v1/public/chat/messages/:id/pin
const pin = handle("pin", (req, res) => chat_service_1.default.pin({
    app: app(res),
    messageId: req.params.id,
    user: user(res),
    pinned: res.locals.chatFlag,
}));
// PUT /v1/public/chat/messages/:id/block-author
const blockAuthor = handle("block", (req, res) => chat_service_1.default.blockAuthor({
    app: app(res),
    messageId: req.params.id,
    user: user(res),
    blocked: res.locals.chatFlag,
}));
// PUT /v1/public/chat/posts/:postId/membership
const membership = handle("membership", (req, res) => chat_service_1.default.updateMembership({
    app: app(res),
    postId: req.params.postId,
    user: user(res),
    input: res.locals.chatMembership,
}));
// POST /v1/public/chat/posts/:postId/read
const read = handle("read", (req, res) => chat_service_1.default.markRead({ app: app(res), postId: req.params.postId, user: user(res) }));
// GET /v1/public/chat/inbox
const inbox = handle("inbox", (_req, res) => chat_service_1.default.inbox({
    app: app(res),
    user: user(res),
    query: res.locals.chatInboxQuery,
}));
// GET /v1/public/chat/unread
const unread = handle("unread", (_req, res) => chat_service_1.default.unread({ app: app(res), user: user(res) }));
// POST /v1/public/chat/realtime-token
const realtimeToken = handle("realtime token", (req, res) => chat_service_1.default.realtimeToken({
    app: app(res),
    postId: (req.body || {}).postId,
    user: user(res),
}));
const chatController = {
    messages,
    send,
    remove,
    react,
    pin,
    blockAuthor,
    membership,
    read,
    inbox,
    unread,
    realtimeToken,
};
exports.default = chatController;
