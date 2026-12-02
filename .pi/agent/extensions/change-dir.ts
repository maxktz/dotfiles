import { existsSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, resolve } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { SessionManager } from "@earendil-works/pi-coding-agent";

function expandHome(input: string): string {
	if (input === "~") return homedir();
	if (input.startsWith("~/")) return resolve(homedir(), input.slice(2));
	return input;
}

function resolveTargetDir(input: string, cwd: string): string {
	const expanded = expandHome(input.trim());
	return isAbsolute(expanded) ? resolve(expanded) : resolve(cwd, expanded);
}

function createSessionForCwd(ctx: {
	cwd: string;
	sessionManager: {
		getSessionFile(): string | undefined;
		getBranch(): unknown[];
	};
}, targetCwd: string): string {
	const next = SessionManager.create(targetCwd);
	const sessionFile = next.getSessionFile();
	const header = next.getHeader();
	if (!sessionFile || !header) {
		throw new Error("Failed to create destination session");
	}

	const parentSession = ctx.sessionManager.getSessionFile();
	const nextHeader = parentSession ? { ...header, parentSession } : header;
	const branchEntries = ctx.sessionManager.getBranch();
	const lines = [JSON.stringify(nextHeader), ...branchEntries.map((entry) => JSON.stringify(entry))];
	writeFileSync(sessionFile, `${lines.join("\n")}\n`);
	return sessionFile;
}

export default function changeDirExtension(pi: ExtensionAPI) {
	pi.registerCommand("change-dir", {
		description: "Change pi's main working directory for this conversation",
		handler: async (args, ctx) => {
			await ctx.waitForIdle();

			let raw = args.trim();
			if (!raw && ctx.hasUI) {
				raw = (await ctx.ui.input("Change working directory", ctx.cwd))?.trim() ?? "";
			}
			if (!raw) {
				ctx.ui.notify("Usage: /change-dir <directory>", "warning");
				return;
			}

			const targetCwd = resolveTargetDir(raw, ctx.cwd);
			if (!existsSync(targetCwd)) {
				ctx.ui.notify(`Directory does not exist: ${targetCwd}`, "error");
				return;
			}
			if (!statSync(targetCwd).isDirectory()) {
				ctx.ui.notify(`Not a directory: ${targetCwd}`, "error");
				return;
			}
			if (targetCwd === ctx.cwd) {
				ctx.ui.notify(`Already in ${targetCwd}`, "info");
				return;
			}

			const nextSessionFile = createSessionForCwd(ctx, targetCwd);
			const result = await ctx.switchSession(nextSessionFile, {
				withSession: async (nextCtx) => {
					nextCtx.ui.notify(`Working directory changed to ${targetCwd}`, "info");
				},
			});

			if (result.cancelled) {
				ctx.ui.notify("Directory change cancelled", "warning");
			}
		},
	});
}
