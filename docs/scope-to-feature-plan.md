# Scope To Feature Plan

## Current Priority

The first build should make world management solid before expanding into AI and graph-heavy features.

Priority 1:

- User registration and login.
- Main dashboard with navigation to major feature areas.
- Create, search, filter, open, and delete worlds.
- Separate worlds by user role: owner/co-owner, editor, viewer.
- Manage predefined entity layers for each world.
- Create and list entities inside a selected world.

Priority 2:

- Invite or assign members to a world.
- Store owner, co-owner, editor, and viewer permissions.
- Editor proposal workflow where edits wait for owner approval.
- Version history and rollback for entities.

Priority 3:

- AI agent chat panel.
- AI lore generation using existing world/entity context.
- User review before accepting AI output.

Priority 4:

- Knowledge graph relationship management.
- Graph visualization of entity relationships.
- Search improvements beyond basic keyword filtering.

## Current Scaffold Status

Implemented now:

- Dashboard shell.
- World Management page.
- Local JSON storage.
- Login/register/local password reset.
- Strong password and confirm password checks.
- Create world.
- Delete world for owner/co-owner roles.
- Search and role filter for worlds.
- Entity setup display.
- Create and list entities.
- Placeholder entry points for AI Agent, Knowledge Graph, and Collaboration Center.

Reserved for later:

- Real database migration.
- Member invitation and role editing UI.
- Approval workflow.
- Entity update/rollback.
- Relationship graph CRUD and visualization.
- AI chatbot conversation history.
