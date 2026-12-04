# The ss33 command-line tool

The plugins run the `ss33` CLI for you. You can also use it in your own terminal:

```
ss33 search <task>              # search the store, with this project's summary
ss33 get <ref>                  # print a skill's SKILL.md without installing it
ss33 add <ref>                  # install a skill, or every skill of a skill-set/… ref; --dry-run --show previews it
ss33 update [name…]             # check for and apply updates
ss33 remove <name | skill-set/…>
ss33 list                       # installed skills, checked against ss33.lock
ss33 fingerprint                # the project summary sent with searches
ss33 config get | set <key> <value> | unset <key> | path
ss33 doctor                     # which settings are in effect, and whether the store accepts the key
```

`ss33 help` lists every flag and config key.

## Install

It needs Node.js 22 or newer and npm:

```
git clone https://github.com/afterpartyai/ss33-skill-store-for-agents.git
npm install -g ./ss33-skill-store-for-agents
```

This links to the clone, so `git pull` there updates the CLI. Installing straight from GitHub (`npm install -g github:…`) doesn't work: npm links to a temporary clone that it then deletes.

## Settings

Settings live in `~/.config/ss33/config.json` (0600). Environment variables override them:

| Variable | Effect |
|---|---|
| `SS33_API_KEY` | API key (the free tier allows 5 searches a minute without one) |
| `SS33_MATCH` | `1`/`0` turns prompt matching on or off |
| `SS33_CONFIG_DIR`, `SS33_STATE_DIR` | Move the settings and state folders |
| `SS33_ENDPOINT` | Use a different store server (testing) |

The plugins' READMEs ([Claude Code](../adapters/claude-code/README.md)) list the rest.
