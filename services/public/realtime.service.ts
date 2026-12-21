import * as Ably from "ably";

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

type RealtimeMode = "ably" | "none";

const getMode = (): RealtimeMode => {
  const mode = (process.env.PUBLIC_REALTIME || "").trim().toLowerCase();
  if (mode === "none") return "none";
  if (mode === "ably") return process.env.ABLY_API_KEY ? "ably" : "none";
  return process.env.ABLY_API_KEY ? "ably" : "none";
};

const isEnabled = () => getMode() === "ably";

// 1 client REST cho moi khoa (doi khoa thi tao lai)
let client: Ably.Rest | null = null;
let clientKey = "";
const getClient = (): Ably.Rest => {
  const key = process.env.ABLY_API_KEY as string;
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
const channelName = (app: string, postId: unknown) => `qa:${app}:${String(postId)}`;

// Day 1 su kien. Khong nem loi ra ngoai: loi / qua thoi gian chi ghi log, request van thanh cong.
const publish = async (app: string, postId: unknown, name: string, data: unknown): Promise<boolean> => {
  if (!isEnabled() || Date.now() < pausedUntil) {
    return false;
  }

  const channel = channelName(app, postId);
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      getClient().channels.get(channel).publish(name, data),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Ably publish timed out")), PUBLISH_TIMEOUT_MS);
      }),
    ]);
    return true;
  } catch (error) {
    pausedUntil = Date.now() + PAUSE_AFTER_ERROR_MS;
    console.error(
      `Public realtime publish ${name} to ${channel} error (skip Ably for ${PAUSE_AFTER_ERROR_MS / 1000}s):`,
      error,
    );
    return false;
  } finally {
    clearTimeout(timer);
  }
};

// Token cho trinh duyet nghe 1 kenh (subscribe + presence), clientId = userKey (ma an danh).
// Ky tai server bang khoa Ably, khong goi mang.
const createTokenRequest = async (app: string, postId: unknown, userKey: string) => {
  const channel = channelName(app, postId);
  const tokenRequest = await getClient().auth.createTokenRequest({
    clientId: userKey,
    capability: JSON.stringify({ [channel]: ["subscribe", "presence"] }),
    ttl: TOKEN_TTL_MS,
  });
  return { channel, tokenRequest };
};

const realtimeService = {
  isEnabled,
  channelName,
  publish,
  createTokenRequest,
};
export default realtimeService;
