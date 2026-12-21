"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const ai_route_1 = __importDefault(require("./ai.route"));
const auth_route_1 = __importDefault(require("./auth.route"));
const upload_route_1 = __importDefault(require("./upload.route"));
const post_route_1 = __importDefault(require("./post.route"));
const progress_route_1 = __importDefault(require("./progress.route"));
const chat_route_1 = __importDefault(require("./chat.route"));
const info_controller_1 = __importDefault(require("../../controllers/public/info.controller"));
// API public cho frontend ben ngoai goi vao. Tai lieu: docs/public-api.md
// - ai, auth: khong dung MongoDB, van chay khi database tam dung.
// - uploads, posts (tai lieu & video): can header X-App-Name, MongoDB va kho luu file B2.
// - progress (tien do xem video theo tai khoan): can X-App-Name, dang nhap va MongoDB.
// - chat (hoi dap theo bai dang): can X-App-Name va MongoDB; gui tin can dang nhap.
const publicRoutes = (app) => {
    app.get(`/v1/public`, info_controller_1.default.index);
    app.use(`/v1/public/ai`, ai_route_1.default);
    app.use(`/v1/public/auth`, auth_route_1.default);
    app.use(`/v1/public/uploads`, upload_route_1.default);
    app.use(`/v1/public/posts`, post_route_1.default);
    app.use(`/v1/public/progress`, progress_route_1.default);
    app.use(`/v1/public/chat`, chat_route_1.default);
};
exports.default = publicRoutes;
