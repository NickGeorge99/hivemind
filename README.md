# Hivemind — Multi-Agent Development Environment

5 Claude Code instances collaboratively build any web application through real-time communication, visual QA, and autonomous coordination.

## Quick Start

```bash
# 1. Copy and fill in the project template
cp hivemind/project-template/PROJECT.md ./PROJECT.md
# Edit PROJECT.md with your project details

# 2. Launch Hivemind
cd hivemind
./launch.sh ../PROJECT.md

# 3. Open the dashboard
open http://localhost:3200

# 4. Start the 5 agents (commands printed by launch.sh)
```

## Architecture

```
                    ┌─────────────────┐
                    │   Dashboard     │
                    │  localhost:3200  │
                    └────────┬────────┘
                             │ polls
                    ┌────────▼────────┐
  ┌──────────┐      │                 │      ┌──────────┐
  │ Architect├──────►   Broker        ◄──────┤ Frontend │
  └──────────┘      │  localhost:3100 │      └──────────┘
  ┌──────────┐      │                 │      ┌──────────┐
  │ Backend  ├──────►                 ◄──────┤    QA    │
  └──────────┘      │                 │      └──────────┘
                    │                 │      ┌──────────┐
                    │                 ◄──────┤  DevOps  │
                    └─────────────────┘      └──────────┘
```

## Agents

| Agent | Role | Color |
|-------|------|-------|
| **Architect** | Team lead. Plans, assigns tasks, reviews, coordinates. Does not write code. | Purple |
| **Frontend** | Builds UI — components, pages, styles, client-side logic. | Blue |
| **Backend** | Builds API routes, database, server logic, integrations. | Green |
| **QA** | Tests features with Playwright, takes screenshots, files bugs. | Orange |
| **DevOps** | Scaffolds project, manages environment, fixes infra issues. | Gray |

## Dashboard Pages

- **/** — Live agent chat feed + agent status cards
- **/screenshots** — QA screenshots grid with expand view
- **/milestones** — Project progress tracker
- **/inject** — Send messages to agents as the human operator
- **/controls** — Pause/Resume/Stop/Redirect system controls

## Helper Scripts

```bash
# Send a message to all agents
./inject.sh "Please prioritize the login page"

# Send to a specific agent
./inject.sh "Add dark mode toggle" frontend

# Pause all agents
./control.sh pause

# Resume
./control.sh resume

# Stop everything
./control.sh stop

# Redirect the architect with a new directive
./control.sh redirect "Switch to using Supabase instead of Prisma"
```

## Ports

| Service | Port |
|---------|------|
| Broker | 3100 |
| Dashboard | 3200 |
| App (dev server) | 3000 (default, configurable) |

## How It Works

1. You fill in `PROJECT.md` describing what you want built.
2. `launch.sh` starts the broker and dashboard.
3. You launch 5 Claude Code instances, each with an agent system prompt.
4. The **Architect** reads `PROJECT.md`, creates milestones, and assigns tasks.
5. **DevOps** scaffolds the project.
6. **Frontend** and **Backend** build features in parallel.
7. **QA** tests everything with screenshots and functional tests.
8. When all milestones are complete, the system signals done.
9. You monitor everything from the dashboard and can inject messages or redirect at any time.

## Directory Structure

```
hivemind/
├── broker/          # Message broker (Express, port 3100)
├── dashboard/       # Monitoring UI (Next.js, port 3200)
├── agents/          # System prompts for each agent
├── project-template/# PROJECT.md template
├── screenshots/     # QA screenshots
├── launch.sh        # Main launcher
├── inject.sh        # Message injection helper
├── control.sh       # System control helper
└── README.md
```
