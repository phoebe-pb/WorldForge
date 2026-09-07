import { useId } from "react";

type RelationshipThumbnailProps = {
  isReciprocal?: boolean;
  label: string;
  sourceColor: string;
  sourceName: string;
  targetColor: string;
  targetName: string;
};

function shortened(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

export function RelationshipThumbnail({
  isReciprocal = false,
  label,
  sourceColor,
  sourceName,
  targetColor,
  targetName,
}: RelationshipThumbnailProps) {
  const markerId = `relationship-arrow-${useId().replace(/:/g, "")}`;
  const accessibleLabel = `${sourceName} ${label} ${targetName}${isReciprocal ? ", reciprocal relationship detected" : ""}`;

  return (
    <div className="relationship-thumbnail" role="img" aria-label={accessibleLabel}>
      <svg viewBox="0 0 360 150" aria-hidden="true">
        <defs>
          <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth">
            <path d="M 0 0 L 8 4 L 0 8 z" />
          </marker>
        </defs>
        <path className="relationship-thumbnail-edge" d="M 82 66 C 142 20, 218 20, 278 66" markerEnd={`url(#${markerId})`} />
        {isReciprocal && (
          <path className="relationship-thumbnail-edge reciprocal" d="M 278 79 C 218 125, 142 125, 82 79" markerEnd={`url(#${markerId})`} />
        )}
        <circle className="relationship-thumbnail-node-ring" cx="58" cy="73" r="28" />
        <circle cx="58" cy="73" r="23" fill={sourceColor} />
        <circle className="relationship-thumbnail-node-ring" cx="302" cy="73" r="28" />
        <circle cx="302" cy="73" r="23" fill={targetColor} />
        <text className="relationship-thumbnail-label" x="180" y="20" textAnchor="middle">{shortened(label, 24)}</text>
        {isReciprocal && <text className="relationship-thumbnail-label reciprocal" x="180" y="139" textAnchor="middle">{shortened(label, 24)}</text>}
        <text className="relationship-thumbnail-name" x="58" y="112" textAnchor="middle">{shortened(sourceName, 17)}</text>
        <text className="relationship-thumbnail-name" x="302" y="112" textAnchor="middle">{shortened(targetName, 17)}</text>
      </svg>
      {isReciprocal && <span className="relationship-thumbnail-badge">Reciprocal</span>}
    </div>
  );
}
