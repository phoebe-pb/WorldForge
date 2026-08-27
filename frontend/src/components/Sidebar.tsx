import { FormEvent, useState } from "react";
import {
  Box,
  ClipboardList,
  LayoutDashboard,
  Plus,
  Settings,
  X,
} from "lucide-react";

import { View } from "../types";

type SidebarProps = {
  activeView: View;
  isSubmitting: boolean;
  message: string;
  onCreateWorld: (event: FormEvent<HTMLFormElement>) => void;
  onLogout: () => void;
  onSetActiveView: (view: View) => void;
};

export function Sidebar({
  activeView,
  isSubmitting,
  message,
  onCreateWorld,
  onSetActiveView,
}: SidebarProps) {
  const [showCreateWorld, setShowCreateWorld] = useState(false);

  const items: {
    id: View;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    {
      id: "home",
      label: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      id: "worlds",
      label: "Worlds",
      icon: Box,
    },
    {
      id: "collaboration",
      label: "Request",
      icon: ClipboardList,
    },
    {
      id: "graph",
      label: "Setting",
      icon: Settings,
    },
  ];

  function handleCreateWorld(event: FormEvent<HTMLFormElement>) {
    onCreateWorld(event);

    // Close the popup after submitting
    setShowCreateWorld(false);

    // Go to Worlds page
    onSetActiveView("worlds");
  }

  return (
    <>
      <aside className="worldforge-sidebar">
        {/* Logo */}
        <button
          className="worldforge-brand"
          type="button"
          onClick={() => onSetActiveView("home")}
        >
          <img
            src="/assets/logo.png"
            alt="WorldForge"
            className="worldforge-logo"
          />
        </button>

        {/* Navigation */}
        <nav className="worldforge-nav">
          {items.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                className={activeView === item.id ? "active" : ""}
                onClick={() => onSetActiveView(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Leaves */}
        <img
          src="/assets/leave.png"
          alt=""
          className="sidebar-leaves-image"
          aria-hidden="true"
        />

        {message && (
          <p className="sidebar-message">
            {message}
          </p>
        )}

        {/* Create World button */}
        <div className="worldforge-sidebar-bottom">
          <button
            className="create-world-button"
            type="button"
            onClick={() => setShowCreateWorld(true)}
          >
            <Plus size={17} />
            Create New World
          </button>
        </div>
      </aside>

      {/* Create World Popup */}
      {showCreateWorld && (
        <div
          className="create-world-backdrop"
          onMouseDown={() => setShowCreateWorld(false)}
        >
          <div
            className="create-world-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="create-world-modal-header">
              <div>
                <h2>Create New World</h2>
                <p>
                  Enter some basic information to start building your world.
                </p>
              </div>

              <button
                type="button"
                className="create-world-close"
                onClick={() => setShowCreateWorld(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form
              className="create-world-form"
              onSubmit={handleCreateWorld}
            >
              <label>
                World Name

                <input
                  type="text"
                  name="name"
                  placeholder="Enter world name"
                  required
                />
              </label>

              <label>
                World Description

                <textarea
                  name="description"
                  placeholder="Describe your world..."
                  required
                />
              </label>

              {/* Your existing createWorld() expects these fields */}
              <input
                type="hidden"
                name="visibility"
                value="private"
              />

              <input
                type="hidden"
                name="viewer_emails"
                value=""
              />

              <input
                type="hidden"
                name="editor_emails"
                value=""
              />

              <input
                type="hidden"
                name="co_owner_emails"
                value=""
              />

              <div className="create-world-actions">
                <button
                  type="button"
                  className="create-world-cancel"
                  onClick={() => setShowCreateWorld(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="create-world-submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Creating..."
                    : "Create World"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}