# contact-adapters-out

Drizzle repositories, unit of work, rate limiter and mail transports of the contact context.

- `NodemailerMailSender` (SMTP, or `json:` that sends nothing) and `ResendMailSender` (`fetch`, 10 s, no
  redirection) implement `MailSender`. Both turn a failure into a `MailDeliveryError` made of a code: an address,
  a text or a provider answer never reaches a log.
- The key of a job is the Message-ID over SMTP and the idempotency key at Resend.
- Migrations live in `apps/contact-service/migrations` and are generated:
  `npx drizzle-kit generate --config apps/contact-service/drizzle.config.ts`.

Run `npx nx run-many -t lint typecheck test -p contact-adapters-out` (PGlite, no network). Decisions D3, D28 and D63.
