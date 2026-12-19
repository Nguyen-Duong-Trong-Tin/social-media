import { Express } from "express";

import aiRoutes from "./ai.route";
import authRoutes from "./auth.route";
import uploadRoutes from "./upload.route";
import postRoutes from "./post.route";
import infoController from "../../controllers/public/info.controller";

// API public cho frontend ben ngoai goi vao. Tai lieu: docs/public-api.md
// - ai, auth: khong dung MongoDB, van chay khi database tam dung.
// - uploads, posts (tai lieu & video): can header X-App-Name, MongoDB va kho luu file B2.
const publicRoutes = (app: Express): void => {
  app.get(`/v1/public`, infoController.index);
  app.use(`/v1/public/ai`, aiRoutes);
  app.use(`/v1/public/auth`, authRoutes);
  app.use(`/v1/public/uploads`, uploadRoutes);
  app.use(`/v1/public/posts`, postRoutes);
};

export default publicRoutes;
