# E1 — User Account & Authentication

An account gives a person a persistent profile and lets the system identify them when applying world-specific permissions. Guests do not need an account to explore content that is publicly viewable.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E1-01 — Register an account

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Target requirement — implementation verification pending

**As a visitor, I want to register an account, so that I can create worlds and participate in world collaboration.**

### Acceptance criteria

- [ ] Given I am not signed in, when I submit valid required registration details, then an account and profile are created for me.
- [ ] Given required registration details are missing or invalid, when I submit the form, then no account is created and the invalid fields are identified.
- [ ] Given the account identifier is already in use, when I submit the form, then registration is rejected with a clear message.
- [ ] Given registration succeeds, when I continue into the application, then the system recognises me as the registered user.

---

## US-E1-02 — Log in and log out

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Target requirement — implementation verification pending

**As a registered user, I want to log in and log out, so that I can securely start and end access to my account.**

### Acceptance criteria

- [ ] Given I have a registered account, when I submit valid credentials, then I am signed in and can access account-only functions.
- [ ] Given my credentials are invalid, when I attempt to log in, then no authenticated session is created and I receive a clear error.
- [ ] Given I am signed in, when I log out, then my authenticated session ends.
- [ ] Given I have logged out, when I attempt an account-only action, then I am required to log in again.

---

## US-E1-03 — View my account profile

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Target requirement — implementation verification pending

**As a registered user, I want to view my account profile, so that I can confirm which identity represents me in WorldForge.**

### Acceptance criteria

- [ ] Given I am signed in, when I open my profile, then I can see the account information used to identify me.
- [ ] Given my activity is attributed inside a world, when an authorised user views that attribution, then it identifies my account/profile consistently.
- [ ] Given I am not signed in, when I request a private profile page, then the request is refused.

---

## US-E1-04 — Protect account information

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Target requirement — implementation verification pending

**As a registered user, I want to have my password and sensitive account information handled securely, so that my account cannot be exposed or used by another person.**

### Acceptance criteria

- [ ] Given I create or change a password, when the system stores it, then it is not stored or returned as readable plaintext.
- [ ] Given account information is returned to a client, when the response is produced, then passwords and other authentication secrets are excluded.
- [ ] Given an unauthenticated or unauthorised request targets protected account information, when the backend receives it, then access is refused.
- [ ] Given permission checks are required, when a protected action reaches the backend, then access is decided server-side rather than relying only on hidden interface controls.
