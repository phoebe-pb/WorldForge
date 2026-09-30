import { useId, useState } from "react";

export const PREDEFINED_RELATIONSHIP_LABELS = [
  "friend of", "enemy of", "ally of", "parent of", "child of",
  "member of", "leader of", "rules", "owns", "located in", "part of",
  "created by", "participates in",
];
const CUSTOM_VALUE = "__custom_relationship_label__";

type Props = {
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  existingLabels?: string[];
  disabled?: boolean;
};

/** Both modes submit the same label field, preserving existing API and proposal data. */
export function RelationshipLabelField({ defaultValue = "", value, onChange, existingLabels = [], disabled = false }: Props) {
  const id = useId();
  const [localValue, setLocalValue] = useState(defaultValue);
  const label = value ?? localValue;
  const [customMode, setCustomMode] = useState(false);
  const worldLabels = [...new Set(existingLabels.map(item => item.trim()).filter(Boolean))]
    .filter(item => !PREDEFINED_RELATIONSHIP_LABELS.includes(item))
    .sort((a, b) => a.localeCompare(b));
  const isCustom = customMode || Boolean(label && !PREDEFINED_RELATIONSHIP_LABELS.includes(label) && !worldLabels.includes(label));

  function update(next: string) {
    setLocalValue(next);
    onChange?.(next);
  }

  return (
    <div className="relationship-label-field">
      <label htmlFor={id}>Relationship label</label>
      <select
        id={id}
        name={isCustom ? undefined : "label"}
        value={isCustom ? CUSTOM_VALUE : label}
        disabled={disabled}
        required
        onChange={event => {
          const custom = event.target.value === CUSTOM_VALUE;
          setCustomMode(custom);
          update(custom ? "" : event.target.value);
        }}
      >
        <option value="">Select a relationship</option>
        <optgroup label="Predefined relationships">
          {PREDEFINED_RELATIONSHIP_LABELS.map(item => <option key={item} value={item}>{item}</option>)}
        </optgroup>
        {worldLabels.length > 0 && <optgroup label="Used in this world">
          {worldLabels.map(item => <option key={item} value={item}>{item}</option>)}
        </optgroup>}
        <option value={CUSTOM_VALUE}>Custom relationship…</option>
      </select>
      {isCustom && <label htmlFor={`${id}-custom`}>Custom relationship label
        <input
          id={`${id}-custom`}
          name="label"
          value={label}
          onChange={event => { setCustomMode(true); update(event.target.value); }}
          placeholder="e.g. protects, trades with"
          maxLength={150}
          pattern={".*\\S.*"}
          title="Enter a relationship label, not only spaces."
          disabled={disabled}
          required
        />
      </label>}
    </div>
  );
}
