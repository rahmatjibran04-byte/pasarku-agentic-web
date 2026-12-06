// eval/mock-router.mjs — local SCRIPTED (mock) OpenAI-compatible router for the
// browser peer-load demo (eval/browser-peer-load.mjs).
//
// This is NOT a real model and NOT a real provider. It replays a fixed script
// of tool calls and answers for one demo conversation: the hub asks Sayur Segar
// for stock, the peer reads its own catalog, and both sides answer from the
// REAL tool results they receive — the numbers in the answers are parsed out
// of the tool results, never invented. Every decision is logged (GET /__log).
//
// The key it receives is the documented sentinel fake key
// sk-test-PASARKU-7f3a9c1e, never a real key. Nothing here leaves this machine.
//
// Run: node eval/mock-router.mjs [--port 8091]
// Endpoints: POST /v1/chat/completions (SSE), GET /__log, GET /__health.
import { createServer } from "node:http";

const PORT = Number(process.argv.includes("--port") ? process.argv[process.argv.indexOf("--port") + 1] : 8091);
const MODEL = "neuro-san-mock-scripted";
const log = { startedAt: new Date().toISOString(), model: MODEL, requests: [] };

function toolNamesOf(tools) {
  return (tools || []).map((tool) => tool?.function?.name).filter(Boolean);
}

function toolResultsOf(messages) {
  return (messages || []).filter((message) => message?.role === "tool");
}

function parseToolContent(message) {
  try {
    return JSON.parse(message.content);
  } catch {
    return message.content;
  }
}

/**
 * Decide the scripted reply for one chat-completions request.
 *
 * The script is keyed on the tools offered and the tool results already in
 * the conversation, so the same server answers both the hub's agent and the
 * peer's agent without knowing which is which.
 */
function decide(body) {
  const tools = toolNamesOf(body.tools);
  const results = toolResultsOf(body.messages);
  const called = results.map((message) => message.name).filter(Boolean);
  const last = results.length ? results[results.length - 1] : null;

  if (tools.includes("sayur_segar") && !called.includes("sayur_segar")) {
    return {
      decision: "hub asks peer sayur_segar for stock",
      toolCalls: [
        {
          id: "call_mock_sayur",
          type: "function",
          function: {
            name: "sayur_segar",
            arguments: JSON.stringify({ request: "Cek stok: 2 kg wortel, 1 kg tomat. Berapa totalnya?" }),
          },
        },
      ],
    };
  }
  if (tools.includes("website_get_shop_state") && !called.includes("website_get_shop_state")) {
    return {
      decision: "peer reads its own catalog with website_get_shop_state",
      toolCalls: [
        {
          id: "call_mock_state",
          type: "function",
          function: { name: "website_get_shop_state", arguments: JSON.stringify({}) },
        },
      ],
    };
  }
  if (last && last.name === "website_get_shop_state") {
    // Answer from the REAL tool result: parse the catalog out of it and add
    // up the two lines the hub asked about. Nothing here is invented.
    const state = parseToolContent(last);
    // The runtime wraps the action result as {status, result: {...}}; the
    // shop's catalog lives under result.catalog.
    const items = state?.result?.catalog || state?.result?.items || state?.items || state?.catalog || [];
    const byId = new Map(items.map((item) => [item.id, item]));
    const wortel = byId.get("wortel");
    const tomat = byId.get("tomat");
    if (!wortel || !tomat) {
      return {
        decision: "peer cannot answer: wortel/tomat missing from its own catalog result",
        content: "Maaf, saya tidak menemukan wortel atau tomat di katalog saya.",
      };
    }
    const total = wortel.price * 2 + tomat.price * 1;
    return {
      decision: "peer answers from its own catalog result",
      content:
        `Stok tersedia: Wortel ${wortel.priceText || `Rp${wortel.price}`}/${wortel.unit} (stok ${wortel.stock}), ` +
        `Tomat ${tomat.priceText || `Rp${tomat.price}`}/${tomat.unit} (stok ${tomat.stock}). ` +
        `Total 2 kg wortel + 1 kg tomat = Rp${total.toLocaleString("id-ID")}.`,
    };
  }
  if (last && last.name === "sayur_segar") {
    const peerReply = parseToolContent(last);
    const text = typeof peerReply === "string" ? peerReply : peerReply?.text || JSON.stringify(peerReply);
    return {
      decision: "hub reports the peer's answer",
      content: `Sayur Segar menjawab: ${text}`,
    };
  }
  return {
    decision: "fallback: no scripted step matches",
    content: "(mock) Saya tidak punya langkah naskah untuk pesan ini.",
  };
}

function sseChunk(delta, finishReason) {
  const payload = {
    id: `chatcmpl-mock-${Date.now()}`,
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model: MODEL,
    choices: [{ index: 0, delta, finish_reason: finishReason || null }],
  };
  return `data: ${JSON.stringify(payload)}\n\n`;
}

const server = createServer((request, response) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };
  if (request.method === "OPTIONS") {
    response.writeHead(204, cors);
    response.end();
    return;
  }
  if (request.method === "GET" && request.url === "/__health") {
    response.writeHead(200, { "Content-Type": "application/json", ...cors });
    response.end(JSON.stringify({ ok: true, model: MODEL, mock: true }));
    return;
  }
  if (request.method === "GET" && request.url === "/__log") {
    response.writeHead(200, { "Content-Type": "application/json", ...cors });
    response.end(JSON.stringify(log, null, 2));
    return;
  }
  if (request.method === "POST" && request.url === "/v1/chat/completions") {
    let bodyText = "";
    request.on("data", (chunk) => {
      bodyText += chunk;
    });
    request.on("end", () => {
      let body = {};
      try {
        body = JSON.parse(bodyText);
      } catch {
        response.writeHead(400, { "Content-Type": "application/json", ...cors });
        response.end(JSON.stringify({ error: "invalid JSON" }));
        return;
      }
      const reply = decide(body);
      log.requests.push({
        at: new Date().toISOString(),
        model: body.model,
        toolsOffered: toolNamesOf(body.tools),
        toolResultsSoFar: toolResultsOf(body.messages).map((message) => message.name),
        lastToolResultContent: toolResultsOf(body.messages).length
          ? String(toolResultsOf(body.messages)[toolResultsOf(body.messages).length - 1].content || "").slice(0, 800)
          : null,
        decision: reply.decision,
        toolCalls: (reply.toolCalls || []).map((call) => call.function.name),
        hasAuthHeader: Boolean(request.headers.authorization),
      });
      response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        ...cors,
      });
      if (reply.toolCalls) {
        response.write(sseChunk({ tool_calls: reply.toolCalls.map((call) => ({ index: 0, ...call })) }, null));
        response.write(sseChunk({}, "tool_calls"));
      } else {
        response.write(sseChunk({ content: reply.content, role: "assistant" }, null));
        response.write(sseChunk({}, "stop"));
      }
      response.write("data: [DONE]\n\n");
      response.end();
    });
    return;
  }
  response.writeHead(404, { "Content-Type": "application/json", ...cors });
  response.end(JSON.stringify({ error: "not found" }));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock router (scripted, NOT a real model) on http://127.0.0.1:${PORT}/v1 — model ${MODEL}`);
});
