/**
 * Constant MAIL_VARIABLE_LABELS
 *
 * @description
 * Name of each variable of the templates in the language of the administration. A variable that is not here
 * shows its code.
 *
 * @type {ReadonlyMap<string, string>}
 */
export const MAIL_VARIABLE_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['name', $localize`:@@admin.mails.variable.name:Nom`],
  ['company', $localize`:@@admin.mails.variable.company:Entreprise`],
  ['email', $localize`:@@admin.mails.variable.email:E-mail`],
  ['subject', $localize`:@@admin.mails.variable.subject:Objet`],
  ['message', $localize`:@@admin.mails.variable.message:Message`],
  ['date', $localize`:@@admin.mails.variable.date:Date`],
  ['locale', $localize`:@@admin.mails.variable.locale:Langue`],
  ['site', $localize`:@@admin.mails.variable.site:Site`],
]);

/**
 * Constant REPLY_VARIABLES
 *
 * @description
 * Variables of a reply, for a new template before the list of the service is known.
 *
 * @type {readonly string[]}
 */
export const REPLY_VARIABLES: readonly string[] = ['name', 'company', 'subject', 'date'];
