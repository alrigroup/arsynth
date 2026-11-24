# Ticket Support Plugin (`ticket`)

*Component-Based Private Support Channels & Support Panels*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Visão Geral

O plugin `ticket` oferece suporte ao cliente e moderação através de canais privados dinâmicos com botões Discord (`ButtonBuilder`):
- Painel interativo com botão "Abrir Ticket".
- Canais isolados criados sob categoria configurada com permissões restritas ao solicitante e à equipe de Staff.
- Limite máximo de tickets concorrentes por membro para evitar flood.
- Fechamento com auditoria e transcrição de logs.

---

## 2. Comandos

| Comando | Permissão Mínima | Descrição |
|---|---|---|
| `.ticketsetup #canal` | `ManageGuild` | Envia o painel oficial com botão interativo para abertura de tickets. |
| `.ticket [motivo]` | Nenhuma | Abre diretamente um canal privado de suporte. |
| `.close [motivo]` | `ManageChannels` | Encerra e remove o canal de ticket atual. |
