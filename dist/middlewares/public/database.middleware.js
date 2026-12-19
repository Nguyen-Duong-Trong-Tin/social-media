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
const mongoose_1 = __importDefault(require("mongoose"));
const database_config_1 = __importDefault(require("../../configs/database.config"));
// Chi cac API public can MongoDB (tai lieu & video) dung middleware nay.
// AI chat va dang nhap Google khong dung, nen van chay khi database tam dung.
// Cho toi da 8 giay: Vercel khoi dong lai (cold start) thi request dau tien den luc dang ket noi;
// van duoi gioi han 10 giay cua mot request tren Vercel.
const WAIT_TIMEOUT_MS = 8000;
const RECONNECT_INTERVAL_MS = 30 * 1000;
const { connected, connecting } = mongoose_1.default.ConnectionStates;
// Da tung ket noi thanh cong thi driver MongoDB tu ket noi lai khi mat mang,
// khong goi database.connect() nua (goi lai se tao them 1 ket noi moi).
let hasConnected = mongoose_1.default.connection.readyState === connected;
mongoose_1.default.connection.on("connected", () => {
    hasConnected = true;
});
let lastReconnectAt = 0;
// Lan goi database.connect() cua middleware nay chua xong
let reconnecting = false;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Cho toi da timeoutMs khi dang ket noi; tra true neu da ket noi xong.
const waitForConnection = (timeoutMs) => __awaiter(void 0, void 0, void 0, function* () {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const state = mongoose_1.default.connection.readyState;
        if (state === connected) {
            return true;
        }
        if (state !== connecting && !reconnecting) {
            return false;
        }
        yield sleep(100);
    }
    return mongoose_1.default.connection.readyState === connected;
});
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
    database_config_1.default.connect().finally(() => {
        reconnecting = false;
    });
};
const requireDatabase = (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    if (mongoose_1.default.connection.readyState !== connected) {
        if (mongoose_1.default.connection.readyState !== connecting) {
            reconnect();
        }
        yield waitForConnection(WAIT_TIMEOUT_MS);
    }
    if (mongoose_1.default.connection.readyState === connected) {
        return next();
    }
    return res.status(503).json({
        status: false,
        message: "Database is unavailable, please try again later",
    });
});
const publicDatabaseMiddleware = {
    requireDatabase,
};
exports.default = publicDatabaseMiddleware;
