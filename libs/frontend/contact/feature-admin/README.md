# Inbox administration feature

## Purpose

`contact-web-feature-admin` owns the inbox under `/admin/messages` (`/en/admin/messages` in English): filtering, pagination,
selection, read/archive transitions, the replies to the visitors, erasure confirmations and keyboard actions. The page
coordinates an owner store; dataviews and detail components render values and emit intent.

It also owns « Mails » under `/admin/mails` (D63): how the mails leave, read-only, then the two automatic mails and
the reply templates, each on its own page, where the text is previewed as it is typed and can be sent to the owner
before it is saved.

## Public entry points

| Entry point                          | Consumers   |
| ------------------------------------ | ----------- |
| `@vfortin/contact-web-feature-admin` | `web-shell` |

The root publishes `ADMIN_CONTACT_ROUTES` and `ADMIN_MAIL_ROUTES` only. The inbox page, status presentation and component
details remain private; the layout consumes the data owner's separate summary port.

## Provider scope

The authenticated shell mounts the owner route tree lazily. The inbox page provides `AdminInboxStore`, and for the
replies `AdminRepliesStore`, `AdminMailStore` and `InboxConversationService`, which joins them: the replies of the
message on screen, the one being written and the texts kept for the other messages. Successful mutations invalidate
shared owner summary state without making the page or layout perform duplicate unread-count queries.

Both mail pages provide `AdminMailStore`; the page of a template adds `AdminMailPreviewStore`.

## Invariants

- Filter/query changes discard obsolete answers and maintain a valid page after mutations.
- Writes preserve observed versions and make conflicts visible.
- Destructive erasure uses accessible confirmation and respects pending state: while a write runs, such
  as the automatic read of the message shown, the actions ignore presses but keep the focus.
- After an archive or an erasure, or when a message changed or deleted elsewhere leaves the list, the focus goes to
  the row that took its place, then to the panel of the empty list.
- The text of a reply belongs to its message: it stays when another one is opened, when its sending is refused and
  when the list changes. Leaving the page with one asks first.
- Message bodies render as text, never trusted HTML; transport details stay in data access.
- A rendered mail only shows in a frame whose `sandbox` is empty, through `srcdoc`: no trusted HTML and no
  permission for the document. `mailFrameDocument` gives it the colours of the administration and takes the address
  of its links, which the sandbox would not open.
- The preview waits for 400 ms without typing and keeps the last good rendering during an error or a failure, never
  the one of the other language. A test sends the text on screen to the owner; the visitors only receive what is
  saved.
- The delivery section names the variables of the server and shows no secret.
- The inbox is the list and the message edge to edge under the page header, apart by one hairline; « Mails »
  and the page of a mail are settings sections (`uiSettings`), and their rows are `uiItem` parts.
- Keyboard actions operate on active selection and do not intercept typing in form controls.
- Pages are localized (`@@admin.inbox.*`, `@@admin.mails.*`, D18), client-rendered and excluded from the public initial
  feature graph.

## Validation

Run `npx nx run-many -t lint typecheck test -p contact-web-feature-admin`, then
`npx nx run architecture:test`. Component tests cover filtering, selection, keyboard intent and
confirmations. Store tests belong to data access; authenticated stack tests qualify real transitions.
See [testing](../../../../docs/workspace/testing.md), decisions D18, D19, D36 and D63.
