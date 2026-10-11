import { PointerEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { renderRectCrop, renderSquareCrop, SquareCrop } from "../utils/imageCrop";
import "../styles/image-crop.css";

type Props = {
  source: Blob | string;
  title?: string;
  circular?: boolean;
  outputSize?: number;
  aspectRatio?: number;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (image: Blob, crop: SquareCrop) => Promise<void> | void;
};

type Frame = { x: number; y: number; side: number };
type Offset = { x: number; y: number };
type Corner = "nw" | "ne" | "sw" | "se";
const corners: { key: Corner; label: string }[] = [
  { key: "nw", label: "top left" }, { key: "ne", label: "top right" },
  { key: "sw", label: "bottom left" }, { key: "se", label: "bottom right" },
];
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function ImageCropModal({ source, title = "Crop profile photo", circular = false, outputSize = 1024, aspectRatio = 1,
  confirmLabel = "Use this crop", onCancel, onConfirm }: Props) {
  const titleId = useId();
  const [url, setUrl] = useState("");
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState<Frame | null>(null);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const image = useRef<HTMLImageElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number; scale: number;
    frame: Frame; offset: Offset; mode: "image" | "frame" | Corner } | null>(null);
  const callbacks = useRef({ onCancel, busy });
  callbacks.current = { onCancel, busy };

  useEffect(() => {
    const objectUrl = typeof source === "string" ? source : URL.createObjectURL(source);
    setUrl(objectUrl); setFrame(null); setDimensions({ width: 0, height: 0 }); setError("");
    return () => { if (typeof source !== "string") URL.revokeObjectURL(objectUrl); };
  }, [source]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault(); event.stopPropagation();
        if (!callbacks.current.busy) callbacks.current.onCancel();
      }
      if (event.key === "Tab") {
        const items = Array.from(dialog.current?.querySelectorAll<HTMLElement>("button:not(:disabled), [tabindex='0']") ?? []);
        if (!items.length) { event.preventDefault(); return; }
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) {
          event.preventDefault(); first.focus();
        }
      }
    };
    document.addEventListener("keydown", keydown, true);
    return () => { document.removeEventListener("keydown", keydown, true); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);

  const { width, height } = dimensions;
  const crop: SquareCrop | null = frame && width && height ? {
    x: (frame.x - offset.x) / width, y: (frame.y - offset.y) / height,
    size: frame.side / Math.min(width, height),
  } : null;

  function resetFrame(w = width, h = height) {
    const side = Math.min(w, h * aspectRatio) * 0.85;
    setOffset({ x: 0, y: 0 });
    setFrame({ x: (w - side) / 2, y: (h - side / aspectRatio) / 2, side });
  }

  function moveFrame(initial: Frame, position: Offset, dx: number, dy: number) {
    setFrame({ ...initial,
      x: clamp(initial.x + dx, Math.max(0, position.x), Math.min(width, position.x + width) - initial.side),
      y: clamp(initial.y + dy, Math.max(0, position.y), Math.min(height, position.y + height) - initial.side / aspectRatio),
    });
  }

  function resizeFrame(initial: Frame, position: Offset, corner: Corner, delta: number) {
    const right = corner.endsWith("e"), bottom = corner.startsWith("s");
    const anchorX = initial.x + (right ? 0 : initial.side);
    const anchorY = initial.y + (bottom ? 0 : initial.side / aspectRatio);
    const maxSide = Math.min(
      right ? Math.min(width, position.x + width) - anchorX : anchorX - Math.max(0, position.x),
      (bottom ? Math.min(height, position.y + height) - anchorY : anchorY - Math.max(0, position.y)) * aspectRatio,
    );
    const side = clamp(initial.side + delta, Math.min(maxSide, Math.max(1, Math.min(width, height * aspectRatio) / 12)), maxSide);
    setFrame({ x: right ? anchorX : anchorX - side, y: bottom ? anchorY : anchorY - side / aspectRatio, side });
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!frame || busy || (event.pointerType === "mouse" && event.button !== 0) || drag.current) return;
    const scale = event.currentTarget.getBoundingClientRect().width / width;
    if (!scale) return;
    const element = event.target as HTMLElement;
    const handle = element.closest<HTMLElement>("[data-crop-handle]");
    const mode = handle ? handle.dataset.cropHandle as Corner : element.closest(".image-crop-selection") ? "frame" : "image";
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, scale, frame, offset, mode };
    event.preventDefault();
    (handle ?? element.closest<HTMLElement>(".image-crop-selection"))?.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || busy || event.pointerId !== start.pointerId) return;
    const dx = (event.clientX - start.x) / start.scale, dy = (event.clientY - start.y) / start.scale;
    if (start.mode === "image") {
      setOffset({ x: clamp(start.offset.x + dx, start.frame.x + start.frame.side - width, start.frame.x),
        y: clamp(start.offset.y + dy, start.frame.y + start.frame.side / aspectRatio - height, start.frame.y) });
    } else if (start.mode === "frame") moveFrame(start.frame, start.offset, dx, dy);
    else resizeFrame(start.frame, start.offset, start.mode, Math.abs(dx) > Math.abs(dy)
      ? (start.mode.endsWith("e") ? dx : -dx) : (start.mode.startsWith("s") ? dy : -dy) * aspectRatio);
  }

  async function confirm() {
    if (busy || !crop || !image.current) return;
    setBusy(true); setError("");
    try {
      const output = aspectRatio === 1
        ? await renderSquareCrop(image.current, crop, outputSize)
        : await renderRectCrop(image.current, { x: crop.x, y: crop.y,
          width: frame!.side / width, height: frame!.side / aspectRatio / height }, outputSize);
      await onConfirm(output, crop);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save this crop. Try again."); }
    finally { setBusy(false); }
  }

  return createPortal(<div className="image-crop-backdrop" onMouseDown={event => {
    if (event.target === event.currentTarget && !busy) onCancel();
  }}>
    <section ref={dialog} className="image-crop-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} aria-busy={busy}>
      <h2 id={titleId}>{title}</h2>
      <p>Drag the image or crop frame. Drag a corner to resize the {aspectRatio === 1 ? "square" : "frame"}.</p>
      <div className="image-crop-stage" style={width && height ? {
        aspectRatio: `${width} / ${height}`, width: `min(100%, ${52 * width / height}dvh)`,
      } : undefined} onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
        onLostPointerCapture={() => { drag.current = null; }}>
        {url && <img ref={image} src={url} alt={aspectRatio === 1 ? "Profile crop preview" : "Cover crop preview"} draggable={false} onLoad={event => {
          const loaded = event.currentTarget;
          setDimensions({ width: loaded.naturalWidth, height: loaded.naturalHeight });
          resetFrame(loaded.naturalWidth, loaded.naturalHeight);
        }} onError={() => setError("That image could not be read. Choose a PNG, JPG or WebP image.")}
          style={frame ? { left: `${offset.x / width * 100}%`, top: `${offset.y / height * 100}%` } : { visibility: "hidden" }} />}
        {frame && <div className="image-crop-selection" role="group" aria-label="Crop frame" tabIndex={busy ? -1 : 0}
          style={{ left: `${frame.x / width * 100}%`, top: `${frame.y / height * 100}%`, width: `${frame.side / width * 100}%`, height: `${frame.side / aspectRatio / height * 100}%` }}
          onKeyDown={event => {
            if (busy || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
            if (event.target !== event.currentTarget) return;
            event.preventDefault(); event.stopPropagation();
            const step = Math.min(width, height) / 100 * (event.shiftKey ? 5 : 1);
            moveFrame(frame, offset, event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0,
              event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0);
          }}>
          <span className="image-crop-grid" aria-hidden="true" />
          {circular && <span className="image-crop-circle-guide" aria-hidden="true" />}
          {corners.map(corner => <button type="button" key={corner.key} disabled={busy}
            className={`image-crop-handle image-crop-handle-${corner.key}`} data-crop-handle={corner.key}
            aria-label={`Resize ${corner.label} crop corner`} onKeyDown={event => {
              if (busy || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
              event.preventDefault(); event.stopPropagation();
              const step = Math.min(width, height) / 100 * (event.shiftKey ? 5 : 1);
              const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
              const edge = event.key === "ArrowLeft" || event.key === "ArrowRight" ? corner.key.endsWith("e") : corner.key.startsWith("s");
              const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
              resizeFrame(frame, offset, corner.key, step * direction * (edge ? 1 : -1) * (vertical ? aspectRatio : 1));
            }} />)}
        </div>}
      </div>
      {!crop && !error && <p role="status">Loading photo...</p>}
      {crop && <p className="image-crop-hint">The highlighted area will be saved. Arrow keys move the frame or resize a focused corner.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="image-crop-actions">
        <button type="button" disabled={busy || !frame} onClick={() => resetFrame()}>Reset</button>
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" disabled={busy || !crop || !!error && !dimensions.width} onClick={() => void confirm()}>{busy ? "Saving..." : confirmLabel}</button>
      </div>
    </section>
  </div>, document.body);
}
