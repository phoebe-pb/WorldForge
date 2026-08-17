# E1 — Account & Access

Users need an identity before they can own or contribute to a world.

---

## US-E1-01 — Register an account
 
**Priority:** Must | **Iteration:** 1 | **Source:** client 12/08 — "registers and editors"
 
**As a** visitor
**I want** to register an account with my email, a display name and a password
**so that** the worlds I create belong to me and collaborators can tell who I am.
 
### Acceptance criteria
- [ ] Given the email is not already registered, when I submit it with a display name and a password, then my account is created and I am signed in.
- [ ] Given the email is already registered, when I submit the registration form, then registration is rejected and I am told the email is already in use.
- [ ] Given I am logged in, when I change my display name in my account settings, then the new name is saved and used wherever my contributions are attributed.
### Notes
- Email verification, social login and password strength rules are out of scope this semester unless the client asks for them.
---
 
## US-E1-02 — Log in and log out
 
**Priority:** Must | **Iteration:** 1 | **Source:** inferred
 
**As a** registered user
**I want** to log in and log out
**so that** my worlds and permissions are tied to my identity and my session can be ended safely.
 
### Acceptance criteria
- [ ] Given I have a registered account, when I log in with the correct email and password, then I am signed in and taken to my list of worlds.
- [ ] Given the email or password is incorrect, when I attempt to log in, then I am told the credentials are invalid and no session is created.
- [ ] Given I am logged in, when I log out, then my session ends and protected pages require logging in again.
- [ ] Given I am logged out, when I open a page that requires an account, then I am redirected to the login page.