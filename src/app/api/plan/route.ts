import { runSaturdayAgent } from "@/lib/agent/orchestrator";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { RawPlannerRequestSchema, type SSEEvent } from "@/lib/types";

export const maxDuration = 60;

const MAX_BODY_BYTES = 12 * 1024; // 12 KB

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = checkRateLimit(ip);

  if (!rate.allowed) {
    return new Response(
      JSON.stringify({
        error: `Too many requests. Please wait ${rate.retryAfterSeconds}s before trying again.`,
        retryAfterSeconds: rate.retryAfterSeconds,
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": "0",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader && Number(contentLengthHeader) > MAX_BODY_BYTES) {
    return new Response(
      JSON.stringify({ error: "Request payload too large (max 12 KB)." }),
      {
        status: 413,
        headers: {
          "Content-Type": "application/json",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return new Response(
      JSON.stringify({ error: "Unable to read request body." }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return new Response(
      JSON.stringify({ error: "Request payload too large (max 12 KB)." }),
      {
        status: 413,
        headers: {
          "Content-Type": "application/json",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON request body." }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  const validation = RawPlannerRequestSchema.safeParse(parsedJson);
  if (!validation.success) {
    return new Response(
      JSON.stringify({
        error: "Invalid request fields or input exceeds allowed length.",
      }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: SSEEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // Stream closed by client
        }
      };

      try {
        await runSaturdayAgent(validation.data, send);
      } catch (err) {
        send({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Unexpected agent execution error.",
        });
      } finally {
        send({ type: "done" });
        try {
          controller.close();
        } catch {
          // Ignore double close
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-RateLimit-Limit": String(rate.limit),
      "X-RateLimit-Remaining": String(rate.remaining),
      "X-Content-Type-Options": "nosniff",
    },
  });
}
