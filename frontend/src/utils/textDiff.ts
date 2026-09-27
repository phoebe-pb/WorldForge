export type TextDiffSegment = { value: string; kind: "equal" | "removed" | "added" };

function tokenize(value: unknown) {
  return String(value ?? "").match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];
}

export function diffText(before: unknown, after: unknown): TextDiffSegment[] {
  const left = tokenize(before);
  const right = tokenize(after);
  if (left.length * right.length > 40_000) {
    return [
      ...(left.length ? [{ value: left.join(""), kind: "removed" as const }] : []),
      ...(right.length ? [{ value: right.join(""), kind: "added" as const }] : []),
    ];
  }
  const matrix = Array.from({ length: left.length + 1 }, () => Array<number>(right.length + 1).fill(0));
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      matrix[i][j] = left[i] === right[j] ? matrix[i + 1][j + 1] + 1 : Math.max(matrix[i + 1][j], matrix[i][j + 1]);
    }
  }
  const segments: TextDiffSegment[] = [];
  const push = (value: string, kind: TextDiffSegment["kind"]) => {
    const previous = segments[segments.length - 1];
    if (previous?.kind === kind) previous.value += value;
    else segments.push({ value, kind });
  };
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      push(left[i], "equal"); i += 1; j += 1;
    } else if (j < right.length && (i === left.length || matrix[i][j + 1] >= matrix[i + 1][j])) {
      push(right[j], "added"); j += 1;
    } else {
      push(left[i], "removed"); i += 1;
    }
  }
  return segments;
}
