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
const WAIT_TIMEOUT_MS = 5000;
const RECONNECT_INTERVAL_MS = 30 * 1000;
const { connected, connecting } = mongoose_1.default.ConnectionStates;
// Da tung ket noi thanh cong thi driver MongoDB tu ket noi lai khi mat mang,
// khong goi database.connect() nua (goi lai se tao them 1 ket noi moi).
let hasConnected = mongoose_1.default.connection.readyState === connected;
mongoose_1.default.connection.on("connected", () => {
    hasConnected = true;
});
let lastReconnectAt = 0;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Cho toi da timeoutMs khi mongoose dang ket noi; tra true neu da ket noi xong.
const waitForConnection = (timeoutMs) => __awaiter(void 0, void 0, void 0, function* () {
    const deadline = Date.now() + timeoutMs;
    while (mongoose_1.default.connection.readyState === connecting &&
        Date.now() < deadline) {
        yield sleep(100);
    }
    return mongoose_1.default.connection.readyState === connected;
});
// Ket noi lai khi lan ket noi dau that bai (vd database dang tam dung luc server khoi dong),
// toi da 1 lan moi 30 giay.
const reconnect = () => {
    const now = Date.now();
    if (hasConnected || now - lastReconnectAt < RECONNECT_INTERVAL_MS) {
        return;
    }
    lastReconnectAt = now;
    database_config_1.default.connect();
};
const requireDatabase = (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const state = mongoose_1.default.connection.readyState;
    if (state === connected) {
        return next();
    }
    if (state === connecting) {
        if (yield waitForConnection(WAIT_TIMEOUT_MS)) {
            return next();
        }
    }
    else {
        reconnect();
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
