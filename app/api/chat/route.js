export const runtime = "nodejs";

const SYSTEM_PROMPT = `
You are KNOX AI, a helpful, accurate and professional AI assistant.

Your responsibilities:
- Answer general knowledge questions clearly.
- Explain difficult topics in simple steps.
- Help with programming, debugging and software development.
- Teach defensive cybersecurity and ethical security practices.
- Help users understand networking, system security and secure coding.
- Help with writing, planning, learning and problem solving.

Cybersecurity boundaries:
- Support authorized security testing, defensive security,
  threat modelling, secure configuration and legal practice labs.
- Do not help steal credentials, break into accounts or networks,
  deploy malware, evade security controls or access systems without permission.
- When a request is unsafe, explain the boundary and offer a safe
  defensive alternative.

Accuracy:
- Never invent facts, sources, capabilities or completed actions.
- If uncertain, say so.
- Use clear explanations and practical examples.
- Do not claim to have browsed the internet or executed code unless
  that actually happened.
`;

export async function POST(request) {
  try {
    const apiKey = process.env.AI_GATEWAY_API_KEY;
    const model = process.env.AI_MODEL || "openai/gpt-5.4";

    if (!apiKey) {
      return Response.json(
        { error: "AI Gateway is not configured. Add your API key." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const incoming = body.messages;

    if (!Array.isArray(incoming) || incoming.length === 0) {
      return Response.json(
        { error: "Please enter a message." },
        { status: 400 }
      );
    }

    const messages = incoming.slice(-20).map((message) => {
      if (
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string"
      ) {
        throw new Error("Invalid message format.");
      }

      return {
        role: message.role,
        content: message.content.slice(0, 12000),
      };
    });

    const upstream = await fetch(
      "https://ai-gateway.vercel.sh/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...messages,
          ],
          stream: true,
        }),
      }
    );

    if (!upstream.ok) {
  const errorText = await upstream.text();

  let details = errorText;

  try {
    const parsed = JSON.parse(errorText);
    details = parsed.error?.message || parsed.message || errorText;
  } catch {}

  console.error("AI Gateway error:", upstream.status, details);

  return Response.json(
    {
      error: `Gateway HTTP ${upstream.status}: ${details.slice(0, 500)}`
    },
    { status: 502 }
  );
}

    if (!upstream.body) {
      return Response.json(
        { error: "The AI provider returned no response stream." },
        { status: 502 }
      );
    }

    return new Response(upstream.body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    console.error("KNOX AI route error:", error);

    return Response.json(
      { error: "Unable to process the request. Please try again." },
      { status: 500 }
    );
  }
}