import { BookOpen, ChevronRight, FileText, Link2, LockKeyhole, MessageCircle, Pencil, Users } from "lucide-react";

import { AppTopBar } from "../components/AppTopBar";
import { View, World } from "../types";

const profileCoverClasses = ["world-cover-one", "world-cover-two", "world-cover-three"];

type Props = {
  collaboratorCount: number;
  ownedWorldCount: number;
  unreadNotificationCount: number;
  worlds: World[];
  onCreateWorld: () => void;
  onOpenWorld: (world: World) => void;
  onSetActiveView: (view: View) => void;
};

const activity = [
  { icon: BookOpen, text: "You created a new entity in your world", time: "2 hours ago" },
  { icon: Link2, text: "You added a new relationship between entities", time: "3 hours ago" },
  { icon: MessageCircle, text: "You commented on a forum discussion", time: "1 day ago" },
  { icon: Pencil, text: "You updated an entity", time: "2 days ago" },
];

export function UserProfile({ collaboratorCount, ownedWorldCount, unreadNotificationCount, worlds, onCreateWorld, onOpenWorld, onSetActiveView }: Props) {
  const contributions = Math.max(worlds.length * 8, worlds.length);
  const initial = "C";

  return (
    <div className="profile-page-shell">
      <AppTopBar unreadNotificationCount={unreadNotificationCount} onSetActiveView={onSetActiveView} />
      <div className="profile-page">
      <aside className="profile-card">
        <div className="profile-cover" />
        <div className="profile-avatar">{initial}</div>
        <div className="profile-identity"><h1>Creator</h1><p>creator@example.com</p><small>Worldbuilder since 2026</small></div>
        <div className="profile-counts"><div><strong>{ownedWorldCount}</strong><span>Worlds</span></div><div><strong>{contributions}</strong><span>Contributions</span></div></div>
        <section className="profile-bio"><h2>Bio</h2><p>Worldbuilder at heart. Creating stories, worlds, and adventures.</p></section>
        <div className="profile-card-actions">
          <button type="button"><Pencil size={16}/>Edit Profile</button>
          <button type="button" className="secondary"><LockKeyhole size={16}/>Change Password</button>
          <button type="button" className="back" onClick={() => onSetActiveView("home")}>← Back to Dashboard</button>
        </div>
      </aside>

      <main className="profile-main">
        <section className="profile-stats">
          <article><Pencil size={23}/><div><strong>{contributions}</strong><h2>Contributions</h2><p>Entities, relationships, and content</p></div></article>
          <article><Users size={23}/><div><strong>{collaboratorCount}</strong><h2>Collaborations</h2><p>Worlds you collaborate on</p></div></article>
          <article><MessageCircle size={23}/><div><strong>0</strong><h2>Forum Posts</h2><p>Discussions and comments</p></div></article>
          <article><FileText size={23}/><div><strong>0</strong><h2>Pull Requests</h2><p>Submitted and reviewed</p></div></article>
        </section>

        <section className="profile-section profile-activity">
          <header><h2>Recent Activity</h2><button type="button">View all <ChevronRight size={14}/></button></header>
          <div>{activity.map(({ icon: Icon, text, time }) => <article key={text}><Icon size={18}/><p>{text}</p><time>{time}</time></article>)}</div>
        </section>

        <section className="profile-section profile-worlds-section">
          <header><h2>My Worlds</h2><button type="button" onClick={() => onSetActiveView("worlds")}>View all <ChevronRight size={14}/></button></header>
          <div className="profile-world-grid">
            {worlds.slice(0, 3).map((world, index) => <button type="button" className="profile-world-card" key={world.id} onClick={() => onOpenWorld(world)}><div className={`profile-world-image ${profileCoverClasses[index % profileCoverClasses.length]}`} /><div><h3>{world.name}</h3><span>{world.role === "owner" || world.role === "co_owner" ? "Owner" : "Collaborator"}</span><small>Open world</small></div></button>)}
            <button type="button" className="profile-create-world" onClick={onCreateWorld}><strong>+</strong><span>Create New World</span></button>
          </div>
        </section>
      </main>
      </div>
    </div>
  );
}
