import { Express } from "express";

import aiRoutes from "./ai.route";
import authRoutes from "./auth.route";
import uploadRoutes from "./upload.route";
import postRoutes from "./post.route";
import infoController from "../../controllers/public/info.controller";

// API public: khong dung MongoDB, de frontend ben ngoai goi vao demo chuc nang.
// Tai lieu: docs/public-api.md
const publicRoutes = (app: Express): void => {
  app.get(`/v1/public`, infoController.index);
  app.use(`/v1/public/ai`, aiRoutes);
  app.use(`/v1/public/auth`, authRoutes);
  app.use(`/v1/public/uploads`, uploadRoutes);
  app.use(`/v1/public/posts`, postRoutes);
};

export default publicRoutes;
