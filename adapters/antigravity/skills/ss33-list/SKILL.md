---
name: ss33-list
description: List the Skill Store skills installed in this project and check that their files still match ss33.lock. Only when the user invokes it.
disable-model-invocation: true
---

Run the ss33 CLI with `sh "<plugin root>/scripts/ss33" <command>`, using the absolute path. It is not on PATH. The plugin root is two folders above this SKILL.md, which sits at `<plugin root>/skills/ss33-list/SKILL.md`. If the output mentions `ss33 <command>`, it means the same command.

On Windows, check once that `sh` is found (`Get-Command sh` in PowerShell): Git for Windows often doesn't put it on PATH. If it isn't found, use Git for Windows' `sh.exe` by its full path: usually `C:\Program Files\Git\bin\sh.exe`, otherwise `bin\sh.exe` in the folder above the one holding `git.exe`. In PowerShell, run `& "<path to sh.exe>" "<plugin root>/scripts/ss33" <command>`. If Git for Windows isn't installed, tell the user ss33 needs it.

Antigravity may ask the user to approve each terminal command, depending on their terminal policy. That is expected: run the command and let the user approve it. The CLI needs network access to `mcp.ss33.ai`. If a command fails with a network error (for example because of a sandbox or a network policy), tell the user and offer to run it again once they've allowed it. Don't try to work around it another way.

Run:

```
sh "<plugin root>/scripts/ss33" list
```

Show the user the result.
- `✎ modified` means someone edited the installed file. `✗ missing` means the file was deleted. In both cases, `/ss33-update` with `--force`, or reinstalling with `/ss33-add`, restores the pinned version.
- To remove a skill, run `sh "<plugin root>/scripts/ss33" remove <name>`, but only if the user asks.
