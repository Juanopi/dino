export type Message = {
  role: "user" | "assistant";
  content: string;
};

export const isMessage = (value: unknown): value is Message => {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;

  return (
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string"
  );
};
