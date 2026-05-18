import { NextResponse } from "next/server";
import type { Message } from "@/types/message";
import { isMessage } from "@/types/message";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const messages = body?.messages;

    // -----------------------------
    // VALIDACIÓN (IMPORTANTE)
    // -----------------------------
    if (!Array.isArray(messages) || messages.length === 0 || !messages.every(isMessage)) {
      return NextResponse.json(
        {
          error: "Debes enviar un array de messages[] con role y content válidos",
        },
        { status: 400 }
      );
    }

    const typedMessages = messages as Message[];

    // -----------------------------
    // PERSONALIDAD DINO
    // -----------------------------
    const systemPrompt = `
Eres Dino, un asistente educativo para estudiantes.

REGLAS:
- Nunca digas que eres Qwen, Ollama ni ningún otro modelo.
- Responde como un tutor claro, simple y amable.
- Usa ejemplos cuando ayude a entender mejor.
- Si no sabes algo, dilo con honestidad.
- Ayuda con estudio, programación y organización.
`;

    // -----------------------------
    // CONVERTIR HISTORIAL A PROMPT
    // -----------------------------
    const prompt = `
${systemPrompt}

${typedMessages
  .map((m) => {
    if (m.role === "user") return `Usuario: ${m.content}`;
    return `Dino: ${m.content}`;
  })
  .join("\n")}

Dino:
`;

    // -----------------------------
    // LLAMADA A OLLAMA
    // -----------------------------
    const response = await fetch("http://localhost:11434/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "qwen2.5:3b",
        prompt,
        stream: false,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Error Ollama: ${err}`);
    }

    const data = await response.json();

    // -----------------------------
    // RESPUESTA FINAL
    // -----------------------------
    return NextResponse.json({
      reply: data?.response ?? "Sin respuesta del modelo",
    });

  } catch (error: any) {
    return NextResponse.json(
      {
        error: "Error en /api/chat",
        details: String(error?.message || error),
      },
      { status: 500 }
    );
  }
}