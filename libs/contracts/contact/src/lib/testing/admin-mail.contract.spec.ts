import {
  MailPreviewRequestSchema,
  MailSettingsDtoSchema,
  MailTemplateListSchema,
  MailTemplateRequestSchema,
} from '@internal/contact-contracts/lib/admin-mail.contract';
import list from '@internal/contact-contracts/lib/testing/mail-template-list.fixture.json';

describe('MailTemplateListSchema', (): void => {
  it('accepts the fixture shared by the service and the administration', (): void => {
    expect(MailTemplateListSchema.parse(list)).toEqual(list);
  });
});

describe('MailTemplateRequestSchema', (): void => {
  it('takes the editable fields of a template only', (): void => {
    const [, reply] = list.member;
    expect(MailTemplateRequestSchema.parse(reply)).toEqual({
      name: reply?.name,
      enabled: true,
      subject: reply?.subject,
      body: reply?.body,
    });
  });

  it('reports the language of an empty text', (): void => {
    const result: ReturnType<typeof MailTemplateRequestSchema.safeParse> =
      MailTemplateRequestSchema.safeParse({
        ...list.member[1],
        body: { fr: 'Bonjour', en: ' ' },
      });
    expect(result.error?.issues.map((issue): string => issue.path.join('.'))).toEqual(['body.en']);
  });
});

describe('MailPreviewRequestSchema', (): void => {
  it('refuses an unknown kind or language', (): void => {
    const request: Record<string, string> = {
      kind: 'reply',
      locale: 'fr',
      subject: 'Re',
      body: 'Bonjour',
    };
    expect(MailPreviewRequestSchema.safeParse(request).success).toBe(true);
    expect(MailPreviewRequestSchema.safeParse({ ...request, kind: 'other' }).success).toBe(false);
    expect(MailPreviewRequestSchema.safeParse({ ...request, locale: 'de' }).success).toBe(false);
  });
});

describe('MailSettingsDtoSchema', (): void => {
  it('has no room for a credential', (): void => {
    expect(
      MailSettingsDtoSchema.parse({
        transport: 'resend',
        from: 'a@exemple.fr',
        replyTo: 'b@exemple.fr',
        notifyTo: 'b@exemple.fr',
        acknowledgement: false,
        apiKey: 'secret',
      }),
    ).not.toHaveProperty('apiKey');
  });
});
