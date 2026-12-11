# Welcome & Onboarding Plugin (`welcome`)

*Automated Member Onboarding, Dynamic Role Assignment & Variable Interpolation*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Overview

The `welcome` plugin manages the member join and leave lifecycle in the guild:
- Custom welcome messages with avatar thumbnail and real-time member count.
- Automatic assignment of multiple roles on join (`initial_add`).
- Logging and notification of member departures in the farewell channel.

---

## 2. Commands

| Command | Minimum Permission | Description |
|---|---|---|
| `.setwelcome #canal` | `ManageGuild` | Sets the channel where welcome messages will be sent. |
| `.setrole @cargo1 [@cargo2...]` | `ManageGuild` | Configures one or more automatic roles granted on join. |
| `.welcome` | `ManageGuild` | Simulates and sends a preview of the welcome embed in the current channel. |

---

## 3. Template Variables

When configuring the welcome or farewell message, the following variables are interpolated dynamically:
- `{user}`: Direct mention of the member (`<@id>`).
- `{username}`: Clean username.
- `{server}`: Official name of the server/guild.
- `{count}`: Updated total member count.
