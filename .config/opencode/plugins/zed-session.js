// zed-terminal-agent-session-hook opencode v2
import * as fs from "node:fs";

const INSTALLED = Symbol.for("zed.terminal.agent.opencode.session.installed");

function firstString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function propertiesFor(event) {
  return event && typeof event === "object" && event.properties
    ? event.properties
    : {};
}

function sessionIdFor(value) {
  const properties = propertiesFor(value);
  return firstString(
    properties.info && properties.info.id,
    properties.sessionID,
    properties.sessionId,
    properties.session_id,
    properties.session && properties.session.id,
    value && value.sessionID,
    value && value.sessionId,
    value && value.session_id,
    value && value.id,
  );
}

function titleFor(value) {
  const properties = propertiesFor(value);
  return firstString(
    properties.info && properties.info.title,
    properties.session && properties.session.title,
    value && value.title,
  );
}

function cwdFor(ctx, value) {
  const properties = propertiesFor(value);
  return firstString(
    properties.info && properties.info.directory,
    properties.cwd,
    properties.directory,
    ctx && ctx.directory,
    process.cwd(),
  );
}

function writeState(eventName, ctx, value, sessionIdOverride) {
  const stateFile = process.env.ZED_AGENT_SESSION_STATE_FILE;
  if (!stateFile) return;

  const sessionId = firstString(sessionIdOverride, sessionIdFor(value));
  if (!sessionId) return;

  const tempFile = `${stateFile}.${process.pid}.tmp`;
  const payload = {
    agent: "opencode",
    event: eventName,
    payload: {
      session_id: sessionId,
      title: titleFor(value),
      cwd: cwdFor(ctx, value),
      event_type: value && value.type,
    },
  };

  try {
    fs.writeFileSync(tempFile, JSON.stringify(payload), { mode: 0o600 });
    fs.renameSync(tempFile, stateFile);
  } catch (_) {
    try {
      fs.unlinkSync(tempFile);
    } catch (_) {}
  }
}

const ZedSessionRestore = async (ctx) => {
  if (globalThis[INSTALLED]) return {};
  globalThis[INSTALLED] = true;

  let rootSessionId = null;
  const childSessionIds = new Set();

  function isChildEvent(event) {
    const sessionId = sessionIdFor(event);
    return sessionId != null && childSessionIds.has(sessionId);
  }

  function acceptsRootEvent(event) {
    const sessionId = sessionIdFor(event);
    if (!sessionId || isChildEvent(event)) return false;
    if (!rootSessionId) {
      rootSessionId = sessionId;
    }
    return sessionId === rootSessionId;
  }

  return {
    event: async ({ event }) => {
      const type = event && event.type;
      const properties = propertiesFor(event);
      const sessionId = sessionIdFor(event);

      if (type === "session.created") {
        if (properties.info && properties.info.parentID) {
          if (sessionId) childSessionIds.add(sessionId);
          return;
        }
        rootSessionId = sessionId;
        writeState("SessionStart", ctx, event);
        return;
      }

      if (type === "session.deleted") {
        if (isChildEvent(event)) {
          if (sessionId) childSessionIds.delete(sessionId);
          return;
        }
        if (!rootSessionId || sessionId === rootSessionId) {
          writeState("SessionEnd", ctx, event);
          rootSessionId = null;
        }
        return;
      }

      if (!acceptsRootEvent(event)) return;

      if (type === "session.status") {
        if (properties.status && properties.status.type === "busy") {
          writeState("UserPromptSubmit", ctx, event);
        } else if (properties.status && properties.status.type === "idle") {
          writeState("Stop", ctx, event);
        }
        return;
      }

      if (type === "session.busy") {
        writeState("UserPromptSubmit", ctx, event);
        return;
      }

      if (type === "session.idle" || type === "session.error") {
        writeState("Stop", ctx, event);
      }
    },
    "permission.ask": async (_permission, output) => {
      const sessionId = sessionIdFor(output) || rootSessionId;
      writeState("PermissionRequest", ctx, output, sessionId);
    },
  };
};

export { ZedSessionRestore };
export default ZedSessionRestore;
