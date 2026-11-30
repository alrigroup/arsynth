# GitHub Relay Plugin (`github-relay`)

*Automated Webhook Parser, Commit Embeds & Dynamic Channel Hierarchy Provisioner*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Visão Geral

O plugin `github-relay` escuta webhooks brutos enviados pelo GitHub, analisa os payloads de push e cria automaticamente canais de texto dedicados para cada branch e repositório:
- Monitoramento de canal central de ingestão de webhooks.
- Provisionamento dinâmico de canais sob a categoria configurada (formato: `📁・github-<org>-<repo>-<branch>`).
- Embeds elegantes de commits com autor, branch, links diretos e hashes.
- Limpeza automática da mensagem bruta do webhook para evitar poluição no chat.

---

## 2. Comandos

| Comando | Permissão Mínima | Descrição |
|---|---|---|
| `.ghset channel <id>` | `ManageGuild` | Configura o ID do canal receptor dos webhooks brutos do GitHub. |
| `.ghset category <id>` | `ManageGuild` | Configura a categoria onde os canais por repositório serão gerados. |
| `.ghset org <nome>` | `ManageGuild` | Define o nome da organização oficial do GitHub monitorada. |
