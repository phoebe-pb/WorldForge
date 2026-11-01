# E1 — User Account & Authentication

An account gives a person a persistent profile and lets the system identify them when applying world-specific permissions. Guests do not need an account to explore content that is publicly viewable.

**R1 — Valid password definition**: at least 8 characters with an uppercase letter, a lowercase letter and a digit.

---

## US-E1-01 — Register an account

**As an unregistered user, I want to register an account, so that I can create worlds and participate in world collaboration.**

### Acceptance criteria

- [x] **AC-E1-01-01** — Given the email is not registered, when I submit a non-blank display name, email and a valid password that satisfies R1, then an account profile is created for me and I am signed in.
- [x] **AC-E1-01-02** — Given the email is already registered, when I submit the registration form, then registration is rejected with the “Email is already registered” message.
- [x] **AC-E1-01-03** — Given a password is invalid or the “password” and “confirm password” does not match , when I submit the registration form, then registration is rejected and the corresponding error message is displayed.
- [x] **AC-E1-01-04** — Given a display name, an email and/or a password are missing, when I submit the registration form, then registration is rejected and the corresponding error message is displayed.

---

## US-E1-02 — Log in and log out

**As a registered user, I want to log in and log out, so that I can start and end access to my account.**

### Acceptance criteria

- [x] **AC-E1-02-01** — Given I enter a registered email and its correct password, when I click Login, then I am signed in and taken to my WorldForge dashboard.
- [x] **AC-E1-02-02** — Given the email is not registered or the password does not match that email, when I click Login, then no session is created and an error message is displayed.
- [x] **AC-E1-02-03** — Given I forgot my password, when I enter a new password and click “Reset local password”, then the new password is stored and I am signed in.
- [x] **AC-E1-02-04** — Given I am signed in, when I select Log out, then my session is ended and I am returned to the login page.

---

## US-E1-03 — View and update my Profile

**As a registered user, I want to view or update my profile, so that I can see my activity and worlds in one place and keep my personal details, password and photo up to date.**

### Acceptance criteria

- [x] **AC-E1-03-01** — Given I am signed in, when I click my initial-based avatar, then I can see my display name, registered email, my Recent Activity and My worlds.
- [x] **AC-E1-03-02** — Given I am on the Profile page, when I click “Edit Profile”, edit my Display name and/or Bio and click “Save”, then my Profile is updated.
- [x] **AC-E1-03-03** — Given I am on the Profile page, when I click “Change Password”, enter the correct Current password, a valid New password, and enter the same new password in Confirm new password and click “Change password”, then my password is updated.
- [x] **AC-E1-03-04** — Given I am changing my password, when the Current password is incorrect, the New password does not satisfy R1, or Confirm the new password does not match, then my password is not changed and the corresponding error message is displayed.
- [x] **AC-E1-03-05** — Given I am on the Profile page, when I upload a profile image or adjust my existing profile photo, then I can crop and reposition the image before saving, and when I click “Save photo”, the selected cropped area is saved as my profile photo.

---
