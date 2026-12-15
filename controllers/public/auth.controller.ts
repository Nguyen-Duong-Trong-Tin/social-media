import { Request, Response } from "express";

import publicTokenUtil, { PublicUser } from "../../utils/publicToken.util";
import publicRedirectHelper from "../../helpers/publicRedirect.helper";

// Mac dinh dung lai redirect URI da dang ky voi Google cua luong dang nhap cu
// (/v1/auth/google/callback). Neu sau nay dang ky them /v1/public/auth/google/callback
// tren Google Cloud Console thi chi can dat PUBLIC_GOOGLE_REDIRECT_URI.
const getRedirectUri = (): string =>
  process.env.PUBLIC_GOOGLE_REDIRECT_URI ||
  process.env.GOOGLE_OAUTH_REDIRECT_URI ||
  "";

// Request co "state" do API public tao ra hay khong (dung trong callback cu de re nhanh).
const isPublicGoogleState = (state: unknown): boolean =>
  publicTokenUtil.verifyGoogleState(state) !== null;

// GET /v1/public/auth/google?redirect=<URL frontend>
const googleLogin = (req: Request, res: Response) => {
  try {
    const { redirect } = req.query;

    if (!publicRedirectHelper.isAllowed(redirect)) {
      return res.status(400).json({
        status: false,
        message:
          "Query 'redirect' is missing or its origin is not allowed (see PUBLIC_REDIRECT_ORIGINS)",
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
      state: publicTokenUtil.generateGoogleState(redirect),
    });

    return res.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    );
  } catch (error) {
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
const googleCallback = async (req: Request, res: Response) => {
  const redirect = publicTokenUtil.verifyGoogleState(req.query.state);
  if (!redirect) {
    return res.status(400).json({
      status: false,
      message: "Login session is invalid or expired, please try again",
    });
  }

  const finish = (params: Record<string, string>) =>
    res.redirect(publicRedirectHelper.withHashParams(redirect, params));

  try {
    const { code, error } = req.query as { code?: string; error?: string };

    if (error) {
      return finish({ error });
    }
    if (!code) {
      return finish({ error: "missing_code" });
    }

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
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

    const tokenData = (await tokenResponse.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return finish({ error: "missing_access_token" });
    }

    const userInfoResponse = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers: { Authorization: `Bearer ${tokenData.access_token}` } },
    );
    if (!userInfoResponse.ok) {
      return finish({ error: "user_info_failed" });
    }

    const userInfo = (await userInfoResponse.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    if (!userInfo.sub || !userInfo.email) {
      return finish({ error: "missing_email" });
    }
    if (userInfo.email_verified === false) {
      return finish({ error: "email_not_verified" });
    }

    const user: PublicUser = {
      id: userInfo.sub,
      email: userInfo.email,
      name: userInfo.name || userInfo.email.split("@")[0],
      picture: userInfo.picture,
      provider: "google",
    };

    return finish({ token: publicTokenUtil.generateAccessToken(user) });
  } catch (error) {
    console.error("Public Google callback error:", error);
    return finish({ error: "unknown_error" });
  }
};

// GET /v1/public/auth/me
const me = (_req: Request, res: Response) => {
  return res.status(200).json({
    status: true,
    message: "OK",
    data: res.locals.publicUser as PublicUser,
  });
};

const publicAuthController = {
  isPublicGoogleState,
  googleLogin,
  googleCallback,
  me,
};
export default publicAuthController;
