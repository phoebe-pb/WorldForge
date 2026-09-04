import {
  Bell,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  Search,
  UserRoundPlus,
  Users,
  WandSparkles,
} from "lucide-react";

import { View, World } from "../types";

type DashboardProps = {
  editableWorldCount: number;
  ownedWorldCount: number;
  collaboratorCount: number;
  totalWorldCount: number;
  unreadNotificationCount: number;
  viewOnlyWorldCount: number;
  isWorldLoading: boolean;
  worlds: World[];
  onSelectWorld: (world: World) => void;
  onSetActiveView: (view: View) => void;
};

const coverClasses = [
  "world-cover-one",
  "world-cover-two",
  "world-cover-three",
];

export function Dashboard({
  editableWorldCount,
  ownedWorldCount,
  collaboratorCount,
  totalWorldCount,
  unreadNotificationCount,
  viewOnlyWorldCount,
  isWorldLoading,
  worlds,
  onSelectWorld,
  onSetActiveView,
}: DashboardProps) {
  const cards = worlds.slice(0, 3);

  return (
    <div className="dashboard-page">
      {/* Top bar */}
      <header className="dashboard-topbar">
        <div className="dashboard-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search worlds, users..."
            aria-label="Search worlds and users"
          />
        </div>

        <div className="dashboard-user">
          <button
            className="dashboard-bell"
            type="button"
            aria-label={
              unreadNotificationCount
                ? `Notifications, ${unreadNotificationCount} unread`
                : "Notifications"
            }
            onClick={() => onSetActiveView("notifications")}
          >
            <Bell size={19} />
            {unreadNotificationCount > 0 && <span />}
          </button>

          <div className="dashboard-account">
            <button
              className="dashboard-avatar"
              type="button"
              aria-label="Open user profile"
              onClick={() => onSetActiveView("profile")}
            >
              C
            </button>

            <strong>Creator</strong>

            <ChevronRight
              size={15}
              className="dashboard-user-arrow"
              aria-hidden="true"
            />

          </div>
        </div>
      </header>

      <div className="dashboard-body">
        {/* Main dashboard content */}
        <main className="dashboard-main">
          <h1>
            Welcome back, Creator
          </h1>

          {/* My Worlds */}
          <section className="dashboard-section">
            <div className="dashboard-section-header">
              <h2>My Worlds</h2>

              <button
                type="button"
                onClick={() => onSetActiveView("worlds")}
              >
                View all worlds
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="dashboard-worlds">
              {isWorldLoading && !cards.length ? (
                <div className="dashboard-worlds-status" role="status">
                  <div className="dashboard-worlds-loading-copy">
                    <div className="dashboard-loading-mark" aria-hidden="true" />

                    <h3>Loading My Worlds...</h3>
                  </div>

                  <div className="dashboard-world-skeletons" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              ) : cards.length ? cards.map((world, index) => (
                <button
                  key={world.id}
                  type="button"
                  className="dashboard-world-card"
                  onClick={() => onSelectWorld(world)}
                >
                  <div
                    className={`dashboard-world-image ${
                      coverClasses[
                        index % coverClasses.length
                      ]
                    }`}
                  />

                  <div className="dashboard-world-copy">
                    <h3>{world.name}</h3>

                    <p>
                      {world.description}
                    </p>

                    <div className="dashboard-world-footer">
                      <span
                        className={`visibility ${world.visibility}`}
                      >
                        {world.visibility}
                      </span>
                    </div>
                  </div>
                </button>
              )) : (
                <div className="dashboard-worlds-status dashboard-worlds-status-empty">
                  <h3>No worlds yet</h3>

                  <p>
                    Create a world to start adding entities,
                    relationships and collaborators.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Get Started */}
          <section className="dashboard-section get-started-section">
            <h2>Get Started</h2>

            <div className="dashboard-actions">
              {/* AI Assistant */}
              <button
                type="button"
                className="dashboard-action"
                onClick={() =>
                  onSetActiveView("agent")
                }
              >
                <span className="dashboard-action-icon">
                  <WandSparkles size={29} />
                </span>

                <h3>Try AI Assistant</h3>

                <p>
                  Generate lore, images
                  <br />
                  and more
                </p>

                <span className="dashboard-action-cta">
                  Open AI Assistant
                </span>
              </button>

              {/* Collaborators */}
              <button
                type="button"
                className="dashboard-action"
                onClick={() =>
                  onSetActiveView("collaboration")
                }
              >
                <span className="dashboard-action-icon">
                  <UserRoundPlus size={29} />
                </span>

                <h3>
                  Invite Collaborators
                </h3>

                <p>
                  Bring your friends and
                  <br />
                  build together
                </p>

                <span className="dashboard-action-cta">
                  Invite People
                </span>
              </button>

              {/* Help */}
              <button
                type="button"
                className="dashboard-action"
                onClick={() =>
                  onSetActiveView("worlds")
                }
              >
                <span className="dashboard-action-icon">
                  <BookOpen size={29} />
                </span>

                <h3>View Help Center</h3>

                <p>
                  Learn how to build
                  <br />
                  amazing worlds
                </p>

                <span className="dashboard-action-cta">
                  Go to Help Center
                </span>
              </button>
            </div>
          </section>
        </main>

        {/* Right sidebar */}
        <aside className="dashboard-right">
          {/* Statistics */}
          <section className="dashboard-panel">
            <h2>
              Statistics Overview
            </h2>

            <div className="dashboard-stat">
              <BookOpen size={18} />

              <span>Worlds</span>

              <strong>
                {worlds.length}
              </strong>
            </div>

            <div className="dashboard-stat">
              <Users size={18} />

              <span>Collaborators</span>

              <strong>
                {collaboratorCount}
              </strong>
            </div>

            <div className="dashboard-stat">
              <Bot size={18} />

              <span>Owned Worlds</span>

              <strong>
                {ownedWorldCount}
              </strong>
            </div>
          </section>

          {/* Notifications */}
          <section className="dashboard-panel notifications-panel">
            <div className="dashboard-panel-heading">
              <h2>Notifications</h2>

              <button
                type="button"
                onClick={() =>
                  onSetActiveView("notifications")
                }
              >
                View all
                <ChevronRight size={13} />
              </button>
            </div>

            <div className="dashboard-empty-notification">
              <Bell size={20} />

              <p>
                {unreadNotificationCount
                  ? `${unreadNotificationCount} unread ${unreadNotificationCount === 1 ? "notification" : "notifications"}.`
                  : "No unread notifications."}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
