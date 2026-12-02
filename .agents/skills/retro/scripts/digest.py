#!/usr/bin/env python3
"""digest.py [--since YYYY-MM-DD] [--projects REGEX] [--out FILE]

Condenses Claude Code transcripts (~/.claude/projects/*/*.jsonl) into what the user actually typed,
grouped by session, so a retro can read weeks of work without reading whole transcripts.
Skips tool results, system reminders, task notifications, CI events and messages written by other
sessions (briefs are kept separately, once per session). Resumed and forked sessions repeat history,
so messages are de-duplicated. --since defaults to the last retro (~/.local/state/retro/last-run),
else 14 days ago.
"""
import argparse, collections, datetime as dt, glob, json, os, re

STATE = os.path.expanduser("~/.local/state/retro")
SKIP = re.compile(r"^<(command-|local-command|system-reminder|ci-monitor|task-notification|bash-|user-memory|side-sessions)")


def default_since():
    try:
        return open(os.path.join(STATE, "last-run")).read().strip()
    except OSError:
        return (dt.date.today() - dt.timedelta(days=14)).isoformat()


def text_of(content):
    if isinstance(content, str):
        return content, 0
    if not isinstance(content, list) or any(b.get("type") == "tool_result" for b in content):
        return None, 0
    return "\n".join(b.get("text", "") for b in content if b.get("type") == "text"), sum(b.get("type") == "image" for b in content)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--since", default=default_since())
    ap.add_argument("--projects", default=".", help="regex on the project folder name")
    ap.add_argument("--out", default=os.path.join(STATE, "digest.txt"))
    a = ap.parse_args()
    os.makedirs(os.path.dirname(a.out), exist_ok=True)

    groups, seen = collections.OrderedDict(), set()
    files = [f for f in glob.glob(os.path.expanduser("~/.claude/projects/*/*.jsonl")) if re.search(a.projects, f)]
    sessions = []
    for f in files:
        title, brief, branches, msgs, t0 = None, None, set(), [], None
        for line in open(f, errors="replace"):
            try:
                d = json.loads(line)
            except ValueError:
                continue
            ts = d.get("timestamp") or ""
            if d.get("type") == "custom-title":
                title = d.get("customTitle")
            if d.get("gitBranch"):
                branches.add(d["gitBranch"])
            if d.get("type") != "user" or d.get("isMeta") or ts[:10] < a.since:
                continue
            t0 = t0 or ts
            txt, imgs = text_of((d.get("message") or {}).get("content"))
            if not txt:
                continue
            txt = re.sub(r"<system-reminder>.*?</system-reminder>", "", txt, flags=re.S).strip()
            if d.get("turnOrigin") not in (None, "human"):
                brief = brief or (txt[:2000] if txt and not txt.startswith("<") else None)
                continue
            if not txt or txt.startswith("[Request interrupted") or SKIP.match(txt):
                continue
            msgs.append((ts, txt[:2500] + (" …[cut]" if len(txt) > 2500 else ""), imgs))
        if msgs:
            sessions.append((t0, title or os.path.basename(f)[:8], os.path.basename(os.path.dirname(f)), branches, brief, msgs))

    total = 0
    for t0, title, proj, branches, brief, msgs in sorted(sessions, key=lambda s: s[0] or ""):
        g = groups.setdefault(title, dict(proj=set(), branches=set(), brief=None, msgs=[]))
        g["proj"].add(proj.replace("-Users-maxktz-", "")[:60])
        g["branches"] |= branches
        g["brief"] = g["brief"] or brief
        for ts, txt, imgs in msgs:
            if (ts, txt[:200]) in seen:
                continue
            seen.add((ts, txt[:200]))
            g["msgs"].append((ts, txt, imgs))
            total += 1

    with open(a.out, "w") as out:
        out.write(f"# Retro digest since {a.since}: {len(groups)} sessions, {total} messages typed by the user\n")
        for title, g in groups.items():
            out.write(f"\n\n######## {title} | {', '.join(sorted(g['proj']))} | {', '.join(sorted(g['branches']))[:160]} | {len(g['msgs'])} msgs\n")
            if g["brief"]:
                out.write(f"[BRIEF FROM ANOTHER SESSION] {g['brief']}\n---\n")
            for ts, txt, imgs in g["msgs"]:
                out.write(f"[{ts[5:16]}]{f' (img{imgs})' if imgs else ''} {txt}\n---\n")
    print(f"{a.out}: {len(groups)} sessions, {total} messages since {a.since}")


if __name__ == "__main__":
    main()
