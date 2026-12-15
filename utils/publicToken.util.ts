import crypto from "crypto";
const jwt = require("jsonwebtoken");

// Token cua API public KHONG dung chung secret voi API client/admin,
// de token public khong the dung de goi cac API private (deserialize middleware).
const getSecret = (): string => {
  if (process.env.PUBLIC_TOKEN_SECRET) {
    return process.env.PUBLIC_TOKEN_SECRET;
  }

  if (!process.env.TOKEN_SECRET) {
    throw new Error("Missing PUBLIC_TOKEN_SECRET or TOKEN_SECRET");
  }

  return crypto
    .createHmac("sha256", process.env.TOKEN_SECRET)
    .update("public-api")
    .digest("hex");
};

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  provider: "google";
}

const ACCESS_TYPE = "public-access";
const STATE_TYPE = "public-google-state";

const generateAccessToken = (user: PublicUser, expiresIn = "7d"): string => {
  return jwt.sign({ type: ACCESS_TYPE, user }, getSecret(), {
    expiresIn,
    subject: user.id,
  });
};

const verifyAccessToken = (token: string): PublicUser | null => {
  try {
    const payload = jwt.verify(token, getSecret());
    if (payload?.type !== ACCESS_TYPE || !payload.user?.id) {
      return null;
    }
    return payload.user as PublicUser;
  } catch {
    return null;
  }
};

// "state" gui sang Google: vua chong CSRF, vua mang theo URL frontend can quay ve.
const generateGoogleState = (redirect: string): string => {
  return jwt.sign(
    { type: STATE_TYPE, redirect, nonce: crypto.randomBytes(8).toString("hex") },
    getSecret(),
    { expiresIn: "10m" },
  );
};

const verifyGoogleState = (state: unknown): string | null => {
  if (typeof state !== "string" || !state) {
    return null;
  }

  try {
    const payload = jwt.verify(state, getSecret());
    if (payload?.type !== STATE_TYPE || typeof payload.redirect !== "string") {
      return null;
    }
    return payload.redirect;
  } catch {
    return null;
  }
};

const publicTokenUtil = {
  generateAccessToken,
  verifyAccessToken,
  generateGoogleState,
  verifyGoogleState,
};
export default publicTokenUtil;
