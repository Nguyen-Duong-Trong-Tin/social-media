import { NextFunction, Request, Response } from "express";

// Gioi han so request, luu trong bo nho.
// Tren Vercel moi instance co bo dem rieng nen day chi la gioi han "best effort",
// du de chan spam don gian vao API public (vd: dot quota Gemini).
// keyBy (tuy chon): khoa dem rieng, vd theo tai khoan (ca lop hoc dung chung 1 IP);
// tra chuoi rong / null thi dem theo IP. Khong truyen keyBy = dem theo IP nhu cu.
type RateLimitKey = (req: Request, res: Response) => string | null | undefined;

const clientIp = (req: Request): string => {
  const forwardedFor = req.headers["x-forwarded-for"];
  return (
    (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)
      ?.split(",")[0]
      .trim() ||
    req.ip ||
    "unknown"
  );
};

const rateLimit = ({
  windowMs,
  max,
  keyBy,
}: {
  windowMs: number;
  max: number;
  keyBy?: RateLimitKey;
}) => {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();

    if (hits.size > 5000) {
      hits.forEach((entry, key) => {
        if (entry.resetAt <= now) hits.delete(key);
      });
    }

    const key = (keyBy && keyBy(req, res)) || clientIp(req);

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count++;

    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader(
      "X-RateLimit-Remaining",
      String(Math.max(0, max - entry.count)),
    );

    if (entry.count > max) {
      res.setHeader(
        "Retry-After",
        String(Math.ceil((entry.resetAt - now) / 1000)),
      );
      return res.status(429).json({
        status: false,
        message: "Too many requests, please try again later",
      });
    }

    return next();
  };
};

export default rateLimit;
