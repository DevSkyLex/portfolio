import { MailTemplate, type MailTemplateProps } from '@vfortin/contact-domain';
import { SITE_NAME } from '@internal/contact-application/lib/mail/mail-settings';

/**
 * Constant NOTIFICATION_TEMPLATE_ID
 * @readonly
 *
 * @description
 * Identifier of the only notification template, stored or not.
 *
 * @type {string}
 */
export const NOTIFICATION_TEMPLATE_ID: string = '5f0c3f0e-6d1b-4a52-9a53-1f6c7f0b1a01';

/**
 * Constant ACKNOWLEDGEMENT_TEMPLATE_ID
 * @readonly
 *
 * @description
 * Identifier of the only acknowledgement template, stored or not.
 *
 * @type {string}
 */
export const ACKNOWLEDGEMENT_TEMPLATE_ID: string = '5f0c3f0e-6d1b-4a52-9a53-1f6c7f0b1a02';

/**
 * Function builtIn
 *
 * @description
 * Completes a built-in text with the state of a template nobody has saved.
 * @param {Omit<MailTemplateProps, 'updatedAt' | 'version'>} props - Identifier and text.
 * @returns {MailTemplate} Template at version 0.
 */
function builtIn(props: Omit<MailTemplateProps, 'updatedAt' | 'version'>): MailTemplate {
  return MailTemplate.rehydrate({ ...props, updatedAt: null, version: 0 });
}

/**
 * Constant NOTIFICATION_TEMPLATE
 * @readonly
 *
 * @description
 * Shipped notification, also used for the jobs queued before mails were stored.
 *
 * @type {MailTemplate}
 */
export const NOTIFICATION_TEMPLATE: MailTemplate = builtIn({
  id: NOTIFICATION_TEMPLATE_ID,
  kind: 'notification',
  name: 'Notification',
  enabled: true,
  subject: { fr: '[Portfolio] {{subject}} — {{name}}', en: null },
  body: {
    fr: [
      '{{name}} vous a écrit depuis le site.',
      '',
      'Objet\u00a0: {{subject}}',
      'Entreprise\u00a0: {{company}}',
      'Adresse\u00a0: {{email}}',
      'Langue\u00a0: {{locale}}',
      'Reçu le\u00a0: {{date}}',
      '',
      '{{message}}',
    ].join('\n'),
    en: null,
  },
  position: 0,
});

/**
 * Constant BUILT_IN_TEMPLATES
 * @readonly
 *
 * @description
 * Texts shipped with the service. A stored template with the same identifier replaces one, and deleting that
 * row brings the text back.
 *
 * @type {readonly MailTemplate[]}
 */
