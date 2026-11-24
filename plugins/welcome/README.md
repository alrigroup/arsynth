# Welcome & Onboarding Plugin (`welcome`)

*Automated Member Onboarding, Dynamic Role Assignment & Variable Interpolation*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Visão Geral

O plugin `welcome` gerencia o ciclo de vida de entrada e saída de membros na guilda:
- Mensagens personalizadas de boas-vindas com thumbnail de avatar e contagem de membros em tempo real.
- Atribuição automática de múltiplos cargos na entrada (`initial_add`).
- Registro e notificação de saídas de membros no canal de despedidas.

---

## 2. Comandos

| Comando | Permissão Mínima | Descrição |
|---|---|---|
| `.setwelcome #canal` | `ManageGuild` | Define o canal onde as mensagens de boas-vindas serão enviadas. |
| `.setrole @cargo1 [@cargo2...]` | `ManageGuild` | Configura um ou mais cargos automáticos concedidos na entrada. |
| `.welcome` | `ManageGuild` | Simula e envia uma prévia do embed de boas-vindas no canal atual. |

---

## 3. Variáveis de Template

Ao configurar a mensagem de boas-vindas ou despedida, as seguintes variáveis são interpoladas dinamicamente:
- `{user}`: Menção direta do membro (`<@id>`).
- `{username}`: Nome de usuário limpo.
- `{server}`: Nome oficial do servidor/guilda.
- `{count}`: Contagem total atualizada de membros.
