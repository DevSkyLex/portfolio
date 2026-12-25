import { isBuiltInTemplate } from '@vfortin/contact-application';
import type { MailTemplateDto } from '@vfortin/contact-contracts';
import {
  MAIL_TEMPLATE_VARIABLES,
  type MailTemplate,
  type MailTemplateProps,
} from '@vfortin/contact-domain';

/**
 * Function toMailTemplateDto
 *
 * @description
 * Serializes a template with the variables of its kind.
 * @param {MailTemplate} template - Template to serialize.
 * @param {number} version - Stored version, when a save has just changed it.
 * @returns {MailTemplateDto} Template of the administration.
 */
export function toMailTemplateDto(
  template: MailTemplate,
  version: number = template.version,
): MailTemplateDto {
  const props: MailTemplateProps = template.snapshot();
  return {
    id: props.id,
    kind: props.kind,
    name: props.name,
    enabled: props.enabled,
    subject: { fr: props.subject.fr, en: props.subject.en },
    body: { fr: props.body.fr, en: props.body.en },
    builtIn: isBuiltInTemplate(props.id),
    variables: [...MAIL_TEMPLATE_VARIABLES[props.kind]],
    updatedAt: props.updatedAt?.toISOString() ?? null,
    version,
  };
}
