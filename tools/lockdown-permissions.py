import urllib.request, json, time, sys

import os
TOKEN = os.environ.get("DISCORD_TOKEN", "")
GUILD_ID = '1417993044350861374'
HEADERS = {
    'Authorization': f'Bot {TOKEN}',
    'User-Agent': 'DiscordBot (https://alrigroup.com, 1.0)',
    'Content-Type': 'application/json'
}

IS_DRY_RUN = '--apply' not in sys.argv

def api(method, endpoint, data=None):
    url = f'https://discord.com/api/v10/{endpoint}'
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, headers=HEADERS, method=method)
    while True:
        try:
            with urllib.request.urlopen(req) as resp:
                raw = resp.read()
                return json.loads(raw.decode()) if len(raw) > 0 else {}
        except urllib.error.HTTPError as e:
            if e.code == 429:
                retry_after = float(e.headers.get('Retry-After', 1.0))
                print(f'   [RATE LIMIT] Aguardando {retry_after}s...')
                time.sleep(retry_after)
                continue
            err_msg = e.read().decode()
            print(f'   [HTTP ERROR {e.code}] {err_msg}')
            raise

# Discord Permission Bits
VIEW_CHANNEL          = 1 << 10
SEND_MESSAGES         = 1 << 11
READ_MESSAGE_HISTORY  = 1 << 16
CONNECT               = 1 << 20
SPEAK                 = 1 << 21
USE_VAD               = 1 << 25
ATTACH_FILES          = 1 << 15
EMBED_LINKS           = 1 << 14
ADD_REACTIONS         = 1 << 6
USE_APP_COMMANDS      = 1 << 31

# Role IDs
E = {
    'everyone': '1417993044350861374',
    'member':   '1456785314894053519', # 👥・Member
    'ceo':      '1503874261104853234', # 👑 (Alex pessoal)
    'owner':    '1456787637888352400', # 👑・ALRI OWNER
    'cto':      '1456788135294800131', # 👑・ALRI CTO
    'coo':      '1552142647261532290', # 👑・ALRI COO
    'director': '1456791311351808142', # 👑・ALRI DIRECTOR
    'dev':      '1492707487990677614', # </>・ALRI DEVELOPMENT
    'cybersec': '1492707474447536291', # 🛡️・ALRI CYBERSEC
    'pvd':      '1456785638773887167', # 🔑・AR PVD
    'github':   '1552138963152797719', # 🔑・ALRI GitHub Logs
    'sczh':     '1550011211649912873', # ⚙️・SC-ZH
    'ripb':     '1521983165160358018', # 🛍️・RIPB Clothes
}

print(f"=== INICIANDO BLINDAGEM DE PERMISSÕES [{'DRY-RUN' if IS_DRY_RUN else 'APPLY LIVE'}] ===")

channels = api('GET', f'guilds/{GUILD_ID}/channels')
roles = {r['id']: r for r in api('GET', f'guilds/{GUILD_ID}/roles')}
cats_by_id = {c['id']: c for c in channels if c['type'] == 4}

def make_ow(role_or_member_id, allow_bits, deny_bits, is_member=False):
    return {
        'id': str(role_or_member_id),
        'type': 1 if is_member else 0,
        'allow': str(allow_bits),
        'deny': str(deny_bits)
    }

def update_channel(ch_id, name, overwrites):
    print(f" -> Atualizando #{name} ({ch_id}) com {len(overwrites)} overwrites")
    if not IS_DRY_RUN:
        api('PATCH', f'channels/{ch_id}', {'permission_overwrites': overwrites})
        time.sleep(0.35)

# --- 1. AJUSTAR O CARGO @everyone GLOBAL (REMOVER VIEW_CHANNEL DO BASE) ---
everyone_role = roles[GUILD_ID]
curr_perms = int(everyone_role['permissions'])
if curr_perms & VIEW_CHANNEL:
    new_perms = curr_perms & ~VIEW_CHANNEL
    print(f"\n[1/13] Removendo ViewChannel do cargo base @everyone (de {curr_perms} para {new_perms})...")
    if not IS_DRY_RUN:
        api('PATCH', f'guilds/{GUILD_ID}/roles/{GUILD_ID}', {'permissions': str(new_perms)})
        print("   OK: @everyone agora NÃO tem ViewChannel base. Por padrão, servidor invisível!")
else:
    print(f"\n[1/13] Cargo base @everyone já está com ViewChannel=False.")

# --- DEFINIÇÃO DOS TEMPLATES DE OVERWRITE ---

