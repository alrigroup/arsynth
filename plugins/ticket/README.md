# Ticket Support Plugin (`ticket`)

*Component-Based Private Support Channels & Support Panels*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Overview

The `ticket` plugin provides customer support and moderation through dynamic private channels with Discord buttons (`ButtonBuilder`):
- Interactive panel with an "Open Ticket" button.
- Isolated channels created under the configured category with permissions restricted to the requester and the Staff team.
- Maximum limit of concurrent tickets per member to prevent flooding.
- Closure with audit and log transcription.

---

## 2. Commands

| Command | Minimum Permission | Description |
|---|---|---|
| `.ticketsetup #canal` | `ManageGuild` | Sends the official panel with an interactive button for opening tickets. |
| `.ticket [motivo]` | None | Opens a private support channel directly. |
| `.close [motivo]` | `ManageChannels` | Closes and removes the current ticket channel. |
