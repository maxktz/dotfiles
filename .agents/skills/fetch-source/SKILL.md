---
name: fetch-source
description: Clone a source repo checkout locally with cache, so its source can be searched/read locally. Use when asked to look up, search, grep, or read the source code of a given repository or of an open-source dependency used in the project. [skill should only be triggered manually]
disable-model-invocation: true
---

# fetch-source

Run the bundled script to get a local checkout of a repo, then you can search it with your
normal tools in the cloned directory.

```bash
bash "$SKILL_DIR/fetch-source" <repo> [ref]
```

- `<repo>`: `owner/repo` (assumes GitHub), an https URL, or `git@host:owner/repo`, works similar to `git clone <repo>`.
- `[ref]`: optional branch or tag.
- The **last line of stdout is the local directory path** — search that path directly.

The script handles caching, shallow cloning, refreshing, and pruning. Do not clone
manually or reimplement caching; just call the script and use the directory it will return
