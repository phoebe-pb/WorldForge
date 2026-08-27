import { Bell, Bot, BookOpen, GitBranch, LayoutDashboard, Network, Users } from "lucide-react";

import { NavItem } from "./types";

export const navItems: NavItem[] = [
  { id: "home", label: "Dashboard", icon: LayoutDashboard },
  { id: "worlds", label: "World Management", icon: BookOpen },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "agent", label: "AI Agent", icon: Bot },
  { id: "graph", label: "Knowledge Graph", icon: Network },
  { id: "collaboration", label: "Collaboration", icon: Users },
];
