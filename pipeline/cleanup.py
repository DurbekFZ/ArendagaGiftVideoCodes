"""Delete from Instagram every post this autopilot published. Standard library only.

The owner asked for the page to be cleared (10 December 2026). Only media recorded in
state/posts.json is touched, so anything the owner posted by hand stays. Each post that
Instagram confirms as deleted (or reports as already gone) is marked "deleted" in the record.

Usage: python3 -m pipeline.cleanup
"""
import json
import time

from . import config, instagram



def run() -> int:
    posts = json.loads(config.STATE.read_text()) if config.STATE.exists() else []
    removed = already = failed = 0
    errors: dict[str, int] = {}
    for post in posts:
        if post.get("deleted") or not post.get("media_id"):
            continue
        try:
            instagram.call("DELETE", post["media_id"])
            post["deleted"] = True
            removed += 1
        except instagram.ApiError as error:
            text = str(error)
            if "does not exist" in text:  # the owner already removed it by hand
                post["deleted"] = True
                already += 1
            else:
                failed += 1
                errors[text[:200]] = errors.get(text[:200], 0) + 1
        time.sleep(1.5)  # stay well inside the API's rate limit
    config.STATE.write_text(json.dumps(posts, ensure_ascii=False, indent=1) + "\n")
    print(f"deleted {removed}, already gone {already}, failed {failed}")
    for text, count in errors.items():
        print(f"  {count} x {text}")
    try:
        print(f"media left on the account: {instagram.account().get('media_count')}")
    except instagram.ApiError as error:
        print(f"account check failed: {error}")
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
