# End-to-end tests

This directory is reserved for browser-driven tests that exercise the running frontend and backend together from a user's perspective.

Suitable flows include:

- register or sign in, create a world, and create an entity;
- create, update, and delete a relationship and observe the graph update;
- verify owner, co-owner, editor, viewer, outsider, and unauthenticated permissions through the UI.

No E2E test framework is installed yet. Unit or API/integration tests must not be placed here, and this directory is not part of the current automated test command.