# 00 GATEWAY: Único lugar onde @everyone vê!
OW_GATEWAY_READ = [
    make_ow(E['everyone'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, SEND_MESSAGES),
    make_ow(E['member'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, SEND_MESSAGES)
]
OW_GATEWAY_VOICE = [
    make_ow(E['everyone'], VIEW_CHANNEL | CONNECT, SPEAK),
    make_ow(E['member'], VIEW_CHANNEL | CONNECT, SPEAK)
]
OW_GATEWAY_INTRO = [
    make_ow(E['everyone'], VIEW_CHANNEL | READ_MESSAGE_HISTORY | SEND_MESSAGES, 0),
    make_ow(E['member'], VIEW_CHANNEL | READ_MESSAGE_HISTORY | SEND_MESSAGES, 0)
]

# 01 INSTITUTIONAL: @everyone NÃO VÊ! Apenas Member vê (read-only)
OW_INSTITUTIONAL = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES),
    make_ow(E['member'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, SEND_MESSAGES),
    make_ow(E['owner'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['ceo'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0)
]

# 02 COMMUNITY & 03 PROJECTS: @everyone NÃO VÊ! Apenas Member escreve
OW_COMMUNITY_TEXT = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES),
    make_ow(E['member'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY | ATTACH_FILES | EMBED_LINKS | ADD_REACTIONS, 0)
]
OW_COMMUNITY_VOICE = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | CONNECT),
    make_ow(E['member'], VIEW_CHANNEL | CONNECT | SPEAK | USE_VAD, 0)
]

# 04 SUPPORT: @everyone NÃO VÊ! Member vê e abre ticket
OW_SUPPORT = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES),
    make_ow(E['member'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, SEND_MESSAGES)
]

