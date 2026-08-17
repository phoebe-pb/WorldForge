import { ReactNode } from "react";

type ComingSoonProps = {
  icon: ReactNode;
  title: string;
  text: string;
};

export function ComingSoon({ icon, title, text }: ComingSoonProps) {
  return (
    <div className="coming-soon">
      {icon}
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}
