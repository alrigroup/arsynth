/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE PERMISSIVE
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

export const LEGAL_VERSION = '2026.12.12-draft';
export const LEGAL_UPDATED_AT = '2026-12-12';
export const LEGAL_HASH = 'sha256:9f4c2b8e1a7d';

export const LEGAL_UI_COPY = {
  en: {
    back: 'Back to ARSynth',
    draftBadge: 'BASE TEMPLATE • PENDING LEGAL REVIEW',
    versionLabel: 'Version',
    updatedLabel: 'Updated',
    tabs: {
      terms: 'Terms of Use',
      privacy: 'Privacy Policy',
      cookies: 'Cookie Policy',
    },
    footer: {
      terms: 'Terms',
      privacy: 'Privacy',
      cookies: 'Cookies',
      manage: 'Manage cookies',
    },
    pill: {
      label: 'Cookies & Privacy',
      decline: 'Decline',
      accept: 'Accept',
      expandLabel: 'Cookie preferences',
      title: 'Cookie Settings',
      closeLabel: 'Close cookie settings',
      essentialTitle: 'Essential',
      essentialDesc: 'Required for anti-alt verification tokens, dashboard session, and saving your choice.',
      alwaysOn: 'Always On',
      analyticsTitle: 'Analytics',
      analyticsDesc: 'Disabled by default. Helps measure aggregate usage only after opt-in.',
      marketingTitle: 'Marketing',
      marketingDesc: 'Disabled by default. Used only if explicitly enabled by you.',
      off: 'Off',
      on: 'On',
      save: 'Save choices',
    },
  },
  pt: {
    back: 'Voltar ao ARSynth',
    draftBadge: 'BASE TÉCNICA • AGUARDANDO REVISÃO JURÍDICA',
    versionLabel: 'Versão',
    updatedLabel: 'Atualizado',
    tabs: {
      terms: 'Termos de Uso',
      privacy: 'Privacidade',
      cookies: 'Cookies',
    },
    footer: {
      terms: 'Termos',
      privacy: 'Privacidade',
      cookies: 'Cookies',
      manage: 'Gerenciar cookies',
    },
    pill: {
      label: 'Cookies e Privacidade',
      decline: 'Recusar',
      accept: 'Aceitar',
      expandLabel: 'Preferências de cookies',
      title: 'Preferências de Cookies',
      closeLabel: 'Fechar preferências de cookies',
      essentialTitle: 'Essenciais',
      essentialDesc: 'Necessários para tokens de verificação anti-alt, sessão do dashboard e registro da sua escolha.',
      alwaysOn: 'Sempre ativo',
      analyticsTitle: 'Analíticos',
      analyticsDesc: 'Desligado por padrão. Mede uso agregado somente após seu aceite.',
      marketingTitle: 'Marketing',
      marketingDesc: 'Desligado por padrão. Usado apenas com autorização explícita.',
      off: 'Desligado',
      on: 'Ativo',
      save: 'Salvar escolhas',
    },
  },
};

