import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

import database from "../../configs/database.config";

// Chi cac API public can MongoDB (tai lieu & video) dung middleware nay.
// AI chat va dang nhap Google khong dung, nen van chay khi database tam dung.
// Cho toi da 8 giay: Vercel khoi dong lai (cold start) thi request dau tien den luc dang ket noi;
// van duoi gioi han 10 giay cua mot request tren Vercel.
const WAIT_TIMEOUT_MS = 8000;
const RECONNECT_INTERVAL_MS = 30 * 1000;

const { connected, connecting } = mongoose.ConnectionStates;

// Da tung ket noi thanh cong thi driver MongoDB tu ket noi lai khi mat mang,
// khong goi database.connect() nua (goi lai se tao them 1 ket noi moi).
let hasConnected = mongoose.connection.readyState === connected;
mongoose.connection.on("connected", () => {
  hasConnected = true;
});

let lastReconnectAt = 0;
// Lan goi database.connect() cua middleware nay chua xong
let reconnecting = false;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Cho toi da timeoutMs khi dang ket noi; tra true neu da ket noi xong.
const waitForConnection = async (timeoutMs: number): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = mongoose.connection.readyState;
    if (state === connected) {
      return true;
    }
    if (state !== connecting && !reconnecting) {
      return false;
    }
    await sleep(100);
  }
  return mongoose.connection.readyState === connected;
};

// Ket noi lai khi lan ket noi dau that bai (vd database dang tam dung luc server khoi dong),
// toi da 1 lan moi 30 giay.
const reconnect = () => {
  const now = Date.now();
  if (hasConnected || reconnecting || now - lastReconnectAt < RECONNECT_INTERVAL_MS) {
    return;
  }

  lastReconnectAt = now;
  reconnecting = true;
  // database.connect tu bat loi, promise luon xong
  database.connect().finally(() => {
    reconnecting = false;
  });
};

const requireDatabase = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (mongoose.connection.readyState !== connected) {
    if (mongoose.connection.readyState !== connecting) {
      reconnect();
    }
    await waitForConnection(WAIT_TIMEOUT_MS);
  }

  if (mongoose.connection.readyState === connected) {
    return next();
  }

  return res.status(503).json({
    status: false,
    message: "Database is unavailable, please try again later",
  });
};

const publicDatabaseMiddleware = {
  requireDatabase,
};
export default publicDatabaseMiddleware;
