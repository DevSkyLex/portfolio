# contact-composition

Nest module of the contact context and its database tasks. `ContactModule.register` takes the addresses and the
credential of one transport (`ContactMailOptions`, `smtp` or `resend`) and builds that transport only;
`mailSender` replaces it in tests.

Run `npx nx run-many -t lint typecheck test -p contact-composition`. Decisions D28 and D63.
