import type { MailTemplateFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/models/mail-template-form-values.model';
import {
  toMailTemplateDraft,
  toMailTemplateValues,
} from '@internal/contact-web-feature-admin/lib/utils/mail-template-values/mail-template-values.utils';
import { NOTIFICATION, SHIPPED_REPLY } from '@internal/contact-web-feature-admin/lib/testing/mails';

describe('toMailTemplateValues', () => {
  it('gives the form what the owner may change', () => {
    expect(toMailTemplateValues(SHIPPED_REPLY)).toEqual({
      name: 'Décliner',
      enabled: true,
      subject: SHIPPED_REPLY.subject,
      body: SHIPPED_REPLY.body,
    });
  });

  it('fills the English fields that the notification does not have', () => {
    const values: MailTemplateFormValues = toMailTemplateValues(NOTIFICATION);
    expect(values.subject).toEqual({ fr: 'Message de {{name}}', en: '' });
    expect(values.body.en).toBe('');
  });
});

describe('toMailTemplateDraft', () => {
  const values: MailTemplateFormValues = {
    name: ' Devis ',
    enabled: false,
    subject: { fr: ' Votre devis ', en: ' Your quote ' },
    body: { fr: '\nVoici.\n', en: '\nHere.\n' },
  };

  it('stores the texts without the blanks around them', () => {
    expect(toMailTemplateDraft(values, 'reply')).toEqual({
      name: 'Devis',
      enabled: false,
      subject: { fr: 'Votre devis', en: 'Your quote' },
      body: { fr: 'Voici.', en: 'Here.' },
    });
  });

  it('gives the notification no English text', () => {
    expect(toMailTemplateDraft(values, 'notification')).toMatchObject({
      subject: { fr: 'Votre devis', en: null },
      body: { fr: 'Voici.', en: null },
    });
  });
});
