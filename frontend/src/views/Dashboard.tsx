import { GuideTopic, WorldForgeGuide } from "../components/WorldForgeGuide";
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  UserRoundPlus,
  Users,
  WandSparkles,
} from "lucide-react";
import { useContext, useState } from "react";

import { Notification, View, World } from "../types";
import { AppTopBar, CurrentUserContext } from "../components/AppTopBar";
import { UserAvatar } from "../components/UserAvatar";
import { WorldCoverImage } from "../components/WorldCover";
import { formatVisibility } from "../utils/format";

type DashboardProps = {
  editableWorldCount: number;
  ownedWorldCount: number;
  collaboratorCount: number;
  totalWorldCount: number;
  unreadNotificationCount: number;
  viewOnlyWorldCount: number;
  isWorldLoading: boolean;
  worlds: World[];
  notifications?: Notification[];
  onTryGuide?: (topic: GuideTopic) => void;
  onOpenNotification?: (notification: Notification) => void;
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
  notifications = [],
  onOpenNotification,
  onTryGuide,
  onSelectWorld,
  onSetActiveView,
}: DashboardProps) {
  const [guideStep, setGuideStep] = useState<number | null>(null);
  const currentUser = useContext(CurrentUserContext);
  const recentNotifications = [...notifications].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 3);
  const displayName = currentUser?.display_name.trim() || "User";

  // "My Worlds" 只列自己拥有的;worlds 里还混着所有公开世界
  const cards = worlds
    .filter((world) => world.role === "owner" || world.role === "co_owner")
    .slice(0, 2);

  return (
    <div className="dashboard-page">
      {guideStep !== null && <WorldForgeGuide initialStep={guideStep} onClose={() => setGuideStep(null)} onTry={topic => { setGuideStep(null); if (onTryGuide) onTryGuide(topic); else onSetActiveView("worlds"); }}/>}
      <AppTopBar unreadNotificationCount={unreadNotificationCount} onSetActiveView={onSetActiveView} />

      <div className="dashboard-body">
        {/* Main dashboard content */}
        <main className="dashboard-main">
          <h1>
            Welcome back, {displayName}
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
                  </div>
                </div>
              ) : cards.length ? cards.map((world, index) => (
                <button
                  key={world.id}
                  type="button"
                  className="dashboard-world-card"
                  onClick={() => onSelectWorld(world)}
                >
                  <WorldCoverImage
                    world={world}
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
                        {formatVisibility(world.visibility)}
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
              <button type="button" className="dashboard-action" onClick={() => setGuideStep(0)}><span className="dashboard-action-icon"><BookOpen size={29}/></span><h3>Learn WorldForge</h3><p>Learn the basics of building and managing a world.</p><span className="dashboard-action-cta">Start Guide</span></button>
              <button type="button" className="dashboard-action" onClick={() => setGuideStep(2)}><span className="dashboard-action-icon"><WandSparkles size={29}/></span><h3>Explore AI Assistant</h3><p>Learn how AI can help develop your world.</p><span className="dashboard-action-cta">Start Guide</span></button>
              <button type="button" className="dashboard-action" onClick={() => setGuideStep(3)}><span className="dashboard-action-icon"><UserRoundPlus size={29}/></span><h3>Collaborate with Others</h3><p>Learn how to invite and work with collaborators.</p><span className="dashboard-action-cta">Start Guide</span></button>
            </div>
          </section>
        </main>

        {/* Right sidebar */}
        <aside className="dashboard-right">
          {/* Statistics */}
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <h2><BarChart3 size={18} aria-hidden="true" /><span>Statistics Overview</span></h2>
            </div>

            <div className="dashboard-stat">
              <BookOpen size={18} />

              <span>Worlds</span>

              <strong>
                {worlds.filter((world) => world.is_member !== false).length}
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
            <div className="dashboard-panel-heading"><h2><Bell size={18} aria-hidden="true"/><span>Notifications</span></h2></div>
            {recentNotifications.length ? <ul className="dashboard-notification-preview">
              {recentNotifications.map(notification => <li key={notification.id} className={notification.is_read ? "read" : "unread"}><button type="button" className="dashboard-notification-link" onClick={() => onOpenNotification ? onOpenNotification(notification) : onSetActiveView("notifications")}>
                {notification.requester_name && <UserAvatar size="small" user={{ display_name: notification.requester_name, avatar_url: notification.requester_avatar_url }}/>}
                <div><strong>{notification.title}</strong>{notification.body && <p>{notification.body}</p>}<small>{notification.type.replace(/_/g, " ")} · <time dateTime={notification.created_at}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(notification.created_at))}</time></small></div>
                <span className="dashboard-notification-state">{notification.is_read ? "Read" : "Unread"}</span>
              </button></li>)}
            </ul> : <div className="dashboard-empty-notification"><p>No notifications</p></div>}
            <button className="dashboard-view-notifications" type="button" onClick={() => onSetActiveView("notifications")}>View all notifications <ChevronRight size={13}/></button>
          </section>
        </aside>
      </div>
    </div>
  );
}
