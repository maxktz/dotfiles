import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

function installFixedPromptBorder(ctx: any) {
  const themeName = ctx.ui.theme.name;
  const concreteTheme = themeName ? ctx.ui.getTheme(themeName) : undefined;
  const sample = concreteTheme ?? ctx.ui.theme;
  const proto = Object.getPrototypeOf(sample) as { getThinkingBorderColor?: unknown };

  proto.getThinkingBorderColor = function (this: { fg(color: string, text: string): string }) {
    return (text: string) => this.fg("borderMuted", text);
  };
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", (_event, ctx) => installFixedPromptBorder(ctx));
  pi.on("thinking_level_select", (_event, ctx) => installFixedPromptBorder(ctx));
  pi.on("model_select", (_event, ctx) => installFixedPromptBorder(ctx));
}
