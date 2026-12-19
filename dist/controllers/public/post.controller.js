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
const post_service_1 = __importDefault(require("../../services/public/post.service"));
// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res, label, error) => {
    const { status, message } = publicError_helper_1.default.toHttpError(error);
    if (status >= 500) {
        console.error(`Public post ${label} error:`, error);
    }
    return res.status(status).json({ status: false, message });
};
// POST /v1/public/posts
const create = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield post_service_1.default.create({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
            input: res.locals.postInput,
        });
        return res.status(201).json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "create", error);
    }
});
// GET /v1/public/posts
const list = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield post_service_1.default.list({
            app: res.locals.publicApp,
            viewer: res.locals.publicUser || null,
            query: res.locals.postQuery,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "list", error);
    }
});
// GET /v1/public/posts/:id
const detail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield post_service_1.default.detail({
            app: res.locals.publicApp,
            id: req.params.id,
            viewer: res.locals.publicUser || null,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "detail", error);
    }
});
const postController = {
    create,
    list,
    detail,
};
exports.default = postController;
