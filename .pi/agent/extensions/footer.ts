import { execSync } from "node:child_process";
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth, type Component, type TUI } from "@earendil-works/pi-tui";

const PATH_MAX_WIDTH = 48;
const CONTEXT_BAR_WIDTH = 8;
const HORIZONTAL_PADDING = 1;

interface GitStatus {
	branch: string | null;
	ahead: number;
	behind: number;
	additions: number;
	deletions: number;
}

function formatCwd(cwd: string): string {
	const home = process.env.HOME || process.env.USERPROFILE;
	if (!home) return cwd;

	const resolvedCwd = resolve(cwd);
	const resolvedHome = resolve(home);
	const relativeToHome = relative(resolvedHome, resolvedCwd);
	const isInsideHome =
		relativeToHome === "" ||
		(relativeToHome !== ".." && !relativeToHome.startsWith(`..${sep}`) && !isAbsolute(relativeToHome));
	return isInsideHome ? (relativeToHome === "" ? "~" : `~${sep}${relativeToHome}`) : cwd;
}

function truncateMiddle(value: string, maxWidth: number): string {
	if (visibleWidth(value) <= maxWidth) return value;
	if (maxWidth <= 1) return "…".slice(0, maxWidth);

	const available = maxWidth - 1;
	const startLength = Math.ceil(available * 0.6);
	const endLength = available - startLength;
	return `${value.slice(0, startLength)}…${endLength > 0 ? value.slice(-endLength) : ""}`;
}

function shortenPath(path: string, maxWidth: number): string {
	const width = Math.max(1, maxWidth);
	if (visibleWidth(path) <= width) return path;
	if (width <= 2) return truncateToWidth(path, width, "");

	const slash = path.includes("/") ? "/" : sep;
	const isHomePath = path.startsWith(`~${slash}`);
	const isAbsolutePath = path.startsWith(slash);
	const body = isHomePath ? path.slice(2) : isAbsolutePath ? path.slice(1) : path;
	const parts = body.split(slash).filter(Boolean);
	const collapsedPrefix = isHomePath ? `~${slash}…${slash}` : isAbsolutePath ? `${slash}…${slash}` : `…${slash}`;

	for (const tailCount of [2, 1]) {
		if (parts.length < tailCount) continue;
		const candidate = `${collapsedPrefix}${parts.slice(-tailCount).join(slash)}`;
		if (visibleWidth(candidate) <= width) return candidate;
	}

	const basename = parts.at(-1) || path;
	const availableForBasename = Math.max(1, width - visibleWidth(collapsedPrefix));
	return `${collapsedPrefix}${truncateMiddle(basename, availableForBasename)}`;
}

function formatProvider(provider: string | undefined): string {
	if (!provider) return "no provider";
	if (provider === "vercel-ai-gateway") return "vercel";
	if (provider === "openai-codex") return "codex";
	return provider.toLowerCase();
}

function formatModel(modelId: string | undefined): string {
	if (!modelId) return "no-model";
	return modelId.split("/").pop() || modelId;
}

