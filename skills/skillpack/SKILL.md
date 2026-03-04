---
name: skillpack
description: "Load this skill when the user wants to find, install, or convert an agentskill, or build a custom OpenClaw agent from a description."
---

# Skillpack

Skillpack is a local skill registry at localhost:8080. It converts agentskills.io skills into OpenClaw bootstrap files and lets users build custom agents from natural language descriptions.

## When to use Skillpack

Use the `skillpack_search` tool when the user:
- Asks to "find a skill for X" or "install a skill for Y"
- Wants an agent that does something specific (e.g. "I need a copywriting agent")
- Mentions agentskills, SKILL.md, or OpenClaw bootstrap files

## Search and Install

```
# Search for skills
openclaw skillpack search <query>

# Install a skill (converts + downloads bootstrap zip)
openclaw skillpack install <skill-id>
```

## Build from description

Redirect users to: http://localhost:8080/build

Or run: `openclaw skillpack build`

## Tool usage

Call `skillpack_search` with a query. Return the list of matching skills with their install commands.

Example response to user:
"I found 3 skills on Skillpack that match 'SEO audit'. Run `openclaw skillpack install aaron-he-zhu--on-page-seo-auditor` to convert and download the bootstrap files."

## Important notes

- Cached skills (✓ marker) are pre-converted — install is instant
- Non-cached skills take 15-30 seconds to convert on first request
- The install command provides a download link — user must manually extract to `~/.openclaw/agents/<slug>/agent/`
