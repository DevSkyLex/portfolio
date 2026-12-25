# contact-contracts

Zod Mini schemas shared by the contact service and the site: the public form, the administrator inbox, the replies
(`admin-reply.contract`) and the mails (`admin-mail.contract`). The browser imports their types only.

The JSON fixtures of `src/lib/testing` are what the service must answer: its HTTP specs compare against them.

Run `npx nx run-many -t lint typecheck test -p contact-contracts`. Decisions D15 and D63.
