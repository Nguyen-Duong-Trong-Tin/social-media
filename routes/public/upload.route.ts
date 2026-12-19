import express, { Router } from "express";
const router: Router = express.Router();

import publicAppMiddleware from "../../middlewares/public/app.middleware";
import uploadController from "../../controllers/public/upload.controller";

router.get("/config", publicAppMiddleware.requireApp, uploadController.getConfig);

export default router;
