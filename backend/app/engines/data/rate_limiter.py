import time

import requests

REQUESTS_PER_MINUTE = 25
MIN_INTERVAL_SECONDS = 60.0 / REQUESTS_PER_MINUTE
BACKOFF_SECONDS = (2, 4, 8)


class RateLimiter:
    def __init__(self, min_interval: float = MIN_INTERVAL_SECONDS):
        self.min_interval = min_interval
        self._last_request_at: float | None = None

    def wait(self) -> None:
        if self._last_request_at is not None:
            elapsed = time.monotonic() - self._last_request_at
            remaining = self.min_interval - elapsed
            if remaining > 0:
                time.sleep(remaining)
        self._last_request_at = time.monotonic()


def get_with_backoff(
    limiter: RateLimiter, url: str, headers: dict, timeout: int = 30
) -> requests.Response | None:
    """GET with the shared rate limiter, retrying on HTTP 429 with the
    2s/4s/8s backoff schedule. Returns None (skip-and-log) if still
    throttled after all retries.
    """
    for attempt, delay in enumerate((0, *BACKOFF_SECONDS)):
        if delay:
            time.sleep(delay)
        limiter.wait()
        response = requests.get(url, headers=headers, timeout=timeout)
        if response.status_code != 429:
            return response

    return None
