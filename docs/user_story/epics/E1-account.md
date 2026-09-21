# E1 — User Account & Authentication

An account gives a person a persistent profile and lets the system identify them when applying world-specific permissions. Guests do not need an account to explore content that is publicly viewable.
---

## US-E1-01 — Register an account

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Completed

**As a visitor, I want to register an account, so that I can create worlds and participate in world collaboration。**

### Acceptance criteria
- [x] **AC-E1-01-01** — Given the email is not already registered, when I submit valid display name, email and password (at least 8 characters with uppercase, lowercase and digit), then an account profile is created for me and I am signed in.
- [x] **AC-E1-01-02** — Given registration succeeds, when I continue into the platform, then the system recognises me as the registered user. 
- [x] **AC-E1-01-03** — Given a password is shorter than 8 characters or missing an uppercase letter, a lowercase letter or a digit, when I submit the registration form, then registration is rejected and a password error message is displayed. 
- [x] **AC-E1-01-04** — Given the email is already registered, when I submit the registration form, then registration is rejected with a registered email error message.
- [x] **AC-E1-01-05** — Given a display name, an email and/or a password are missing, when I submit the registration form, then registration is rejected and missing fields are identified with error messages.
- [x] **AC-E1-01-06** — Given other user already uses the same display name, when I register with it, then my account is still created and the two of us are distinguished by our email addresses
- [x] **AC-E1-01-07** — Given the “password” and “confirm password” do not match, when I submit the registration form, then registration is rejected and an unmatched password error message is displayed. 

---

## US-E1-02 — Log in and log out

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Partial

**As a registered user, I want to log in and log out, so that I can securely start and end access to my account.**

### Acceptance criteria

- [x] **AC-E1-02-01** — Given I have a registered account, when I enter its email and matching password and select Login, then I am signed in and taken to my WorldForge dashboard.
- [x] **AC-E1-02-02** — Given the email is not registered or the password does not match that email, when I select Login, then no session is created and an invalid-credentials error message is displayed.
- [x] **AC-E1-02-03** — Given I am signed in, when I select Log out, then my session is ended and I am returned to the login page.
- [ ] **AC-E1-02-04** — Given I am logged out, when I attempt to access the platform, I can user functionalities available to Guest

---

## US-E1-03 — View my account profile

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Partial

**As a registered user, I want to view my account profile, so that I can confirm which identity represents me in WorldForge.**

### Acceptance criteria
- [ ] **AC-E1-03-01** — Given I am signed in, when I open My Profile, then my display name and email are shown as the identity used by WorldForge.
- [x] **AC-E1-03-02** — Given my activity inside a world, when an authorised user views that activity, then the same display name identifies me consistently.
- [ ] **AC-E1-03-03** — Given I am not signed in, when I open the private profile route directly, then profile data is not returned and I am required to log in.

---

## US-E1-04 — Update my account

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Not started

**As a registered user, I want to edit my account profile, so that I can update the identity that represent me in WorldForge.**

### Acceptance criteria

- [ ] **AC-E1-04-01** — Given I am signed in, when I enter a valid non-blank display name and save the change, then my profile is updated and the new display name is shown wherever my identity appears in WorldForge. 
- [ ] **AC-E1-04-02** — Given the new display name is blank or whitespace-only, when I attempt to save it, then the update is rejected, an error message is displayed, and the previous display name is retained.
- [ ] **AC-E1-04-03** — Given another user already uses the same display name, when I save that name, then the update is allowed since accounts are uniquely distinguished by email address.

## US-E1-05 — Protect account information

**Priority:** Should | **Source:** Functionality Alignment Checklist §1
**Status:** Completed

- [x] **AC-E1-05-01** — Given I create or change a password, when the system stores it, then it is not stored or returned as readable plaintext.
- [x] **AC-E1-05-02** — Given the platform returns my account or profile data, when the response is produced, then it may include my user ID, display name, and email but never includes my password, password hash, or authentication token.
- [x] **AC-E1-05-03** — Given a request to a protected account or world endpoint has no valid signed-in session, when the backend receives it, then the request is rejected and protected data is not returned.
- [x] **AC-E1-05-04** — Given a Guest, Viewer, Editor, or Co-owner sends a direct request for an Owner-only operation, when the backend checks the request, then it refuses the operation even if the user bypasses the interface in some ways.
