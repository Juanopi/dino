"use client";

import { useEffect, useRef, useState } from "react";
import type { Message } from "@/types/message";

export default function DinoChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const submitUserMessage = async (content: string) => {
    if (!content.trim() || loading) return;

    const userMessage: Message = {
      role: "user",
      content,
    };

    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: updatedMessages,
        }),
      });

      const data = await res.json();

      if (data?.error) {
        throw new Error(data.error);
      }

      const assistantMessage: Message = {
        role: "assistant",
        content: data.reply || "Dino no respondió.",
      };

      setMessages([...updatedMessages, assistantMessage]);
    } catch (error: any) {
      const errorMessage: Message = {
        role: "assistant",
        content: error?.message || "Ocurrió un error al enviar el mensaje.",
      };

      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = () => submitUserMessage(input).then(() => setInput(""));

  const handleFileSelect = async (file?: File | null) => {
    const f = file;
    if (!f) return;
    if (f.size > MAX_FILE_SIZE) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `El archivo ${f.name} excede el límite de ${Math.round(
            MAX_FILE_SIZE / (1024 * 1024)
          )} MB. Elige un archivo más pequeño.`,
        },
      ]);
      return;
    }

    // Read file as text for supported types; otherwise as data URL
    const isText =
      f.type.startsWith("text/") || f.type === "application/json" || f.name.toLowerCase().endsWith(".csv") || f.type === "text/csv";

    const reader = new FileReader();

    reader.onload = async () => {
      let body: any = { name: f.name, type: f.type };

      if (isText) {
        body.content = String(reader.result || "");
        body.isBase64 = false;
      } else {
        // data URL
        const dataUrl = String(reader.result || "");
        const base64 = dataUrl.split(",")[1] ?? dataUrl;
        body.content = base64;
        body.isBase64 = true;
      }

      setUploadProgress(0);
      setLoading(true);

      try {
        const payload = JSON.stringify(body);

        const uploadWithProgress = (payloadStr: string) =>
          new Promise<any>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("POST", "/api/upload");
            xhr.setRequestHeader("Content-Type", "application/json");

            xhr.upload.onprogress = (e) => {
              if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100);
                setUploadProgress(percent);
              }
            };

            xhr.onload = () => {
              try {
                const status = xhr.status;
                if (status >= 200 && status < 300) {
                  const json = JSON.parse(xhr.responseText || "{}");
                  resolve(json);
                } else {
                  reject(new Error(xhr.responseText || xhr.statusText));
                }
              } catch (err) {
                reject(err);
              }
            };

            xhr.onerror = () => reject(new Error("Network error during upload"));
            xhr.send(payloadStr);
          });

        const data = await uploadWithProgress(payload);

        setUploadProgress(null);
        setLoading(false);

        if (data?.error) {
          throw new Error(data.error);
        }

        let messageContent = "";

        if (data.extractedText) {
          messageContent = `He subido el archivo: ${f.name}\n\n${data.extractedText}`;
        } else {
          messageContent = `He subido el archivo: ${f.name}. ${data.message ?? ""}`;
        }

        // Enviar al flujo de chat
        await submitUserMessage(messageContent);
      } catch (err: any) {
        setUploadProgress(null);
        setLoading(false);
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: `Error al subir archivo: ${err?.message || err}` },
        ]);
      }
    };

    if (isText) reader.readAsText(f);
    else reader.readAsDataURL(f);
  };

  const triggerFilePicker = () => fileInputRef.current?.click();

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-[0_30px_90px_-50px_rgba(15,23,42,0.8)] backdrop-blur-lg">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight text-white">Dino</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                Un asistente educativo claro y simple que te acompaña en el estudio y la programación.
              </p>
            </div>
            <div className="rounded-full bg-emerald-500/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
              Modo educativo
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-slate-900/90 p-5 shadow-xl shadow-black/20">
          <div className="mb-5 flex items-center justify-between gap-4 rounded-3xl bg-slate-950/80 px-4 py-3 text-sm text-slate-400">
            <span>Historial de conversación</span>
            <span>{messages.length} mensaje{messages.length === 1 ? "" : "s"}</span>
          </div>

          <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-1 pb-2">
            {messages.length === 0 ? (
              <div className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 text-slate-400">
                Escribe algo para que Dino te ayude con tus tareas y dudas.
              </div>
            ) : (
              messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-3xl p-4 shadow-sm ${
                      message.role === "user"
                        ? "bg-emerald-500/15 text-slate-100"
                        : "bg-slate-800/90 text-slate-100"
                    }`}
                  >
                    <p className="mb-2 text-xs uppercase tracking-[0.15em] text-slate-500">
                      {message.role === "user" ? "Tú" : "Dino"}
                    </p>
                    <p className="whitespace-pre-wrap leading-7">{message.content}</p>
                  </div>
                </div>
              ))
            )}
            <div ref={scrollRef} />
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
            />

            <input
              type="text"
              className="flex-1 rounded-3xl border border-slate-800/80 bg-slate-950/80 px-5 py-4 text-slate-100 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hazle una pregunta a Dino..."
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  sendMessage();
                }
              }}
            />

            <div className="flex gap-2">
              <button
                onClick={triggerFilePicker}
                className="inline-flex items-center gap-2 rounded-3xl border border-slate-800/80 bg-slate-800/60 px-4 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800/70"
                title="Adjuntar archivo"
              >
                Adjuntar
              </button>

              <button
                onClick={sendMessage}
                disabled={loading}
                className="inline-flex items-center justify-center rounded-3xl bg-emerald-500 px-6 py-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700"
              >
                {loading ? "Enviando..." : "Enviar"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
