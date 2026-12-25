# contact-domain

Rules of the contact context, without framework: the message and its retention, the reply, the mail
template and the job that delivers a mail.

- `ContactMessage` refuses an address that could not be written in a mail header; name and company hold on one line.
- `ContactReply` is final text: braces in it are not variables.
- `MailTemplate` accepts only the variables of its kind (`MAIL_TEMPLATE_VARIABLES`). Version 0 is a shipped text
  that was never saved.
- `NotificationJob` holds the composed mail until it is sent, then drops it. `lastError` is
  `<failure>:<code>` and never quotes a provider.

Run `npx nx run-many -t lint typecheck test -p contact-domain`. Decisions D3, D28 and D63.
