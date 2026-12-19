"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const publicToken_util_1 = __importDefault(require("../../utils/publicToken.util"));
// Lay token tu header "Authorization: Bearer <token>"; khong co thi tra null.
const getBearerToken = (req) => {
    const [scheme, token] = (req.headers.authorization || "").split(" ");
    return scheme === "Bearer" && token ? token : null;
};
// Bat buoc header "Authorization: Bearer <token>" lay tu /v1/public/auth/google.
// User da xac thuc duoc dat vao res.locals.publicUser.
const requireUser = (req, res, next) => {
    const token = getBearerToken(req);
    if (!token) {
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
// Khong bat buoc dang nhap: token hop le thi dat res.locals.publicUser,
// khong co token hoac token sai thi bo qua, khong tra loi.
const optionalUser = (req, res, next) => {
    const token = getBearerToken(req);
    if (token) {
        const user = publicToken_util_1.default.verifyAccessToken(token);
        if (user) {
            res.locals.publicUser = user;
        }
    }
    return next();
};
const publicAuthMiddleware = {
    requireUser,
    optionalUser,
};
exports.default = publicAuthMiddleware;