export const LEGAL_DOCS = {
  en: {
    terms: {
      eyebrow: 'LEGAL / TERMS OF USE',
      title: 'Terms of Use — ARSynth',
      subtitle: 'ARSynth Discord Gatekeeper, Verification Portal & Dashboard (arsynth.alri.dev)',
      sections: [
        {
          id: 'scope',
          num: '01',
          title: 'Acceptance & Scope',
          paragraphs: [
            'By accessing arsynth.alri.dev, including the Gatekeeper verification portal (/verify) and server administration dashboard (/dashboard), you agree to these Terms of Use.',
            'ARSynth is developed by ALRI Development (ALRI GROUP) to provide sovereign Discord bot orchestration, anti-alt verification, and modular plugin execution.',
          ],
        },
        {
          id: 'gatekeeper',
          num: '02',
          title: 'Anti-Alt Verification & Acceptable Use',
          paragraphs: [
            'The /verify portal issues short-lived cryptographic verification tokens to validate Discord guild membership eligibility and prevent automated raids or alternate-account abuse.',
          ],
          bullets: [
            'Do not attempt to spoof verification sessions, replay /verify tokens, or bypass anti-alt heuristics.',
            'Do not use automated scripts, headless browsers, or proxy farms to evade Discord server gatekeeping.',
            'Server administrators using /dashboard are responsible for configuring moderation rules in compliance with Discord Terms of Service.',
          ],
        },
        {
          id: 'ip',
          num: '03',
          title: 'Intellectual Property & Licensing',
          paragraphs: [
            'ARSynth source code and trademarks belong to ALRI GROUP and its affiliates under the applicable repository license (ARGLR / ARGLP).',
          ],
        },
        {
          id: 'contact',
          num: '04',
          title: 'Availability & Contact',
          paragraphs: [
            'ARSynth services are provided "as is". For legal, privacy, or abuse inquiries, contact privacy@alrigroup.com.',
          ],
        },
      ],
    },
    privacy: {
      eyebrow: 'LEGAL / PRIVACY POLICY',
      title: 'Privacy Policy — ARSynth',
      subtitle: 'Anti-alt verification, /verify tokens, dashboard access, and technical logs on arsynth.alri.dev',
      sections: [
        {
          id: 'controller',
          num: '01',
          title: 'Data Controller & DPO Contact',
          paragraphs: [
            'ALRI GROUP acts as Data Controller for technical and verification data processed on arsynth.alri.dev in accordance with LGPD (Brazil Law 13.709/2018) and GDPR where applicable.',
            'Privacy & DPO contact channel: privacy@alrigroup.com (placeholder pending final legal review).',
          ],
        },
        {
          id: 'data',
          num: '02',
          title: 'Data Processed by ARSynth',
          paragraphs: [
            'ARSynth processes only the minimum data needed to operate Discord anti-alt verification and the server dashboard:',
          ],
          bullets: [
            'Discord identifiers: Discord user ID, guild (server) ID, username/avatar metadata, and role assignment status.',
            'Anti-alt verification tokens (/verify): ephemeral session token, verification status/outcome, and risk-signal hashes used solely to block duplicate/alt accounts and raids.',
            'Dashboard authentication & configuration: administrator session state and guild plugin/gatekeeper settings.',
            'Technical & edge logs: IP address, user-agent, request trace ID, and verification event timestamps.',
          ],
        },
        {
          id: 'retention',
          num: '03',
          title: 'Legal Basis & Retention',
          paragraphs: [
            'Anti-alt verification and technical security logs rely on legitimate interest in community protection and fraud/raid prevention (LGPD Art. 7, IX / GDPR Art. 6(1)(f)).',
            'Ephemeral /verify session tokens expire automatically after completion or timeout; technical security logs are retained for up to 30 days unless required for abuse investigation.',
          ],
        },
        {
          id: 'rights',
          num: '04',
          title: 'Your Rights',
          paragraphs: [
            'You may request access, correction, or deletion of verification records, or manage non-essential cookie preferences at any time via "Manage cookies" in the footer.',
          ],
        },
      ],
    },
    cookies: {
      eyebrow: 'LEGAL / COOKIE POLICY',
      title: 'Cookie Policy — ARSynth',
      subtitle: 'Essential session/verification storage and consent controls on arsynth.alri.dev',
      sections: [
        {
          id: 'what',
          num: '01',
          title: 'How We Use Cookies & Local Storage',
          paragraphs: [
            'ARSynth uses minimal storage strictly required to maintain /verify token continuity, /dashboard session state, and your privacy preference. Non-essential categories start turned OFF.',
          ],
        },
        {
          id: 'categories',
          num: '02',
          title: 'Categories & Storage Keys',
          bullets: [
            'Essential (always active): alri_consent_v1 (stores your consent choice), /verify challenge state, dashboard auth session, and Cloudflare/ARWS security tokens.',
            'Analytics (opt-in, off by default): reserved for aggregate traffic measurement. No script runs before you click Accept.',
            'Marketing (opt-in, off by default): inactive on arsynth.alri.dev unless explicitly enabled.',
          ],
        },
        {
          id: 'manage',
          num: '03',
          title: 'Managing or Withdrawing Consent',
          paragraphs: [
            'You can decline non-essential cookies with one click or update your preferences anytime using "Manage cookies" in the footer.',
          ],
        },
      ],
    },
  },
  pt: {
    terms: {
      eyebrow: 'LEGAL / TERMOS DE USO',
      title: 'Termos de Uso — ARSynth',
      subtitle: 'Portal de Verificação Anti-Alt e Dashboard ARSynth (arsynth.alri.dev)',
      sections: [
        {
          id: 'scope',
          num: '01',
          title: 'Aceitação e Escopo',
          paragraphs: [
            'Ao acessar arsynth.alri.dev, incluindo o portal de verificação (/verify) e o painel administrativo (/dashboard), você concorda com estes Termos de Uso.',
          ],
        },
      ],
    },
    privacy: {
      eyebrow: 'LEGAL / POLÍTICA DE PRIVACIDADE',
      title: 'Política de Privacidade — ARSynth',
      subtitle: 'Verificação anti-alt, tokens /verify, dashboard e logs técnicos',
      sections: [
        {
          id: 'data',
          num: '01',
          title: 'Dados Tratados e Retenção',
          paragraphs: [
            'O ARSynth trata identificadores do Discord, tokens efêmeros de verificação (/verify), sinais anti-alt/anti-raid, estado de sessão do dashboard e logs técnicos retidos por até 30 dias.',
          ],
        },
      ],
    },
    cookies: {
      eyebrow: 'LEGAL / POLÍTICA DE COOKIES',
      title: 'Política de Cookies — ARSynth',
      subtitle: 'Armazenamento essencial e controle de consentimento',
      sections: [
        {
          id: 'categories',
          num: '01',
          title: 'Categorias',
          bullets: [
            'Essenciais: alri_consent_v1, estado de verificação /verify e sessão do dashboard.',
            'Analíticos e Marketing: desligados por padrão até aceite explícito.',
          ],
        },
      ],
    },
  },
};
