import { Bell, BookOpen, LayoutDashboard, Settings } from "lucide-react";

import { NavItem } from "./types";

export const navItems: NavItem[] = [
  { id: "home", label: "Dashboard", icon: LayoutDashboard },
  { id: "worlds", label: "World Management", icon: BookOpen },
  { id: "notifications", label: "Notification", icon: Bell },
  { id: "settings", label: "Setting", icon: Settings },
];
