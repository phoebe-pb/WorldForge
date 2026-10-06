import { useEffect, useRef, useState } from "react";
import { BookOpen, Bot, GitPullRequest, MessageCircle, Network, Plus, Users, X } from "lucide-react";

export type GuideTopic = "create" | "entities" | "assistant" | "collaboration" | "forum" | "proposals" | "overview";

const steps = [
  { id: "create", title: "Create Your World", icon: Plus, description: "A world is the home for your stories, entities, and collaborators.", instructions: ["Choose Create New World and enter a name and description.", "Choose who can view the world and whether collaboration is enabled.", "Create the world, then select it in World Management and choose Open World."], action: "Create New World" },
  { id: "entities", title: "Create Entities & Relationships", icon: BookOpen, description: "Entities are your world's building blocks: characters, locations, items, or custom types.", instructions: ["Open Entities, choose New Entity, and select a type.", "Enter its name, description, and any details for that type. Owners and co-owners can also create custom types.", "Open Relationships to connect two entities with a label and description. Editors submit changes for review."], action: "Explore Entities" },
  { id: "assistant", title: "Use the AI Assistant", icon: Bot, description: "Develop ideas and worldbuilding content with help from your world's AI Assistant.", instructions: ["Open a world where you have editor, co-owner, or owner access, then choose AI Assistant.", "Describe what you want to develop and provide useful context.", "Review the generated suggestions for accuracy and consistency before using them in your world."], action: "Open AI Assistant" },
  { id: "collaboration", title: "Collaborate With Others", icon: Users, description: "Build together while keeping each person's access clear.", instructions: ["As an owner or co-owner, open access settings for a world with collaboration enabled.", "Invite collaborators by email and choose the roles you are allowed to assign. They must accept the invitation.", "Owners and co-owners create directly; editors propose changes; viewers explore. Only owners can manage co-owner access."], action: "Invite People" },
  { id: "forum", title: "Forum Discussions", icon: MessageCircle, description: "Ask questions, share ideas, and keep conversations inside your world.", instructions: ["Open Forum and choose New Post. Editors and owners/co-owners can choose Public or Private; viewers can post publicly.", "Use the bottom reply box for the original question, or Reply under a response to start a threaded reply.", "Search discussions and combine it with All, Public, or Private filters. Private discussions are restricted to authorised roles."], action: "Open Forum" },
  { id: "proposals", title: "Proposals & Pull Requests", icon: GitPullRequest, description: "Proposals let editors suggest changes before they become part of the world.", instructions: ["Editors use Submit Proposal when creating or changing an entity or relationship.", "Open Pull Request to see the submitted changes and their status.", "Owners and co-owners review the changes and approve or reject them. Resolve conflicts before approval; accepted changes are merged into the world."], action: "Open Pull Requests" },
  { id: "overview", title: "Knowledge Graph / World Overview", icon: Network, description: "Explore how the people, places, and ideas in your world connect.", instructions: ["Open World Overview to see entities and relationships in the knowledge graph.", "Select an entity or connection to inspect its details.", "Use the existing graph controls to explore the world and open a larger graph view."], action: "Explore World Overview" },
] as const;

type Props = { initialStep?: number; onClose: () => void; onTry: (topic: GuideTopic) => void };

export function WorldForgeGuide({ initialStep = 0, onClose, onTry }: Props) {
  const [index, setIndex] = useState(initialStep);
  const panelRef = useRef<HTMLElement>(null);
  const step = steps[index];
  const Icon = step.icon;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus();
  }, []);

  return <div className="modal-backdrop" onMouseDown={onClose}>
    <section ref={panelRef} className="modal worldforge-guide" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="worldforge-guide-title" onMouseDown={event => event.stopPropagation()} onKeyDown={event => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const buttons = panelRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        if (!buttons?.length) return;
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panelRef.current)) { event.preventDefault(); first.focus(); }
      }
    }}>
      <div className="guide-heading"><span>Learn WorldForge</span><button type="button" className="icon-button" aria-label="Close guide" onClick={onClose}><X size={18}/></button></div>
      <div className="guide-progress" role="status">Step {index + 1} of {steps.length}</div>
      <progress value={index + 1} max={steps.length} aria-label="Guide progress"/>
      <div className="guide-step" aria-live="polite"><Icon size={25} aria-hidden="true"/><h2 id="worldforge-guide-title">{step.title}</h2><p>{step.description}</p><ol>{step.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol></div>
      <button type="button" className="guide-try" onClick={() => onTry(step.id)}>{step.action} →</button>
      <div className="modal-actions guide-actions"><button type="button" className="secondary-action" onClick={onClose}>Skip / Close</button><span/><button type="button" className="secondary-action" disabled={index === 0} onClick={() => setIndex(current => current - 1)}>Back</button>{index === steps.length - 1 ? <button type="button" onClick={onClose}>Finish</button> : <button type="button" onClick={() => setIndex(current => current + 1)}>Next</button>}</div>
    </section>
  </div>;
}