export const BUILT_IN_TEMPLATES: readonly MailTemplate[] = [
  NOTIFICATION_TEMPLATE,
  builtIn({
    id: ACKNOWLEDGEMENT_TEMPLATE_ID,
    kind: 'acknowledgement',
    name: 'Accusé de réception automatique',
    enabled: false,
    subject: { fr: 'Votre message est bien arrivé', en: 'Your message has arrived' },
    body: {
      fr: [
        'Bonjour,',
        '',
        'Votre message du {{date}}, envoyé depuis {{site}}, est bien arrivé. Objet\u00a0: {{subject}}.',
        '',
        'Je le lirai et vous répondrai à cette adresse. Cet e-mail est automatique\u00a0; si vous souhaitez ajouter une précision, vous pouvez y répondre.',
        '',
        SITE_NAME,
      ].join('\n'),
      en: [
        'Hello,',
        '',
        'Your message of {{date}}, sent from {{site}}, has arrived. Subject: {{subject}}.',
        '',
        'I will read it and reply to this address. This e-mail is automatic; if you want to add something, you can reply to it.',
        '',
        SITE_NAME,
      ].join('\n'),
    },
    position: 0,
  }),
  builtIn({
    id: '5f0c3f0e-6d1b-4a52-9a53-1f6c7f0b1a03',
    kind: 'reply',
    name: 'Accusé de réception personnel',
    enabled: true,
    subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
    body: {
      fr: [
        'Bonjour {{name}},',
        '',
        'Merci pour votre message du {{date}}. Je l’ai lu et je prends le temps de l’étudier avant de vous répondre.',
        '',
        'Je reviens vers vous dans les prochains jours.',
        '',
        'Bien à vous,',
        SITE_NAME,
      ].join('\n'),
      en: [
        'Hello {{name}},',
        '',
        'Thank you for your message of {{date}}. I have read it and I am taking the time to look into it before I answer.',
        '',
        'I will get back to you in the next few days.',
        '',
        'Best regards,',
        SITE_NAME,
      ].join('\n'),
    },
    position: 1,
  }),
  builtIn({
    id: '5f0c3f0e-6d1b-4a52-9a53-1f6c7f0b1a04',
    kind: 'reply',
    name: 'Proposer un échange',
    enabled: true,
    subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
    body: {
      fr: [
        'Bonjour {{name}},',
        '',
        'Merci pour votre message du {{date}}. Je vous propose d’en parler de vive voix, par téléphone ou en visioconférence. Trente minutes suffisent.',
        '',
        'Pouvez-vous m’indiquer deux ou trois créneaux qui vous conviennent, et le numéro où vous joindre si vous préférez le téléphone\u00a0?',
        '',
        'Bien à vous,',
        SITE_NAME,
      ].join('\n'),
      en: [
        'Hello {{name}},',
        '',
        'Thank you for your message of {{date}}. I suggest we talk about it, by phone or on a video call. Thirty minutes are enough.',
        '',
        'Could you send me two or three times that suit you, and the number to reach you on if you prefer the phone?',
        '',
        'Best regards,',
        SITE_NAME,
      ].join('\n'),
    },
    position: 2,
  }),
  builtIn({
    id: '5f0c3f0e-6d1b-4a52-9a53-1f6c7f0b1a05',
    kind: 'reply',
    name: 'Demander des précisions',
    enabled: true,
    subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
    body: {
      fr: [
        'Bonjour {{name}},',
        '',
        'Merci pour votre message du {{date}}. Pour vous répondre précisément, il me manque quelques éléments\u00a0:',
        '',
        '- le contexte et ce qui existe déjà\u00a0;',
        '- le résultat attendu\u00a0;',
        '- le calendrier et, si vous l’avez fixé, le budget.',
        '',
        'Quelques lignes suffisent.',
        '',
        'Bien à vous,',
        SITE_NAME,
      ].join('\n'),
      en: [
        'Hello {{name}},',
        '',
        'Thank you for your message of {{date}}. To give you a precise answer, I need a few more details:',
        '',
        '- the context and what already exists;',
        '- the result you expect;',
        '- the schedule and, if you have set one, the budget.',
        '',
        'A few lines are enough.',
        '',
        'Best regards,',
        SITE_NAME,
      ].join('\n'),
    },
    position: 3,
  }),
  builtIn({
    id: '5f0c3f0e-6d1b-4a52-9a53-1f6c7f0b1a06',
    kind: 'reply',
    name: 'Décliner',
    enabled: true,
    subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
    body: {
      fr: [
        'Bonjour {{name}},',
        '',
        'Merci pour votre message du {{date}}. Je ne peux pas donner suite à votre demande, et je préfère vous le dire dès maintenant pour que vous puissiez vous organiser.',
        '',
        'Je vous souhaite de trouver rapidement la bonne personne.',
        '',
        'Bien à vous,',
        SITE_NAME,
      ].join('\n'),
      en: [
        'Hello {{name}},',
        '',
        'Thank you for your message of {{date}}. I am not able to take this on, and I would rather tell you now so that you can plan accordingly.',
        '',
        'I hope you find the right person soon.',
        '',
        'Best regards,',
        SITE_NAME,
      ].join('\n'),
    },
    position: 4,
  }),
];

/**
 * Constant KIND_ORDER
 * @readonly
 *
 * @description
 * Order of the kinds in the administration.
 *
 * @type {readonly MailTemplateProps['kind'][]}
 */
const KIND_ORDER: readonly MailTemplateProps['kind'][] = [
  'notification',
  'acknowledgement',
  'reply',
];

/**
 * Function isBuiltInTemplate
 *
 * @description
 * Tells whether deleting a template brings a shipped text back instead of removing it.
 * @param {string} id - Template identifier.
 * @returns {boolean} Whether the service ships this template.
 */
export function isBuiltInTemplate(id: string): boolean {
  return BUILT_IN_TEMPLATES.some((template): boolean => template.id === id);
}

/**
 * Function mergeTemplates
 *
 * @description
 * Lays the stored templates over the built-in ones.
 * @param {readonly MailTemplate[]} stored - Templates of the repository.
 * @returns {MailTemplate[]} Every template, by kind then position.
 */
export function mergeTemplates(stored: readonly MailTemplate[]): MailTemplate[] {
  const merged: Map<string, MailTemplate> = new Map(
    [...BUILT_IN_TEMPLATES, ...stored].map((template): [string, MailTemplate] => [
      template.id,
      template,
    ]),
  );
  const rank: (template: MailTemplate) => number = (template: MailTemplate): number => {
    const { kind, position }: MailTemplateProps = template.snapshot();
    return KIND_ORDER.indexOf(kind) * 1_000_000 + position;
  };
  return [...merged.values()].sort((a, b): number => rank(a) - rank(b));
}

/**
 * Function findTemplate
 *
 * @description
 * Reads one template out of the merged ones.
 * @param {readonly MailTemplate[]} stored - Templates of the repository.
 * @param {string} id - Template identifier.
 * @returns {MailTemplate | null} Template, or `null` when neither stored nor shipped.
 */
export function findTemplate(stored: readonly MailTemplate[], id: string): MailTemplate | null {
  return mergeTemplates(stored).find((template): boolean => template.id === id) ?? null;
}
