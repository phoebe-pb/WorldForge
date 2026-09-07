# E1 — Account & Access

Users need an identity before they can own or contribute to a world.

**Status legend:** `Done` — every acceptance criterion is met. `Partial` — some criteria
met. `Not started` — no implementation yet. Status reflects code review as at 07/09/2026, not a new runtime acceptance test.
Items needing a decision or a fix from another team member are tracked in
`docs/user_story/follow-ups.md`.

---

## US-E1-01 — Register an account

**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "registers and editors"
**Status:** Partial — `POST /api/auth/register`; the display-name criteria are not met (FU-01)

**As a** visitor
**I want** to register an account with my email, a display name and a password
**so that** my worlds belong to me and collaborators know who I am.

### Acceptance criteria
- [x] Given the email is not already registered, when I submit it with a display name and a password, then my account is created and I am signed in.
- [x] Given the email is already registered, when I submit the registration form, then registration is rejected and I am told the email is already in use.
- [x] Given my password is shorter than 8 characters or missing an uppercase letter, a lowercase letter or a digit, when I submit the registration form, then it is rejected and I am told what the password must contain.
- [ ] Given someone else already uses the same display name, when I register with it, then my account is still created and the two of us are distinguished by our email addresses.
- [ ] Given registration is rejected because something is already in use, when I read the message, then it names the field that actually clashed.

### Out of scope
- Changing a display name after registration. That is US-E1-03.

### Requires clarification
- Email verification, password reset by email, and social login (e.g. Google). None of
  the three was put to the client on 12/08, so all remain unanswered. Working assumption:
  they stay out of the MVP. To be confirmed with the client.

---

## US-E1-02 — Log in and log out

**Priority:** Must | **Iteration:** 1 | **Source:** inferred
**Status:** Done — `POST /api/auth/login`; session held in `localStorage` by `frontend/src/App.tsx`

**As a** registered user
**I want** to log in and log out
**so that** only I can reach my worlds.

### Acceptance criteria
- [x] Given I have a registered account, when I log in with the correct email and password, then I am signed in and taken to my list of worlds.
- [x] Given the email or password is incorrect, when I attempt to log in, then I am told the credentials are invalid and no session is created.
- [x] Given I am logged in, when I log out, then my session ends and protected pages require logging in again.
- [x] Given I am logged out, when I open a page that requires an account, then I am redirected to the login page.

### Notes
- The login page also offers a "Reset local password" action. That is a development
  shortcut, not a feature of this story, and it has to be removed before handover.
  See FU-02.

---

## US-E1-03 — Change my display name

**Priority:** Should | **Iteration:** 2 | **Source:** client 12/08 — collaborators need to know who contributed
**Status:** Not started — no endpoint; the profile's Edit Profile button has no action

Split out of US-E1-01, where it sat as a fourth criterion under "register an account" and
was never picked up for implementation.

**As a** registered user
**I want** to change my display name
**so that** collaborators see the name I want to be known by.

### Acceptance criteria
- [ ] Given I am logged in, when I change my display name, then the new name is saved.
- [ ] Given I have changed my display name, when someone looks at anything I created or edited, then the new name is shown wherever my contribution is attributed.
- [ ] Given I submit an empty display name, when I save, then it is rejected and my existing name is kept.
- [ ] Given I am logged out, when a request to change a display name reaches the server anyway, then it is refused.

### Out of scope
- Changing an account's email address, and deleting an account. Neither has been asked
  for; raise with the client if either is expected in the MVP.
