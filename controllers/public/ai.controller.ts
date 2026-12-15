import { Request, Response } from "express";

import aiService, { ChatTurn } from "../../services/public/ai.service";

// POST /v1/public/ai/chat
const chat = async (req: Request, res: Response) => {
  try {
    const { message, history = [], system } = req.body as {
      message: string;
      history?: { role: string; content: string }[];
      system?: string;
    };

    const turns: ChatTurn[] = history
      .filter((turn) => turn.content.trim())
      .map((turn) => ({
        role: turn.role === "user" ? "user" : "model",
        content: turn.content,
      }));

    const { reply, model } = await aiService.chat({
      message: message.trim(),
      history: turns,
      system: system?.trim() || undefined,
    });

    return res.status(200).json({
      status: true,
      message: "OK",
      data: { reply, model },
    });
  } catch (error) {
    console.error("Public AI chat error:", error);
    const { status, message } = aiService.toHttpError(error);
    return res.status(status).json({ status: false, message });
  }
};

const aiController = {
  chat,
};
export default aiController;
