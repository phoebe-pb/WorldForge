# E1 — User Account & Authentication

An account gives a person a persistent profile and lets the system identify them when applying world-specific permissions. Guests do not need an account to explore content that is publicly viewable.

Acceptance criteria in this epic describe the target functionality from the latest Functionality Alignment Checklist. They are left unchecked until the implementation is verified against them.

---

## US-E1-01 — Register an account

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Completed

**As a visitor, I want to register an account, so that I can create worlds and participate in world collaboration.**

### Acceptance criteria

- [x] **AC-E1-01-01** — Given I am not signed in, when I submit valid required registration details, then an account and profile are created for me.
- [x] **AC-E1-01-02** — Given required registration details are missing or invalid, when I submit the form, then no account is created and the invalid fields are identified.
- [x] **AC-E1-01-03** — Given the account identifier is already in use, when I submit the form, then registration is rejected with a clear message.
- [x] **AC-E1-01-04** — Given registration succeeds, when I continue into the application, then the system recognises me as the registered user.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E1-01-01 | `backend/tests/integration/test_auth.py`<br>`frontend/src/components/AuthPanel.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E1-01-02 | `backend/tests/integration/test_auth.py`<br>`frontend/src/components/AuthPanel.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E1-01-03 | `backend/tests/integration/test_auth.py`<br>`frontend/src/components/AuthPanel.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E1-01-04 | `backend/tests/integration/test_auth.py`<br>`frontend/src/components/AuthPanel.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Passed |

---

## US-E1-02 — Log in and log out

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Completed

**As a registered user, I want to log in and log out, so that I can securely start and end access to my account.**

### Acceptance criteria

- [x] **AC-E1-02-01** — Given I have a registered account, when I submit valid credentials, then I am signed in and can access account-only functions.
- [x] **AC-E1-02-02** — Given my credentials are invalid, when I attempt to log in, then no authenticated session is created and I receive a clear error.
- [x] **AC-E1-02-03** — Given I am signed in, when I log out, then my authenticated session ends.
- [x] **AC-E1-02-04** — Given I have logged out, when I attempt an account-only action, then I am required to log in again.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E1-02-01 | `backend/tests/integration/test_auth.py`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E1-02-02 | `backend/tests/integration/test_auth.py`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E1-02-03 | `backend/tests/integration/test_auth.py`<br>`frontend/src/App.component.test.tsx` | Passed |
| AC-E1-02-04 | `backend/tests/integration/test_auth.py`<br>`frontend/src/App.component.test.tsx` | Passed |
---

## US-E1-03 — View my account profile

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Partial

**As a registered user, I want to view my account profile, so that I can confirm which identity represents me in WorldForge.**

### Acceptance criteria

- [ ] **AC-E1-03-01** — Given I am signed in, when I open my profile, then I can see the account information used to identify me.
- [x] **AC-E1-03-02** — Given my activity is attributed inside a world, when an authorised user views that attribution, then it identifies my account/profile consistently.
- [x] **AC-E1-03-03** — Given I am not signed in, when I request a private profile page, then the request is refused.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E1-03-01 | `backend/tests/integration/test_auth.py`<br>`frontend/src/views/UserProfile.component.test.tsx`<br>`frontend/src/App.component.test.tsx` | Met partial criteria |
| AC-E1-03-02 | `backend/tests/integration/test_entity_resources.py`<br>`backend/tests/integration/test_world_versions.py` | Passed |
| AC-E1-03-03 | `backend/tests/integration/test_auth.py`<br>`frontend/src/App.component.test.tsx` | Passed |
---

## US-E1-04 — Protect account information

**Priority:** Must | **Source:** Functionality Alignment Checklist §1
**Status:** Completed

**As a registered user, I want to have my password and sensitive account information handled securely, so that my account cannot be exposed or used by another person.**

### Acceptance criteria

- [x] **AC-E1-04-01** — Given I create or change a password, when the system stores it, then it is not stored or returned as readable plaintext.
- [x] **AC-E1-04-02** — iven account information is returned to a client, when the response is produced, then passwords and other authentication secrets are excluded.
- [x] **AC-E1-04-03** — Given an unauthenticated or unauthorised request targets protected account information, when the backend receives it, then access is refused.
- [x] **AC-E1-04-04** — Given permission checks are required, when a protected action reaches the backend, then access is decided server-side rather than relying only on hidden interface controls.

### Verification

| AC ID | Test file | Result |
|---|---|---|
| AC-E1-04-01 | `backend/tests/integration/test_auth.py`<br>`backend/tests/unit/test_security.py`<br>`backend/tests/unit/test_permissions.py` | Passed |
| AC-E1-04-02 | `backend/tests/integration/test_auth.py`<br>`backend/tests/unit/test_security.py`<br>`backend/tests/unit/test_permissions.py` | Passed |
| AC-E1-04-03 | `backend/tests/integration/test_auth.py`<br>`backend/tests/unit/test_security.py`<br>`backend/tests/unit/test_permissions.py` | Passed |
| AC-E1-04-04 | `backend/tests/integration/test_auth.py`<br>`backend/tests/unit/test_security.py`<br>`backend/tests/unit/test_permissions.py` | Passed |