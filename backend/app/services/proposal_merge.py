MISSING = object()


def flatten_snapshot(snapshot: dict, prefix: str = "") -> dict[str, object]:
    flattened: dict[str, object] = {}
    for key, value in (snapshot or {}).items():
        path = f"{prefix}.{key}" if prefix else key
        if isinstance(value, dict):
            flattened.update(flatten_snapshot(value, path))
        else:
            flattened[path] = value
    return flattened


def changed_field_paths(base_snapshot: dict, next_snapshot: dict) -> list[str]:
    base_flat = flatten_snapshot(base_snapshot)
    next_flat = flatten_snapshot(next_snapshot)
    paths = sorted(set(base_flat) | set(next_flat))
    return [
        path
        for path in paths
        if base_flat.get(path, MISSING) != next_flat.get(path, MISSING)
    ]


def delete_path(snapshot: dict, path: str) -> None:
    keys = path.split(".")
    current = snapshot
    for key in keys[:-1]:
        next_value = current.get(key)
        if not isinstance(next_value, dict):
            return
        current = next_value
    current.pop(keys[-1], None)


def set_path(snapshot: dict, path: str, value: object) -> None:
    keys = path.split(".")
    current = snapshot
    for key in keys[:-1]:
        next_value = current.get(key)
        if not isinstance(next_value, dict):
            next_value = {}
            current[key] = next_value
        current = next_value
    current[keys[-1]] = value


def merge_changed_fields(current_snapshot: dict, proposed_snapshot: dict, changed_paths: list[str]) -> dict:
    merged = dict(current_snapshot or {})
    proposed_flat = flatten_snapshot(proposed_snapshot)
    for path in changed_paths:
        value = proposed_flat.get(path, MISSING)
        if value is MISSING:
            delete_path(merged, path)
        else:
            set_path(merged, path, value)
    return merged


def conflicting_field_paths(base_snapshot: dict, current_snapshot: dict, proposed_snapshot: dict) -> list[str]:
    proposal_changes = set(changed_field_paths(base_snapshot, proposed_snapshot))
    current_changes = set(changed_field_paths(base_snapshot, current_snapshot))
    current_flat = flatten_snapshot(current_snapshot)
    proposed_flat = flatten_snapshot(proposed_snapshot)
    return sorted(
        path
        for path in proposal_changes & current_changes
        if current_flat.get(path, MISSING) != proposed_flat.get(path, MISSING)
    )
