"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const publicApp_helper_1 = __importDefault(require("../../helpers/publicApp.helper"));
// Bat buoc header "X-App-Name: <ten app>" (xem helpers/publicApp.helper.ts).
// Ten app hop le duoc dat vao res.locals.publicApp; moi truy van, moi key tep deu theo app nay.
const requireApp = (req, res, next) => {
    var _a;
    const app = (_a = req.get("X-App-Name")) === null || _a === void 0 ? void 0 : _a.trim();
    if (!publicApp_helper_1.default.isAllowed(app)) {
        return res.status(400).json({
            status: false,
            message: "Header 'X-App-Name' is missing or not allowed (see PUBLIC_APPS)",
        });
    }
    res.locals.publicApp = app;
    return next();
};
const publicAppMiddleware = {
    requireApp,
};
exports.default = publicAppMiddleware;
