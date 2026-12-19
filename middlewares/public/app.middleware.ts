import { NextFunction, Request, Response } from "express";

import publicAppHelper from "../../helpers/publicApp.helper";

// Bat buoc header "X-App-Name: <ten app>" (xem helpers/publicApp.helper.ts).
// Ten app hop le duoc dat vao res.locals.publicApp; moi truy van, moi key tep deu theo app nay.
const requireApp = (req: Request, res: Response, next: NextFunction) => {
  const app = req.get("X-App-Name")?.trim();

  if (!publicAppHelper.isAllowed(app)) {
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
export default publicAppMiddleware;
