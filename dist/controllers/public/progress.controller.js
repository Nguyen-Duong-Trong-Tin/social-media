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
const progress_service_1 = __importDefault(require("../../services/public/progress.service"));
// Tra loi cua service: 5xx thi ghi log, 4xx la loi du lieu binh thuong.
const sendError = (res, label, error) => {
    const { status, message } = publicError_helper_1.default.toHttpError(error);
    if (status >= 500) {
        console.error(`Public progress ${label} error:`, error);
    }
    return res.status(status).json({ status: false, message });
};
// PUT /v1/public/progress
const save = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield progress_service_1.default.save({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
            entries: res.locals.progressEntries,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "save", error);
    }
});
// GET /v1/public/progress
const list = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield progress_service_1.default.list({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
            query: res.locals.progressQuery,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "list", error);
    }
});
// DELETE /v1/public/progress/:postId
const removeOne = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield progress_service_1.default.removeOne({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
            postId: req.params.postId,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "delete", error);
    }
});
// DELETE /v1/public/progress
const removeAll = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const data = yield progress_service_1.default.removeAll({
            app: res.locals.publicApp,
            user: res.locals.publicUser,
        });
        return res.json({ status: true, message: "OK", data });
    }
    catch (error) {
        return sendError(res, "clear", error);
    }
});
const progressController = {
    save,
    list,
    removeOne,
    removeAll,
};
exports.default = progressController;