# 05.0 ALEXSANDER OFFICE: BLINDADO TOTAL (Apenas Alex)
OW_OFFICE = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY | CONNECT | SPEAK),
    make_ow(E['member'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY | CONNECT | SPEAK),
    make_ow(E['ceo'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY | CONNECT | SPEAK | ATTACH_FILES | EMBED_LINKS, 0),
    make_ow(E['owner'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY | CONNECT | SPEAK | ATTACH_FILES | EMBED_LINKS, 0)
]

# 05.3 DIRECTORY & OPS: BLINDADO TOTAL (Diretoria)
OW_DIRECTORY = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY | CONNECT),
    make_ow(E['member'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY | CONNECT),
    make_ow(E['owner'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['ceo'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['cto'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['coo'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['director'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0)
]

# 05.2 CYBERSEC
OW_CYBERSEC = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY),
    make_ow(E['member'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY),
    make_ow(E['cybersec'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['owner'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['ceo'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['cto'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['director'], VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0)
]

# 05.1 DEV
OW_DEV = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | CONNECT),
    make_ow(E['member'], 0, VIEW_CHANNEL | CONNECT),
    make_ow(E['dev'], VIEW_CHANNEL | CONNECT | SPEAK | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['owner'], VIEW_CHANNEL | CONNECT | SPEAK | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['ceo'], VIEW_CHANNEL | CONNECT | SPEAK | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['cto'], VIEW_CHANNEL | CONNECT | SPEAK | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0),
    make_ow(E['director'], VIEW_CHANNEL | CONNECT | SPEAK | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0)
]

# 05.4 GITHUB RELAY
OW_GITHUB = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY),
    make_ow(E['member'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY),
    make_ow(E['github'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, SEND_MESSAGES),
    make_ow(E['owner'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0),
    make_ow(E['ceo'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0),
    make_ow(E['cto'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0),
    make_ow(E['director'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0)
]

# 06 AUDIT
OW_AUDIT = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY),
    make_ow(E['member'], 0, VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY),
    make_ow(E['owner'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0),
    make_ow(E['ceo'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0),
    make_ow(E['cto'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0),
    make_ow(E['director'], VIEW_CHANNEL | READ_MESSAGE_HISTORY, 0)
]

# PVD
OW_PVD_BASE = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | CONNECT | SEND_MESSAGES),
    make_ow(E['member'], 0, VIEW_CHANNEL | CONNECT | SEND_MESSAGES),
    make_ow(E['pvd'], VIEW_CHANNEL | CONNECT | SPEAK | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0)
]

# RIPB
OW_RIPB = [
    make_ow(E['everyone'], 0, VIEW_CHANNEL | CONNECT | SEND_MESSAGES),
    make_ow(E['member'], 0, VIEW_CHANNEL | CONNECT | SEND_MESSAGES),
    make_ow(E['ripb'], VIEW_CHANNEL | CONNECT | SPEAK | SEND_MESSAGES | READ_MESSAGE_HISTORY, 0)
]

# --- PROCESSAR CANAL POR CANAL ---
print("\n[2/13] Aplicando Overwrites em Categorias e Canais...")

for ch in channels:
    c_id = ch['id']
    name = ch['name']
    c_type = ch['type']
    p_id = ch.get('parent_id')
    p_name = cats_by_id.get(p_id, {}).get('name', '') if p_id else ''

    # 1. CATEGORIA 00 GATEWAY
    if c_id == '1456792858064322633':
        update_channel(c_id, name, OW_GATEWAY_READ)
    elif p_id == '1456792858064322633':
        if 'intro' in name:
            update_channel(c_id, name, OW_GATEWAY_INTRO)
        elif c_type == 2:
            update_channel(c_id, name, OW_GATEWAY_VOICE)
        else:
            update_channel(c_id, name, OW_GATEWAY_READ)

    # 2. CATEGORIA 01 INSTITUTIONAL
    elif c_id == '1456811833578225860' or p_id == '1456811833578225860':
        update_channel(c_id, name, OW_INSTITUTIONAL)

    # 3. CATEGORIA 02 COMMUNITY
    elif c_id == '1456793283245113557' or p_id == '1456793283245113557':
        update_channel(c_id, name, OW_COMMUNITY_VOICE if c_type == 2 else OW_COMMUNITY_TEXT)

    # 4. CATEGORIA 03 PROJECTS
    elif c_id == '1552120211623247874' or p_id == '1552120211623247874':
        update_channel(c_id, name, OW_COMMUNITY_VOICE if c_type == 2 else OW_COMMUNITY_TEXT)

    # 5. CATEGORIA 04 SUPPORT
    elif c_id == '1552120303302213662' or p_id == '1552120303302213662':
        update_channel(c_id, name, OW_SUPPORT)

    # 6. CATEGORIA 05.0 ALEXSANDER OFFICE (HARD LOCKDOWN!)
    elif c_id == '1502683406306115620' or p_id == '1502683406306115620':
        update_channel(c_id, name, OW_OFFICE)

    # 7. CATEGORIA 05.3 DIRECTORY & OPS (HARD LOCKDOWN!)
    elif c_id == '1456796325973856429' or p_id == '1456796325973856429':
        update_channel(c_id, name, OW_DIRECTORY)

    # 8. CATEGORIA 05.2 CYBERSEC (HARD LOCKDOWN!)
    elif c_id == '1492711318598451422' or p_id == '1492711318598451422':
        update_channel(c_id, name, OW_CYBERSEC)

    # 9. CATEGORIA 05.1 DEV (HARD LOCKDOWN!)
    elif c_id == '1456796725980172351' or p_id == '1456796725980172351':
        update_channel(c_id, name, OW_DEV)

    # 10. CATEGORIA 05.4 GITHUB (HARD LOCKDOWN!)
    elif c_id == '1501322337528844358' or p_id == '1501322337528844358':
        update_channel(c_id, name, OW_GITHUB)

    # 11. CATEGORIA 06 AUDIT (HARD LOCKDOWN!)
    elif c_id == '1456798338287403038' or p_id == '1456798338287403038':
        update_channel(c_id, name, OW_AUDIT)

    # 12. CATEGORIA RIPB
    elif c_id == '1521982923677368482' or p_id == '1521982923677368482':
        update_channel(c_id, name, OW_RIPB)

    # 13. CATEGORIA PVD
    elif c_id == '1417993045290389666':
        update_channel(c_id, name, OW_PVD_BASE)
    elif p_id == '1417993045290389666':
        # Mantém overwrites de membros individuais no PVD, mas garante deny @everyone e deny Member
        existing_ows = [ow for ow in ch.get('permission_overwrites', []) if ow['id'] not in [E['everyone'], E['member']]]
        pvd_ows = [
            make_ow(E['everyone'], 0, VIEW_CHANNEL | CONNECT | SEND_MESSAGES),
            make_ow(E['member'], 0, VIEW_CHANNEL | CONNECT | SEND_MESSAGES),
            make_ow(E['pvd'], VIEW_CHANNEL | CONNECT | SPEAK | (0 if c_type == 2 else SEND_MESSAGES), 0)
        ] + existing_ows
        update_channel(c_id, name, pvd_ows)

print("\n=== CONCLUIDO ===")
