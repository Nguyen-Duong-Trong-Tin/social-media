"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const jwt = require("jsonwebtoken");
// Token cua API public KHONG dung chung secret voi API client/admin,
// de token public khong the dung de goi cac API private (deserialize middleware).
const getSecret = () => {
    if (process.env.PUBLIC_TOKEN_SECRET) {
        return process.env.PUBLIC_TOKEN_SECRET;
    }
    if (!process.env.TOKEN_SECRET) {
        throw new Error("Missing PUBLIC_TOKEN_SECRET or TOKEN_SECRET");
    }
    return crypto_1.default
        .createHmac("sha256", process.env.TOKEN_SECRET)
        .update("public-api")
        .digest("hex");
};
const ACCESS_TYPE = "public-access";
const STATE_TYPE = "public-google-state";
const generateAccessToken = (user, expiresIn = "7d") => {
    return jwt.sign({ type: ACCESS_TYPE, user }, getSecret(), {
        expiresIn,
        subject: user.id,
    });
};
const verifyAccessToken = (token) => {
    var _a;
    try {
        const payload = jwt.verify(token, getSecret());
        if ((payload === null || payload === void 0 ? void 0 : payload.type) !== ACCESS_TYPE || !((_a = payload.user) === null || _a === void 0 ? void 0 : _a.id)) {
            return null;
        }
        return payload.user;
    }
    catch (_b) {
        return null;
    }
};
// "state" gui sang Google: vua chong CSRF, vua mang theo URL frontend can quay ve.
const generateGoogleState = (redirect) => {
    return jwt.sign({ type: STATE_TYPE, redirect, nonce: crypto_1.default.randomBytes(8).toString("hex") }, getSecret(), { expiresIn: "10m" });
};
const verifyGoogleState = (state) => {
    if (typeof state !== "string" || !state) {
        return null;
    }
    try {
        const payload = jwt.verify(state, getSecret());
        if ((payload === null || payload === void 0 ? void 0 : payload.type) !== STATE_TYPE || typeof payload.redirect !== "string") {
            return null;
        }
        return payload.redirect;
    }
    catch (_a) {
        return null;
    }
};
// Ma an danh cua 1 nguoi trong 1 app (hoi dap: "tin cua toi", nguoi tha cam xuc, nguoi dang truc tuyen).
// HMAC bang khoa cua token public: khong suy nguoc ra id Google, cung nguoi cung app luon ra cung ma.
const userKey = (app, userId) => crypto_1.default
    .createHmac("sha256", getSecret())
    .update(`${app}:${userId}`)
    .digest("hex")
    .slice(0, 16);
const publicTokenUtil = {
    generateAccessToken,
    verifyAccessToken,
    generateGoogleState,
    verifyGoogleState,
    userKey,
};
exports.default = publicTokenUtil;
