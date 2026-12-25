# contact-adapters-in

HTTP controllers and scheduled jobs of the contact context.

| Route                                                   | Controller                    |
| ------------------------------------------------------- | ----------------------------- |
| `POST /contact/messages`                                | `ContactController` (public)  |
| `/contact/admin/messages`                               | `AdminContactController`      |
| `/contact/admin/messages/:id/replies`                   | `AdminContactReplyController` |
| `/contact/admin/mail/{settings,templates,preview,test}` | `AdminMailController`         |

Administrator routes need the admin token and answer `no-store`; a write on a versioned resource needs `If-Match`
(428, 412). `contactProblemMapper` turns the errors into problem documents: 409 for a reply that has not failed, 422
with the field of the request, 502 with the code of a refused mail.

Run `npx nx run-many -t lint typecheck test -p contact-adapters-in`. Decisions D15, D28 and D63.
