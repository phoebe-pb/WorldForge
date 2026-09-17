"""Build the client acceptance register from a Google Docs plain-text export.

Run with: python e2e/build_acceptance_register.py docs/client-source-export.txt
The exported source is temporary; the reviewed CSV is the committed snapshot.
"""

import csv
import re
import sys
from pathlib import Path


SOURCE = "https://docs.google.com/document/d/15UONvqzecm5obwQStX_h_32RkHc0gOIQ/edit"
E2E = "frontend/e2e/client-milestone.spec.ts"

# Only behavior actually asserted end to end is linked here. "Partial" means
# that at least one part of a criterion (role, UI detail, or negative path) is missing.
BROWSER_EVIDENCE = {
    "AC-E1-02-01": "partial",
    "AC-E1-02-03": "partial",
    "AC-E2-01-01": "full",
    "AC-E2-01-02": "full",
    "AC-E4-01-01": "partial",
    "AC-E4-01-03": "full",
    "AC-E4-04-01": "partial",
    "AC-E6-04-01": "full",
    "AC-E6-05-01": "full",
    "AC-E6-05-02": "full",
    "AC-E6-06-02": "full",
    "AC-E6-06-03": "full",
    "AC-E6-06-04": "full",
    "AC-E6-07-01": "partial",
    "AC-E6-07-02": "full",
    "AC-E6-07-03": "full",
    "AC-E7-02-04": "partial",
    "AC-E7-03-01": "partial",
    "AC-E7-03-02": "partial",
    "AC-E9-02-01": "partial",
    "AC-E9-03-01": "full",
}


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python e2e/build_acceptance_register.py SOURCE_EXPORT.txt")
    source = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
    story_pattern = re.compile(r"(US-E\d+-\d+)\s+[—–-]\s+(.+)")
    criterion_pattern = re.compile(r"(AC-E\d+-\d+-\d+)\s+[—–-]\s+(.+)")
    statuses = {"Passed", "Met partial criteria", "Code in progress", "Not started"}
    rows = []
    story_id = story_title = ""
    pending = None
    for line in source.splitlines():
        line = line.strip()
        story = story_pattern.search(line)
        if story:
            story_id, story_title = story.groups()
        criterion = criterion_pattern.search(line)
        if criterion:
            if pending:
                raise ValueError(f"Missing status for {pending['criterion_id']}")
            criterion_id, criterion_text = criterion.groups()
            if not story_id or criterion_id.replace("AC-", "US-")[:8] != story_id[:8]:
                raise ValueError(f"Criterion/story mismatch: {criterion_id}, {story_id}")
            evidence = BROWSER_EVIDENCE.get(criterion_id)
            pending = {
                "story_id": story_id,
                "story_title": story_title,
                "criterion_id": criterion_id,
                "acceptance_criterion": criterion_text,
                "source_status_claim": "",
                "browser_evidence_level": evidence or "none mapped",
                "browser_test_file": E2E if evidence else "",
                "client_environment_result": "Not run",
                "source_url": SOURCE,
            }
        elif pending and line in statuses:
            pending["source_status_claim"] = line
            rows.append(pending)
            pending = None
    if pending or len(rows) != 226 or len({row["criterion_id"] for row in rows}) != 226:
        raise ValueError(f"Expected 226 distinct complete criteria; got {len(rows)}")
    if len({row["story_id"] for row in rows}) != 52:
        raise ValueError("Expected 52 stories")
    missing = set(BROWSER_EVIDENCE) - {row["criterion_id"] for row in rows}
    if missing:
        raise ValueError(f"Unknown mapped criterion IDs: {sorted(missing)}")
    output = Path("docs/acceptance-criteria-register.csv")
    with output.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} criteria, {len(BROWSER_EVIDENCE)} with browser evidence levels, to {output}")


if __name__ == "__main__":
    main()
