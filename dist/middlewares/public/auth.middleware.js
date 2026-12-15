"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const publicToken_util_1 = __importDefault(require("../../utils/publicToken.util"));
// Bat buoc header "Authorization: Bearer <token>" lay tu /v1/public/auth/google.
// User da xac thuc duoc dat vao res.locals.publicUser.
const requireUser = (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({
            status: false,
            message: "Unauthorized",
        });
    }
    const user = publicToken_util_1.default.verifyAccessToken(token);
    if (!user) {
        return res.status(401).json({
            status: false,
            message: "Token is invalid or expired",
        });
    }
    res.locals.publicUser = user;
    return next();
};
const publicAuthMiddleware = {
    requireUser,
};
exports.default = publicAuthMiddleware;
