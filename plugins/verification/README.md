# Verification & Gatekeeper Plugin (`verification`)

*Autonomous Anti-Alt, VPN Detection & Real-Time Discord Identity Verification*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Overview

The `verification` plugin turns **ARSYNTH** into an intelligent Double Counter-style gatekeeper, protecting the guild against raids, alternative accounts (alts) and invasions with proxies/VPNs:
- **Sovereign Web Gatekeeper (ARWE)**: Ephemeral links signed via HMAC with a 7-minute validity that open at `https://arsynth.alrigroup.com/verify`.
- **Full Forensic Collection**: Real IP, Geolocation (Country, City, ASN, Provider/ISP), Hardware Fingerprint (Canvas/WebGL) and User-Agent.
- **Expanded Discord OAuth2**: Collection and persistence of `guilds`, `guilds.join` and `connections` (Steam, GitHub, Twitch, YouTube, etc.).
- **Real-Time Queries**: Commands that call the official Discord API live via `access_token` with transparent renewal via `refresh_token`.
- **Secure Role Transition**: Removal/addition of roles on the first verification and clean transition on revocation without losing earned roles.
- **Real-Time Chat & Voice Gatekeeping**: Instant kick from voice calls and deletion of chat messages for unauthenticated members, with an LRU cache in RAM.

---

## 2. Administrative Commands

| Command | Minimum Permission | Description |
|---|---|---|
| `.verifysetup #canal @cargo [#logs]` | `ManageGuild` | Deploys the official panel with the green button in the verification channel. |
| `.verifyroles <step> <action> @roles...` | `ManageGuild` | Configures the fine-grained role transition rules (see details below). |
| `.verifycheck @usuario` | `ManageRoles` | Inspects the member's verification summary and linked alts. |
| `.getsynthinfos @usuario` | `Administrator` | Displays the complete forensic dossier (real IP, Geo, ISP, Device, Servers and Connections). |
| `.synthliveguilds @usuario` | `Administrator` | Queries the Discord API in real time for the member's updated server list (with `👑 Owner` and `🛡️ Admin` tags). |
| `.synthliveconns @usuario` | `Administrator` | Queries in real time the external accounts connected to the user's Discord. |
| `.verifyreset @usuario` | `ManageGuild` | Resets the verification, removes granted roles and restores the unauthenticated roles. |

---

## 3. Role Configuration Matrix (`.verifyroles`)

Allows customizing the role transition without interfering with staff roles or the member's extra permissions:

```text
# 1. Roles the member receives as soon as they join the server (via Welcome or Gatekeeper):
.verifyroles initial add @Visitor @Not-Authenticated

# 2. Roles added when the member completes verification successfully:
.verifyroles onverify add @Member @Authenticated

# 3. Roles removed when the member completes verification successfully:
.verifyroles onverify remove @Visitor @Not-Authenticated

# 4. Roles applied if the member revokes authorization or is reset:
.verifyroles onrevoke add @Not-Authenticated
.verifyroles onrevoke remove @Authenticated
```
*On revocation, the `@Member` role and other roles (such as VIP or Staff) remain intact, removing only `@Authenticated`.*

---

## 4. Voice and Chat Gatekeeping

- **Voice Channels (`voiceStateUpdate`)**: If a member without the authenticated role tries to join a call, the bot disconnects the member immediately and sends a DM with the verification link.
- **Text Channels (`messageCreate`)**: Messages from unverified users are deleted on the spot and a temporary 5-second warning is sent in the channel.
- **LRU Cache in RAM**: Permissions are cached in memory to guarantee zero I/O impact on busy chats.

---

## 5. Sharded Database Structure

Member and audit data for each guild is stored in isolation in:
```
data/guilds/{guild_id}.db
```
Main table: `member_verifications`.
