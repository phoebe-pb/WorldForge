import { ReactNode } from "react";

type ComingSoonProps = {
  icon: ReactNode;
  text: string;
  title: string;
};

export function ComingSoon({ icon, text, title }: ComingSoonProps) {
  return (
    <div className="coming-soon">
      {icon}
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}