function formatContextWindow(tokens: number): string {
	if (!Number.isFinite(tokens) || tokens <= 0) return "?";
	if (tokens >= 1_000_000) {
		const millions = tokens / 1_000_000;
		return `${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1).replace(/\.0$/, "")}M`;
	}
	if (tokens >= 100_000) return `${Math.round(tokens / 10_000) * 10}k`;
	if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}k`;
	return `${Math.round(tokens)}`;
}

function thinkingColor(level: string): "thinkingOff" | "thinkingMinimal" | "thinkingLow" | "thinkingMedium" | "thinkingHigh" | "thinkingXhigh" | "thinkingMax" {
	switch (level) {
		case "minimal":
			return "thinkingMinimal";
		case "low":
			return "thinkingLow";
		case "medium":
			return "thinkingMedium";
		case "high":
			return "thinkingHigh";
		case "xhigh":
			return "thinkingXhigh";
		case "max":
			return "thinkingMax";
		default:
			return "thinkingOff";
	}
}

function parseGitStatus(output: string): Pick<GitStatus, "branch" | "ahead" | "behind"> {
	let branch: string | null = null;
	let ahead = 0;
	let behind = 0;

	for (const line of output.split("\n")) {
		if (!line) continue;
		if (line.startsWith("# branch.head ")) {
			const head = line.slice("# branch.head ".length).trim();
			branch = head && head !== "(detached)" ? head : null;
			continue;
		}
		if (line.startsWith("# branch.ab ")) {
			const match = line.match(/^# branch\.ab \+(\d+) -(\d+)$/);
			if (match) {
				ahead = Number.parseInt(match[1], 10) || 0;
				behind = Number.parseInt(match[2], 10) || 0;
			}
		}
	}

	return { branch, ahead, behind };
}

function parseGitDiffStats(output: string): Pick<GitStatus, "additions" | "deletions"> {
	let additions = 0;
	let deletions = 0;

	for (const line of output.split("\n")) {
		const [added, removed] = line.split("\t");
		const addedCount = Number.parseInt(added, 10);
		const removedCount = Number.parseInt(removed, 10);
		if (Number.isFinite(addedCount)) additions += addedCount;
		if (Number.isFinite(removedCount)) deletions += removedCount;
	}

	return { additions, deletions };
}

function readGitStatus(cwd: string): GitStatus | null {
	try {
		const statusOutput = execSync("git status --porcelain=v2 --branch 2>/dev/null", {
			cwd,
			encoding: "utf8",
			timeout: 1000,
		});
		const diffOutput = execSync("git diff --numstat --no-ext-diff 2>/dev/null", {
			cwd,
			encoding: "utf8",
			timeout: 1000,
		});
		return { ...parseGitStatus(statusOutput.trimEnd()), ...parseGitDiffStats(diffOutput.trimEnd()) };
	} catch {
		return null;
	}
}

function sameGitStatus(a: GitStatus | null, b: GitStatus | null): boolean {
	if (a === b) return true;
	if (!a || !b) return false;
	return (
		a.branch === b.branch &&
		a.ahead === b.ahead &&
		a.behind === b.behind &&
		a.additions === b.additions &&
		a.deletions === b.deletions
	);
}

export default function footerExtension(pi: ExtensionAPI) {
	let activeTui: TUI | undefined;
	let gitStatus: GitStatus | null = null;
	let activeCwd = "";
	const refresh = () => activeTui?.requestRender();

	function refreshGit(): void {
		const next = activeCwd ? readGitStatus(activeCwd) : null;
		if (!sameGitStatus(gitStatus, next)) {
			gitStatus = next;
			refresh();
		}
	}

	pi.on("model_select", refresh);
	pi.on("thinking_level_select", refresh);
	pi.on("session_info_changed", refresh);

	pi.on("session_start", (_event, ctx) => {
		if (!ctx.hasUI) return;
		activeCwd = ctx.sessionManager.getCwd();
		gitStatus = readGitStatus(activeCwd);

		ctx.ui.setFooter((tui, theme, footerData): Component => {
			activeTui = tui;
			const unsubscribeBranch = footerData.onBranchChange(refreshGit);

			const dimSeparator = ` ${theme.fg("dim", "⋅")} `;

			function renderContext(barWidth = CONTEXT_BAR_WIDTH, includeBar = true): string {
				const usage = ctx.getContextUsage();
				const percent = usage?.percent;
				const normalized = percent ?? 0;
				const label = percent === null || percent === undefined ? "?" : `${Math.round(percent)}%`;
				const color = normalized >= 90 ? "error" : normalized >= 70 ? "warning" : normalized >= 50 ? "accent" : "success";
				const percentage = theme.fg(percent === null || percent === undefined ? "muted" : color, label);
				const contextWindow = formatContextWindow(usage?.contextWindow ?? ctx.model?.contextWindow ?? 0);
				const summary = `${percentage} ${theme.fg("dim", "of")} ${theme.fg("muted", contextWindow)}`;
				if (!includeBar) return summary;

				const filled = percent === null || percent === undefined ? 0 : Math.round((Math.min(100, normalized) / 100) * barWidth);
				const bar = theme.fg(color, "━".repeat(filled)) + theme.fg("dim", "─".repeat(barWidth - filled));
				return `${bar} ${summary}`;
			}

			function renderLeft(width: number): string {
				const sessionName = ctx.sessionManager.getSessionName();
				const name = sessionName ? theme.fg("accent", sessionName) : undefined;
				const model = theme.fg("text", formatModel(ctx.model?.id));
				const provider = theme.fg("dim", formatProvider(ctx.model?.provider));
				const modelAndProvider = `${model} ${provider}`;
				const level = pi.getThinkingLevel();
				const thinking = theme.fg(thinkingColor(level), level);
				const context = renderContext(0, false);

				const variants = [
					[name, modelAndProvider, thinking, context],
					[name, model, thinking, context],
				].map((parts) => parts.filter((part): part is string => Boolean(part)));
				for (const parts of variants) {
					const value = parts.join(dimSeparator);
					if (visibleWidth(value) <= width) return value;
				}
				return truncateToWidth(variants.at(-1)!.join(dimSeparator), width, theme.fg("dim", "…"));
			}

			function renderGit(): string {
				if (!gitStatus?.branch) return "";
				let value = theme.fg("accent", gitStatus.branch);
				if (gitStatus.additions) value += theme.fg("success", ` +${gitStatus.additions}`);
				if (gitStatus.deletions) value += theme.fg("error", ` -${gitStatus.deletions}`);
				if (gitStatus.ahead) value += theme.fg("success", ` ↑${gitStatus.ahead}`);
				if (gitStatus.behind) value += theme.fg("error", ` ↓${gitStatus.behind}`);
				return value;
			}

			function renderLocation(maxWidth: number): string {
				const git = renderGit();
				const gitWidth = visibleWidth(git);
				const gapWidth = git ? 1 : 0;
				const pathWidth = Math.max(1, Math.min(PATH_MAX_WIDTH, maxWidth - gitWidth - gapWidth));
				const path = theme.fg("muted", shortenPath(formatCwd(ctx.sessionManager.getCwd()), pathWidth));
				return git ? `${path} ${git}` : path;
			}

			function padLine(content: string, width: number): string {
				if (width <= HORIZONTAL_PADDING * 2) return " ".repeat(Math.max(0, width));
				const innerWidth = width - HORIZONTAL_PADDING * 2;
				const fitted = truncateToWidth(content, innerWidth, theme.fg("dim", "…"));
				const trailing = " ".repeat(Math.max(0, innerWidth - visibleWidth(fitted)));
				return `${" ".repeat(HORIZONTAL_PADDING)}${fitted}${trailing}${" ".repeat(HORIZONTAL_PADDING)}`;
			}

			return {
				dispose() {
					unsubscribeBranch();
					activeTui = undefined;
				},
				invalidate() {},
				render(width: number): string[] {
					if (width <= 0) return [""];
					const innerWidth = Math.max(1, width - HORIZONTAL_PADDING * 2);
					const left = renderLeft(innerWidth);
					const leftWidth = visibleWidth(left);
					const gitWidth = visibleWidth(renderGit());
					const preferredLocation = renderLocation(PATH_MAX_WIDTH + gitWidth + (gitWidth ? 1 : 0));
					const preferredLocationWidth = visibleWidth(preferredLocation);
					const minimumGap = 2;

					if (leftWidth + minimumGap + preferredLocationWidth <= innerWidth) {
						const gap = " ".repeat(innerWidth - leftWidth - preferredLocationWidth);
						return [padLine(`${left}${gap}${preferredLocation}`, width)];
					}

					const location = renderLocation(innerWidth);
					return [padLine(left, width), padLine(location, width)];
				},
			};
		});
	});

	pi.on("turn_end", refreshGit);
}
