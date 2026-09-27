import { diffText } from "../utils/textDiff";

type Props = { before: unknown; after: unknown; side: "before" | "after" };

export function InlineTextDiff({ before, after, side }: Props) {
  const visibleKinds = side === "before" ? new Set(["equal", "removed"]) : new Set(["equal", "added"]);
  return <p className="inline-text-diff">{diffText(before, after).filter(segment => visibleKinds.has(segment.kind)).map((segment, index) => (
    <span key={`${segment.kind}-${index}`} className={segment.kind === "equal" ? undefined : `diff-${segment.kind}`}>{segment.value}</span>
  ))}</p>;
}
