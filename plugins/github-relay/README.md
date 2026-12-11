# GitHub Relay Plugin (`github-relay`)

*Automated Webhook Parser, Commit Embeds & Dynamic Channel Hierarchy Provisioner*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Overview

The `github-relay` plugin listens for raw webhooks sent by GitHub, parses push payloads and automatically creates dedicated text channels for each branch and repository:
- Monitoring of a central webhook ingestion channel.
- Dynamic provisioning of channels under the configured category (format: `📁・github-<org>-<repo>-<branch>`).
- Elegant commit embeds with author, branch, direct links and hashes.
- Automatic cleanup of the raw webhook message to avoid chat clutter.

---

## 2. Commands

| Command | Minimum Permission | Description |
|---|---|---|
| `.ghset channel <id>` | `ManageGuild` | Sets the ID of the channel that receives raw GitHub webhooks. |
| `.ghset category <id>` | `ManageGuild` | Sets the category where per-repository channels will be created. |
| `.ghset org <nome>` | `ManageGuild` | Sets the name of the monitored official GitHub organization. |
