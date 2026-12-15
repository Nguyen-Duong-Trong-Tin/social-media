import { ApiError, Content, GenerateContentConfig, GoogleGenAI } from "@google/genai";

export interface ChatTurn {
  role: "user" | "model";
  content: string;
}

const DEFAULT_SYSTEM_PROMPT =
  "You are a helpful assistant. Answer in the same language as the user. Keep answers clear and concise.";
const MAX_HISTORY_TURNS = 20;

let client: GoogleGenAI | null = null;
const getClient = (): GoogleGenAI => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY");
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return client;
};

const getModel = (): string => process.env.GEMINI_MODEL || "gemini-2.5-flash";

// Khong luu gi vao database: lich su hoi thoai do frontend tu giu va gui len moi lan.
const chat = async ({
  message,
  history = [],
  system,
}: {
  message: string;
  history?: ChatTurn[];
  system?: string;
}): Promise<{ reply: string; model: string }> => {
  const model = getModel();

  const contents: Content[] = history.slice(-MAX_HISTORY_TURNS).map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.content }],
  }));
  contents.push({ role: "user", parts: [{ text: message }] });

  const config: GenerateContentConfig = {
    systemInstruction: system || DEFAULT_SYSTEM_PROMPT,
    maxOutputTokens: 4096,
  };
  // Tat "thinking" o dong flash 2.5 de tra loi nhanh, tranh bi timeout tren Vercel.
  if (model.startsWith("gemini-2.5-flash")) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }

  const response = await getClient().models.generateContent({
    model,
    contents,
    config,
  });

  return { reply: response.text?.trim() || "", model };
};

// Doi loi tu Gemini sang HTTP status + thong bao de tra ve cho frontend.
const toHttpError = (error: unknown): { status: number; message: string } => {
  if (error instanceof Error && error.message === "Missing GEMINI_API_KEY") {
    return { status: 503, message: "AI is not configured on the server (GEMINI_API_KEY)" };
  }
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return { status: 429, message: "AI quota exceeded, please try again later" };
    }
    if (error.status === 400) {
      return { status: 400, message: "AI rejected the request" };
    }
    return { status: 502, message: "AI service is unavailable, please try again" };
  }

  return { status: 500, message: "Something went wrong." };
};

const aiService = {
  chat,
  toHttpError,
};
export default aiService;
