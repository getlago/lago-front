# Lago

**About Lago**

Lago is the billing and monetization platform for AI and software companies serving human and AI agent customers. Lago Cloud brings together real-time metering, flexible pricing, billing and invoicing. Teams can iterate on pricing across product-led growth and custom enterprise contracts while Lago runs the infrastructure. Blacksmith, Mistral AI and Groq use Lago to turn usage into revenue.

AI-native by design, Lago connects to agentic workflows through its MCP server and CLI. Teams can use Claude, ChatGPT and Codex to analyze revenue, configure pricing and run billing. Businesses can also sell directly to AI agents, letting them discover pricing, sign up, buy credits and pay for usage. Lago is payment-agnostic, so businesses choose their processor.

Lago’s open-source engine has earned 11K GitHub stars, reflecting strong support from the developer community. Backers include FirstMark Capital (Matt Turck), SignalFire, Y Combinator and angel investors including the CEO of Hugging Face and the Head of Developer Experience at OpenAI.

**[Get started with Lago Cloud](https://getlago.com/docs/guide/lago-cloud)**

## Current Releases

| Project        | Release Badge                                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Lago**       | [![Lago Release](https://img.shields.io/github/v/release/getlago/lago)](https://github.com/getlago/lago/releases)                   |
| **Lago front** | [![Lago front Release](https://img.shields.io/github/v/release/getlago/lago-front)](https://github.com/getlago/lago-front/releases) |

## Documentation

The official Lago documentation is available here : https://getlago.com/docs

## Contributing

The contribution documentation is available [here](https://github.com/getlago/lago-front/blob/main/CONTRIBUTING.md)

## Front Development Environment

Check the wiki [guide](https://github.com/getlago/lago-front/wiki)

## AI-Assisted Development Skills

This project includes a set of custom skills for Claude Code that automate common migration and testing workflows. Skills are invoked via slash commands.

| Skill                          | Command                              | Description                                                                                                                                             |
| ------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Make Tests**                 | `/make-tests <pr-number \| branch>`  | Detects modified component files from a PR or branch, adds `data-test` attributes, and creates or migrates tests following project testing conventions. |
| **Migrate Formik to TanStack** | `/migrate-formik-to-tanstack <path>` | Migrates a React form from Formik (`useFormik` + Yup) to TanStack Form (`useAppForm` + Zod), following project conventions.                             |

### Skill files

Skills live in `.agents/skills/<skill-name>/SKILL.md`. `.claude/skills` symlinks to `.agents/skills`.

## Running Multiple Frontends in Parallel

The `lago-worktree` script lets you run isolated frontend instances side-by-side using git worktrees. Each worktree gets its own branch, Docker container, and port — only the **front** (and optionally the **API**) run in a separate container, while everything else (database, Redis, Redpanda, PDF service, etc.) is shared with the main stack.

This is especially useful for **AI-assisted development**: you can spin up parallel worktrees and let multiple Claude Code agents work on different tickets simultaneously, each in its own isolated environment other then the main branch.

### Setup

Add an alias to your shell config (`~/.zshrc`, `~/.bashrc`, etc.):

```bash
export LAGO_PATH=/Users/<PATH_TO>/lago
alias lago-worktree="$LAGO_PATH/front/scripts/lago-worktree.sh"
```

Then reload your shell (`source ~/.zshrc`) or open a new terminal.

### Prerequisites

- The main Lago stack must be running (`lago up -d`)
- Docker and `pnpm` installed

### Quick Start

```bash
# Create a worktree and start it (front only, shares the main API)
lago-worktree create LAGO-0001

# Create a worktree with a dedicated API container too
lago-worktree create LAGO-0001 --from-api=main

# Branch off a specific front branch instead of main
lago-worktree create LAGO-0001 --from-front=feat/ui

# Both custom bases
lago-worktree create LAGO-0001 --from-front=feat/ui --from-api=feat/endpoint
```

### Commands

| Command                                                     | Description                                          |
| ----------------------------------------------------------- | ---------------------------------------------------- |
| `create <branch> [--from-front=<base>] [--from-api=<base>]` | Create worktree(s) and start containers              |
| `up <name>`                                                 | Start an existing (stopped) worktree                 |
| `down <name>`                                               | Stop containers and free the port                    |
| `destroy <name>`                                            | Stop containers **and delete** the worktree + branch |
| `ps`                                                        | List all worktree instances with status and ports    |

### How It Works

- **Front ports** are auto-assigned and auto-incremented starting from `3001` (`3001`, `3002`, `3003`, ...).
- **API ports** (when using `--from-api`) are auto-assigned and auto-incremented starting from `4001` (`4001`, `4002`, `4003`, ...).
- Each worktree container joins the shared `lago_dev_default` Docker network, so it can reach the database, Redis, and other services from the main stack.
- Without `--from-api`, the front proxies API calls to the shared main API on port `3000`.

### Example Workflow

```bash
# 1. Start working on a ticket
lago-worktree create LAGO-1234

# 2. Open http://localhost:3001 in the browser

# 3. Check running instances
lago-worktree ps

# 4. Stop when done for the day
lago-worktree down LAGO-1234

# 5. Resume later
lago-worktree up LAGO-1234

# 6. No longer needed or merged into main — clean up everything
lago-worktree destroy LAGO-1234
```

## Conductor (parallel workspaces)

[Conductor](https://www.conductor.build) runs multiple Claude Code agents in parallel git worktrees. The project's shared Conductor config is committed at `.conductor/settings.toml`, so the whole team gets the same workflow automatically — no per-person setup.

What the shared config provides:

- **`enterprise_data_privacy = true`** — only account data (email, GitHub integration) is stored server-side. Disables features that call external AI providers (AI chat titles, custom MCP servers).
- **Setup**: `pnpm install` on every new workspace.
- **Run (`container`)**: runs the workspace in its own Docker container on the shared lago stack network, via `scripts/conductor-front-container.sh`. Requires the Docker superproject stack: `lago up -d` and the `front_dev` image. The script locates itself and the superproject via Conductor's `$CONDUCTOR_WORKSPACE_PATH` / `$CONDUCTOR_ROOT_PATH`, so no `$LAGO_PATH` shell var is needed (Conductor's headless script env doesn't source your `.zshrc`).
- **Git**: deletes the branch when a workspace is archived.
- **Loop skills**: the `loop-*` pipeline (`.agents/skills/`, Linear ticket in, review-ready PR out) detects a Conductor workspace and runs in it directly — the workspace already is the worktree, the branch and the cwd, so no `lago-worktree` worktree is created and cleanup is archiving the workspace. Outside Conductor the same behaviour is available with `/loop-run <linear-url> --in-place`. Setup and per-developer configuration: `.agents/skills/loop-run/README.md`.

### Personal overrides

Machine-specific tweaks go in `.conductor/settings.local.toml` (gitignored). It overrides the shared config on your Mac only. Leave it empty unless you need to change something locally.

## License

Lago is open-source under the GNU Affero General Public License Version 3 (AGPLv3) or any later version.
