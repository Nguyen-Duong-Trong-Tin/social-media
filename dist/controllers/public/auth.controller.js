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
const publicToken_util_1 = __importDefault(require("../../utils/publicToken.util"));
const publicRedirect_helper_1 = __importDefault(require("../../helpers/publicRedirect.helper"));
// Mac dinh dung lai redirect URI da dang ky voi Google cua luong dang nhap cu
// (/v1/auth/google/callback). Neu sau nay dang ky them /v1/public/auth/google/callback
// tren Google Cloud Console thi chi can dat PUBLIC_GOOGLE_REDIRECT_URI.
const getRedirectUri = () => process.env.PUBLIC_GOOGLE_REDIRECT_URI ||
    process.env.GOOGLE_OAUTH_REDIRECT_URI ||
    "";
// Request co "state" do API public tao ra hay khong (dung trong callback cu de re nhanh).
const isPublicGoogleState = (state) => publicToken_util_1.default.verifyGoogleState(state) !== null;
// GET /v1/public/auth/google?redirect=<URL frontend>
const googleLogin = (req, res) => {
    try {
        const { redirect } = req.query;
        if (!publicRedirect_helper_1.default.isAllowed(redirect)) {
            return res.status(400).json({
                status: false,
                message: "Query 'redirect' is missing or its origin is not allowed (see PUBLIC_REDIRECT_ORIGINS)",
            });
        }
        const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
        const redirectUri = getRedirectUri();
        if (!clientId || !redirectUri) {
            return res.status(500).json({
                status: false,
                message: "Google login is not configured",
            });
        }
        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: "code",
            scope: "openid email profile",
            access_type: "online",
            prompt: "select_account",
            state: publicToken_util_1.default.generateGoogleState(redirect),
        });
        return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    }
    catch (error) {
        console.error("Public Google login error:", error);
        return res.status(500).json({
            status: false,
            message: "Something went wrong.",
        });
    }
};
// GET /v1/auth/google/callback (khi state la cua API public)
// GET /v1/public/auth/google/callback
// Khong doc/ghi MongoDB: thong tin user nam trong token tra ve cho frontend.
const googleCallback = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const redirect = publicToken_util_1.default.verifyGoogleState(req.query.state);
    if (!redirect) {
        return res.status(400).json({
            status: false,
            message: "Login session is invalid or expired, please try again",
        });
    }
    const finish = (params) => res.redirect(publicRedirect_helper_1.default.withHashParams(redirect, params));
    try {
        const { code, error } = req.query;
        if (error) {
            return finish({ error });
        }
        if (!code) {
            return finish({ error: "missing_code" });
        }
        const tokenResponse = yield fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                code,
                client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || "",
                client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || "",
                redirect_uri: getRedirectUri(),
                grant_type: "authorization_code",
            }),
        });
        if (!tokenResponse.ok) {
            return finish({ error: "token_exchange_failed" });
        }
        const tokenData = (yield tokenResponse.json());
        if (!tokenData.access_token) {
            return finish({ error: "missing_access_token" });
        }
        const userInfoResponse = yield fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tokenData.access_token}` } });
        if (!userInfoResponse.ok) {
            return finish({ error: "user_info_failed" });
        }
        const userInfo = (yield userInfoResponse.json());
        if (!userInfo.sub || !userInfo.email) {
            return finish({ error: "missing_email" });
        }
        if (userInfo.email_verified === false) {
            return finish({ error: "email_not_verified" });
        }
        const user = {
            id: userInfo.sub,
            email: userInfo.email,
            name: userInfo.name || userInfo.email.split("@")[0],
            picture: userInfo.picture,
            provider: "google",
        };
        return finish({ token: publicToken_util_1.default.generateAccessToken(user) });
    }
    catch (error) {
        console.error("Public Google callback error:", error);
        return finish({ error: "unknown_error" });
    }
});
// GET /v1/public/auth/me
const me = (_req, res) => {
    return res.status(200).json({
        status: true,
        message: "OK",
        data: res.locals.publicUser,
    });
};
const publicAuthController = {
    isPublicGoogleState,
    googleLogin,
    googleCallback,
    me,
};
exports.default = publicAuthController;
