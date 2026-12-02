# Investigate

A question: how does X work, why is Y like this, are we sure about Z, should we do A or B. Read-only:
no code changes, no PR, no issue.

1. **Answer from evidence.** Read the code, git history, the running app, docs. Cite files and lines.
   Product questions ("what is this page for?"): explain it from the user's side first.
2. **Decision questions:** a short tradeoffs table and your recommendation with reasons. Push back if
   the premise is wrong.
3. **Keep it short.** The answer first, then the evidence. The user asks for more if they want it.

If the answer turns into "this needs a fix", stop and say so; the user decides whether it becomes a
bug-fix or feature.

**Report:** the answer, the evidence (links, file:line), and what you didn't check.
