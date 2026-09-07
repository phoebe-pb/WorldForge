import { ReactNode } from "react";
import { View } from "../types";
import { AppTopBar } from "./AppTopBar";

type ComingSoonProps = {
  icon: ReactNode;
  text: string;
  title: string;
  unreadNotificationCount: number;
  onSetActiveView: (view: View) => void;
};

export function ComingSoon({ icon, text, title, unreadNotificationCount, onSetActiveView }: ComingSoonProps) {
  return (
    <div className="coming-soon-page">
      <AppTopBar unreadNotificationCount={unreadNotificationCount} onSetActiveView={onSetActiveView} />
      <div className="coming-soon">
        {icon}
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </div>
  );
}
