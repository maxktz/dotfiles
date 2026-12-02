// zed-terminal-agent-session-hook pi v1
import * as fs from "node:fs";
import type { AgentEndEvent, ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return null;
}

function textFromContent(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;
  const parts: string[] = [];
  for (const block of content) {
    if (!block || typeof block !== "object") continue;
    const typed = block as { type?: unknown; text?: unknown };
    if (typed.type === "text" && typeof typed.text === "string") parts.push(typed.text);
  }
  return parts.join("\n") || null;
}

function lastAssistantMessage(event: AgentEndEvent): string | undefined {
  for (let index = event.messages.length - 1; index >= 0; index -= 1) {
    const message = event.messages[index];
    if (!message || typeof message !== "object") continue;
    const typed = message as { role?: unknown; content?: unknown };
    if (typed.role !== "assistant") continue;
    const text = firstString(textFromContent(typed.content));
    if (text) return text;
  }
  return undefined;
}

function eventName(subcommand: string): string {
  switch (subcommand) {
    case "session-start": return "SessionStart";
    case "prompt-submit": return "UserPromptSubmit";
    case "stop": return "Stop";
    default: return subcommand;
  }
}

function writeState(subcommand: string, ctx: ExtensionContext, extra: Record<string, unknown> = {}): void {
  const stateFile = process.env.ZED_AGENT_SESSION_STATE_FILE;
  if (!stateFile) return;
  const sessionId = firstString(ctx.sessionManager.getSessionId());
  if (!sessionId) return;
  const payload = {
    agent: "pi",
    session_id: sessionId,
    cwd: firstString(ctx.cwd, process.cwd()) || process.cwd(),
    event: eventName(subcommand),
    subcommand,
    ...extra,
  };
  try {
    fs.writeFileSync(stateFile, JSON.stringify(payload), { mode: 0o600 });
  } catch (_) {}
}

export default function zedPiSessionExtension(pi: ExtensionAPI) {
  pi.on("session_start", async (_event, ctx) => {
    writeState("session-start", ctx);
  });

  pi.on("before_agent_start", async (event, ctx) => {
    writeState("prompt-submit", ctx, { prompt: event.prompt });
  });

  pi.on("agent_end", async (event, ctx) => {
    writeState("stop", ctx, { last_assistant_message: lastAssistantMessage(event) });
  });
}
