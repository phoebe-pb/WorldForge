WorldForge CSS split

## Structure:
src/
├── styles.css
└── styles/
    ├── base.css
    ├── sidebar.css
    ├── dashboard.css
    ├── worlds.css
    ├── modal.css
    └── responsive.css

What each file contains:
- base.css: variables, reset, app-shell, generic auth/modal/world-detail styles
- sidebar.css: sidebar, logo, nav, leaf image, create-world button
- dashboard.css: dashboard-only styles
- worlds.css: Worlds page and world detail panel styles
- modal.css: Create New World modal styles
- responsive.css: all media queries

See the [repository testing guide](../TESTING.md) for frontend test commands and the all-files TypeScript coverage scope.
