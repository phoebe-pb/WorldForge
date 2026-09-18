"""Bounded, read-only HTTP latency check for an explicitly chosen environment."""

import argparse
import json
import math
import os
import statistics
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path


def percentile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    return ordered[max(0, math.ceil(len(ordered) * fraction) - 1)]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--path", default="/api/health", help="Read-only endpoint to measure")
    parser.add_argument("--requests", type=int, default=50)
    parser.add_argument("--concurrency", type=int, default=5)
    parser.add_argument("--p95-ms", type=float, default=1000)
    parser.add_argument("--max-error-rate", type=float, default=0.01)
    parser.add_argument("--output", default="performance-results.json")
    parser.add_argument("--local-test-account", action="store_true", help="Create an isolated local account for /api/worlds reads")
    args = parser.parse_args()
    if args.requests < 1 or not 1 <= args.concurrency <= 20:
        parser.error("requests must be positive and concurrency must be between 1 and 20")
    if not args.path.startswith("/api/") or "?" in args.path:
        parser.error("path must be a read-only /api/ endpoint without query parameters")
    if not 0 <= args.max_error_rate <= 1 or args.p95_ms <= 0:
        parser.error("thresholds must be positive; max-error-rate must be between 0 and 1")

    url = args.base_url.rstrip("/") + args.path
    token = os.environ.get("PERF_BEARER_TOKEN")
    if args.local_test_account:
        if args.base_url.rstrip("/") not in {"http://127.0.0.1:8000", "http://localhost:8000"} or args.path != "/api/worlds":
            parser.error("--local-test-account is restricted to the local /api/worlds endpoint")
        email = f"perf-{uuid.uuid4().hex}@example.com"
        password = uuid.uuid4().hex + "Aa1!"
        payload = json.dumps({"email": email, "display_name": f"Perf {uuid.uuid4().hex[:8]}", "password": password}).encode()
        registration = urllib.request.Request(
            args.base_url.rstrip("/") + "/api/auth/register",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(registration, timeout=10):
            pass
        login = urllib.request.Request(
            args.base_url.rstrip("/") + "/api/auth/login",
            data=json.dumps({"email": email, "password": password}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(login, timeout=10) as response:
            token = json.load(response)["access_token"]

    def sample(_: int) -> dict:
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        request = urllib.request.Request(url, headers=headers, method="GET")
        started = time.perf_counter()
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                response.read()
                status = response.status
        except urllib.error.HTTPError as error:
            status = error.code
        except (urllib.error.URLError, TimeoutError):
            status = 0
        return {"status": status, "latency_ms": round((time.perf_counter() - started) * 1000, 2)}

    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        samples = list(pool.map(sample, range(args.requests)))
    latencies = [item["latency_ms"] for item in samples]
    errors = sum(not 200 <= item["status"] < 300 for item in samples)
    result = {
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
        "target": url,
        "account_mode": "isolated local test account" if args.local_test_account else ("supplied bearer token" if token else "anonymous"),
        "requests": args.requests,
        "concurrency": args.concurrency,
        "duration_seconds": round(time.perf_counter() - started, 2),
        "p50_ms": round(statistics.median(latencies), 2),
        "p95_ms": percentile(latencies, 0.95),
        "max_ms": max(latencies),
        "error_count": errors,
        "error_rate": round(errors / args.requests, 4),
        "status_counts": {str(code): sum(item["status"] == code for item in samples) for code in sorted({item["status"] for item in samples})},
        "criteria": {"p95_ms_at_most": args.p95_ms, "error_rate_at_most": args.max_error_rate},
    }
    result["passed"] = result["p95_ms"] <= args.p95_ms and result["error_rate"] <= args.max_error_rate
    Path(args.output).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
