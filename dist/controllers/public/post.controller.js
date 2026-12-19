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
// PATCH /v1/public/posts/:id
const update = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield post_service_1.default.update({
            app: res.locals.publicApp,
            id: req.params.id,
            user: res.locals.publicUser,
            patch: res.locals.postPatch,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "update", error);
    }
});
// DELETE /v1/public/posts/:id
const remove = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield post_service_1.default.remove({
            app: res.locals.publicApp,
            id: req.params.id,
            user: res.locals.publicUser,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "delete", error);
    }
});
// POST /v1/public/posts/:id/view
const addView = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield post_service_1.default.addView({
            app: res.locals.publicApp,
            id: req.params.id,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "view", error);
    }
});
// POST /v1/public/posts/:id/download?attachment=<so thu tu>
const download = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const attachment = Array.isArray(req.query.attachment)
            ? req.query.attachment[0]
            : req.query.attachment;
        const data = yield post_service_1.default.download({
            app: res.locals.publicApp,
            id: req.params.id,
            viewer: res.locals.publicUser || null,
            attachment,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "download", error);
    }
});
const postController = {
    create,
    list,
    detail,
    update,
    remove,
    addView,
    download,
};
exports.default = postController;
