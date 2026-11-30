# Verification & Gatekeeper Plugin (`verification`)

*Autonomous Anti-Alt, VPN Detection & Real-Time Discord Identity Verification*  
*Engineered by ALRI Development • Governed by ALRI GROUP © 2026 • License: ARGLR*

---

## 1. Visão Geral

O plugin `verification` transforma o **ARSYNTH** em uma portaria inteligente estilo Double Counter, protegendo a guilda contra raids, contas alternativas (alts) e invasões com proxies/VPNs:
- **Portaria Web Soberana (ARWE)**: Links efêmeros assinados via HMAC com validade de 7 minutos que abrem em `https://arsynth.alrigroup.com/verify`.
- **Coleta Forense Completa**: IP Real, Geolocalização (País, Cidade, ASN, Provedor/ISP), Hardware Fingerprint (Canvas/WebGL) e User-Agent.
- **Discord OAuth2 Expandido**: Coleta e persistência de `guilds`, `guilds.join` e `connections` (Steam, GitHub, Twitch, YouTube, etc.).
- **Consultas em Tempo Real**: Comandos que chamam a API oficial do Discord ao vivo via `access_token` com renovação transparente por `refresh_token`.
- **Transição Segura de Cargos**: Remoção/adição de cargos na primeira verificação e transição limpa na revogação sem perder cargos ganhos.
- **Portaria em Tempo Real de Chat & Voz**: Expulsão instantânea de chamadas de voz e deleção de mensagens no chat para membros não autenticados, com cache LRU na memória RAM.

---

## 2. Comandos Administrativos

| Comando | Permissão Mínima | Descrição |
|---|---|---|
| `.verifysetup #canal @cargo [#logs]` | `ManageGuild` | Implanta o painel oficial com o botão verde no canal de verificação. |
| `.verifyroles <etapa> <ação> @cargos...` | `ManageGuild` | Configura as regras finas de transição de cargos (veja detalhes abaixo). |
| `.verifycheck @usuario` | `ManageRoles` | Inspeciona o resumo da verificação do membro e alts vinculadas. |
| `.getsynthinfos @usuario` | `Administrator` | Exibe o dossiê forense completo (IP real, Geo, ISP, Dispositivo, Servidores e Conexões). |
| `.synthliveguilds @usuario` | `Administrator` | Consulta em tempo real na API do Discord a lista atualizada de servidores do membro (com tags `👑 Owner` e `🛡️ Admin`). |
| `.synthliveconns @usuario` | `Administrator` | Consulta em tempo real as contas externas conectadas ao Discord do usuário. |
| `.verifyreset @usuario` | `ManageGuild` | Reseta a verificação, remove cargos concedidos e devolve os cargos de não-autenticado. |

---

## 3. Matriz de Configuração de Cargos (`.verifyroles`)

Permite personalizar a transição de cargos sem interferir em cargos de equipe ou permissões extras do membro:

```text
# 1. Cargos que o membro recebe assim que entra no servidor (via Welcome ou Portaria):
.verifyroles initial add @Visitante @Não-Autenticado

# 2. Cargos adicionados quando o membro conclui a verificação com sucesso:
.verifyroles onverify add @Membro @Autenticado

# 3. Cargos removidos quando o membro conclui a verificação com sucesso:
.verifyroles onverify remove @Visitante @Não-Autenticado

# 4. Cargos aplicados caso o membro revogue a autorização ou seja resetado:
.verifyroles onrevoke add @Não-Autenticado
.verifyroles onrevoke remove @Autenticado
```
*Na revogação, o cargo `@Membro` e outros cargos (como VIP ou Staff) permanecem intactos, removendo apenas `@Autenticado`.*

---

## 4. Portaria de Voz e Chat

- **Canais de Voz (`voiceStateUpdate`)**: Caso um membro sem o cargo autenticado tente entrar em uma chamada, o bot desconecta o membro imediatamente e envia uma mensagem na DM com o link para verificação.
- **Canais de Texto (`messageCreate`)**: Mensagens de usuários não verificados são deletadas na hora e um aviso temporário de 5 segundos é enviado no canal.
- **Cache LRU na RAM**: As permissões são cacheadas em memória para garantir zero impacto de I/O em chats movimentados.

---

## 5. Estrutura do Banco de Dados Sharded

Os dados de membros e auditoria de cada guilda são armazenados de forma isolada em:
```
data/guilds/{guild_id}.db
```
Tabela principal: `member_verifications`.
