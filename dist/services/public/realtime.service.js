"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
const Ably = __importStar(require("ably"));
// Realtime cho hoi dap theo bai dang (docs/PLAN-hoi-dap-theo-bai.md muc 3.4).
// Vercel khong giu ket noi WebSocket nen dung Ably: backend ghi DB xong thi day su kien len kenh,
// trinh duyet nghe kenh bang token chi co quyen subscribe + presence (khong publish duoc).
// PUBLIC_REALTIME = ably | none; khong khai: co ABLY_API_KEY thi ably, khong thi none.
// Doc bien moi truong luc goi ham, khong doc luc import.
// Day len Ably qua mang: cho toi da chung nay roi bo qua (request cua nguoi dung khong bi treo lau)
const PUBLISH_TIMEOUT_MS = 4000;
// Token cho trinh duyet song 60 phut; het han thi SDK tu goi lai authCallback
const TOKEN_TTL_MS = 60 * 60 * 1000;
// Day loi 1 lan thi bo qua Ably trong 30 giay (Ably su co: nguoi gui khong phai cho moi lan;
// trinh duyet da tu hoi lai server khi mat ket noi realtime)
const PAUSE_AFTER_ERROR_MS = 30 * 1000;
let pausedUntil = 0;
const getMode = () => {
    const mode = (process.env.PUBLIC_REALTIME || "").trim().toLowerCase();
    if (mode === "none")
        return "none";
    if (mode === "ably")
        return process.env.ABLY_API_KEY ? "ably" : "none";
    return process.env.ABLY_API_KEY ? "ably" : "none";
};
const isEnabled = () => getMode() === "ably";
// 1 client REST cho moi khoa (doi khoa thi tao lai)
let client = null;
let clientKey = "";
const getClient = () => {
    const key = process.env.ABLY_API_KEY;
    if (!client || clientKey !== key) {
        client = new Ably.Rest({
            key,
            httpRequestTimeout: 3000,
            httpMaxRetryDuration: PUBLISH_TIMEOUT_MS,
        });
        clientKey = key;
    }
    return client;
};
// Kenh hoi dap cua 1 bai: qa:<app>:<postId>
const channelName = (app, postId) => `qa:${app}:${String(postId)}`;
// Day 1 su kien. Khong nem loi ra ngoai: loi / qua thoi gian chi ghi log, request van thanh cong.
const publish = (app, postId, name, data) => __awaiter(void 0, void 0, void 0, function* () {
    if (!isEnabled() || Date.now() < pausedUntil) {
        return false;
    }
    const channel = channelName(app, postId);
    let timer;
    try {
        yield Promise.race([
            getClient().channels.get(channel).publish(name, data),
            new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error("Ably publish timed out")), PUBLISH_TIMEOUT_MS);
            }),
        ]);
        return true;
    }
    catch (error) {
        pausedUntil = Date.now() + PAUSE_AFTER_ERROR_MS;
        console.error(`Public realtime publish ${name} to ${channel} error (skip Ably for ${PAUSE_AFTER_ERROR_MS / 1000}s):`, error);
        return false;
    }
    finally {
        clearTimeout(timer);
    }
});
// Token cho trinh duyet nghe 1 kenh (subscribe + presence), clientId = userKey (ma an danh).
// Ky tai server bang khoa Ably, khong goi mang.
const createTokenRequest = (app, postId, userKey) => __awaiter(void 0, void 0, void 0, function* () {
    const channel = channelName(app, postId);
    const tokenRequest = yield getClient().auth.createTokenRequest({
        clientId: userKey,
        capability: JSON.stringify({ [channel]: ["subscribe", "presence"] }),
        ttl: TOKEN_TTL_MS,
    });
    return { channel, tokenRequest };
});
const realtimeService = {
    isEnabled,
    channelName,
    publish,
    createTokenRequest,
};
exports.default = realtimeService;
