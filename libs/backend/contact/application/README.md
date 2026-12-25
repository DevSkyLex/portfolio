# contact-application

Use cases and ports of the contact context.

- **Messages**: submit, list, mark, archive, delete, purge.
- **Replies**: `ReplyToContactMessage` stores the reply, answers the message and queues the mail in one unit of
  work; `ListContactReplies` reads the state of each job; `RetryContactReply` queues a failed one again.
- **Mails**: shipped templates (`BUILT_IN_TEMPLATES`) merged with the stored ones, one pure renderer for the
  worker, the preview and the test, `SendTestMail` to the owner only.
- **Delivery**: `DeliverPendingNotifications` sends what the jobs hold. `MailDeliveryError` tells whether to
  try again and, after a quota, when.

The recipient of a reply is never part of a request: it is the stored address. An acknowledgement never repeats
what the visitor typed.

Run `npx nx run-many -t lint typecheck test -p contact-application`. Decisions D3, D28 and D63.
