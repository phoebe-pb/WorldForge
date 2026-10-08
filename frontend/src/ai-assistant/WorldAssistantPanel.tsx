import { ComponentProps, useState } from "react";
import { AssistantPanel } from "./AssistantPanel";
import { ImageAssistantPanel } from "./ImageAssistantPanel";
import type { World } from "../types";
import "./imageAssistant.css";

type Props = ComponentProps<typeof AssistantPanel> & { onWorldUpdated?: (world: World) => void; onImageSaved?: () => void };

export function WorldAssistantPanel({ onWorldUpdated, onImageSaved, ...textProps }: Props) {
  const [mode, setMode] = useState<"text" | "image">("text");
  const [imageOpened, setImageOpened] = useState(false);
  if (textProps.readOnly || !["owner", "co_owner", "editor"].includes(textProps.world.role ?? "viewer")) {
    return <AssistantPanel {...textProps} />;
  }
  return <div className="world-assistant">
    <div className="ai-mode-switch" role="group" aria-label="Assistant generation mode">
      <button type="button" aria-pressed={mode === "text"} onClick={() => setMode("text")}>Entity Summary</button>
      <button type="button" aria-pressed={mode === "image"} onClick={() => { setImageOpened(true); setMode("image"); }}>Image Illustration</button>
    </div>
    <div hidden={mode !== "text"}><AssistantPanel {...textProps} /></div>
    {imageOpened && <div hidden={mode !== "image"}><ImageAssistantPanel
      token={textProps.token} world={textProps.world} active={mode === "image"}
      onSaved={onImageSaved ?? textProps.onSaved} onWorldUpdated={onWorldUpdated}
      onOpenRequests={textProps.onOpenRequests}
    /></div>}
  </div>;
}
