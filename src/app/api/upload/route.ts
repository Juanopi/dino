import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const { name, type, content, isBase64 } = body as {
      name?: string;
      type?: string;
      content?: string;
      isBase64?: boolean;
    };

    if (!name || !type || !content) {
      return NextResponse.json({ error: "Faltan campos: name, type o content" }, { status: 400 });
    }

    // Solo extraemos texto para tipos soportados (texto, csv, json)
    if (
      type.startsWith("text/") ||
      type === "application/json" ||
      name.toLowerCase().endsWith(".csv") ||
      type === "text/csv"
    ) {
      // Si frontend envía base64 por error, no lo decodificamos aquí; asumimos texto plano.
      const text = content;

      // Si es CSV, generamos un pequeño resumen
      if (name.toLowerCase().endsWith(".csv") || type === "text/csv") {
        const lines = text.split(/\r?\n/).filter(Boolean);
        const headers = lines[0] ? lines[0].split(",") : [];
        const rows = lines.slice(1);

        return NextResponse.json({
          success: true,
          extractedText: text,
          summary: {
            rows: rows.length,
            columns: headers.length,
            headers,
          },
        });
      }

      if (type === "application/json") {
        try {
          const obj = JSON.parse(text);
          return NextResponse.json({ success: true, extractedText: JSON.stringify(obj, null, 2) });
        } catch (e) {
          // Fallback a texto sin formatear
        }
      }

      return NextResponse.json({ success: true, extractedText: text });
    }

    // Manejo específico para PDFs: si recibimos base64, intentamos extraer texto
    if (type === "application/pdf" || name.toLowerCase().endsWith(".pdf")) {
      try {
        if (!isBase64) {
          return NextResponse.json({
            success: true,
            message: "PDF recibido pero el contenido no está en base64. No se puede extraer texto.",
            name,
            type,
            isBase64: !!isBase64,
          });
        }

        // Decodificar base64 a buffer
        const base64 = content;
        const buffer = Buffer.from(base64, "base64");

        // Import dinamico para evitar errores si la dependencia no está instalada
        const pdfParse = (await import("pdf-parse")).default;

        const parsed: any = await pdfParse(buffer);

        return NextResponse.json({ success: true, extractedText: parsed?.text || "" });
      } catch (err: any) {
        return NextResponse.json(
          {
            success: false,
            message: "No se pudo extraer texto del PDF.",
            details: String(err?.message || err),
          },
          { status: 500 }
        );
      }
    }

    // Para imágenes u otros tipos no procesamos texto automáticamente
    return NextResponse.json({
      success: true,
      message: "Archivo recibido. No se extrajo texto automáticamente. Puedes adjuntarlo como referencia.",
      name,
      type,
      isBase64: !!isBase64,
    });
  } catch (error: any) {
    return NextResponse.json({ error: String(error?.message || error) }, { status: 500 });
  }
}
