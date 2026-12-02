import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const LOCAL_AGENTS_FILE = "AGENTS.local.md";

type ContextFile = {
	path: string;
	content: string;
};

function discoverLocalAgentsFiles(cwd: string): ContextFile[] {
	const files: ContextFile[] = [];
	let currentDir = resolve(cwd);

	while (true) {
		const filePath = join(currentDir, LOCAL_AGENTS_FILE);

		if (existsSync(filePath)) {
			try {
				if (statSync(filePath).isFile()) {
					files.unshift({
						path: filePath,
						content: readFileSync(filePath, "utf8"),
					});
				}
			} catch {
				// Match Pi's context-file behavior: an unreadable optional file must not
				// prevent the agent from starting.
			}
		}

		const parentDir = dirname(currentDir);
		if (parentDir === currentDir) break;
		currentDir = parentDir;
	}

	return files;
}

function injectProjectContext(systemPrompt: string, files: ContextFile[]): string {
	const blocks = files
		.map(({ path, content }) => `<project_instructions path="${path}">\n${content}\n</project_instructions>\n\n`)
		.join("");
	const closingTag = "</project_context>";
	const closingIndex = systemPrompt.lastIndexOf(closingTag);

	if (closingIndex >= 0) {
		return `${systemPrompt.slice(0, closingIndex)}${blocks}${systemPrompt.slice(closingIndex)}`;
	}

	const contextSection = `\n\n<project_context>\n\nProject-specific instructions and guidelines:\n\n${blocks}</project_context>\n`;
	const cwdMarker = "\nCurrent working directory:";
	const cwdIndex = systemPrompt.lastIndexOf(cwdMarker);

	if (cwdIndex >= 0) {
		return `${systemPrompt.slice(0, cwdIndex)}${contextSection}${systemPrompt.slice(cwdIndex)}`;
	}

	return `${systemPrompt}${contextSection}`;
}

export default function agentsLocalExtension(pi: ExtensionAPI) {
	pi.on("before_agent_start", (event) => {
		const existingFiles = event.systemPromptOptions.contextFiles ?? [];
		const existingPaths = new Set(existingFiles.map((file) => resolve(file.path)));
		const localFiles = discoverLocalAgentsFiles(event.systemPromptOptions.cwd).filter(
			(file) => !existingPaths.has(resolve(file.path)) && !event.systemPrompt.includes(`path="${file.path}"`),
		);

		if (localFiles.length === 0) return;

		// Keep the structured options accurate for extensions that run after this one,
		// and inject the same project-context shape Pi uses for AGENTS.md.
		event.systemPromptOptions.contextFiles = [...existingFiles, ...localFiles];

		return {
			systemPrompt: injectProjectContext(event.systemPrompt, localFiles),
		};
	});
}
