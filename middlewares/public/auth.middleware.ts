import { NextFunction, Request, Response } from "express";

import publicTokenUtil from "../../utils/publicToken.util";

// Bat buoc header "Authorization: Bearer <token>" lay tu /v1/public/auth/google.
// User da xac thuc duoc dat vao res.locals.publicUser.
const requireUser = (req: Request, res: Response, next: NextFunction) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      status: false,
      message: "Unauthorized",
    });
  }

  const user = publicTokenUtil.verifyAccessToken(token);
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
export default publicAuthMiddleware;
