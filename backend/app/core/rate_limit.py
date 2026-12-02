"""
Login throttle (brute-force protection) with Redis backend and in-memory fallback.

Counts FAILED attempts per (client ip, email) in a sliding window and locks that pair out for
LOGIN_LOCKOUT_SECONDS after LOGIN_MAX_FAILURES failures. A successful login clears the counter.
Uses Redis when available for multi-worker deployments; falls back gracefully to in-process state
when Redis is unreachable (e.g. unit tests or single-process standalone mode).
"""
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional, Tuple

from app.core.config import settings

try:
    import redis as redis_lib
except ImportError:  # pragma: no cover
    redis_lib = None


class LoginThrottle:
    def __init__(self, use_redis: bool = True) -> None:
        self._fails: Dict[Tuple[str, str], Deque[float]] = defaultdict(deque)
        self._redis_client: Optional[object] = None
        self._redis_disabled: bool = not use_redis

    def _get_redis(self):
        if self._redis_disabled or redis_lib is None:
            return None
        if self._redis_client is None:
            try:
                client = redis_lib.Redis.from_url(
                    settings.REDIS_URL,
                    decode_responses=True,
                    socket_connect_timeout=0.25,
                    socket_timeout=0.25,
                )
                client.ping()
                self._redis_client = client
            except Exception:
                # Cache the offline state briefly? Keep trying lazily or disable until reset
                self._redis_disabled = True
                return None
        return self._redis_client

    @staticmethod
    def _key(ip: str, email: str) -> Tuple[str, str]:
        return (ip or "unknown", (email or "").strip().lower())

    @staticmethod
    def _redis_key(ip: str, email: str) -> str:
        norm_ip = ip or "unknown"
        norm_email = (email or "").strip().lower()
        return f"login_throttle:{norm_ip}:{norm_email}"

    def _prune(self, q: Deque[float], now: float) -> None:
        window = settings.LOGIN_LOCKOUT_SECONDS
        while q and now - q[0] > window:
            q.popleft()

    def retry_after(self, ip: str, email: str) -> int:
        """Seconds the caller must wait (0 = allowed)."""
        r = self._get_redis()
        if r is not None:
            try:
                rkey = self._redis_key(ip, email)
                count = r.get(rkey)
                if count is not None and int(count) >= settings.LOGIN_MAX_FAILURES:
                    ttl = r.ttl(rkey)
                    return max(1, int(ttl if ttl and ttl > 0 else settings.LOGIN_LOCKOUT_SECONDS))
                return 0
            except Exception:
                pass

        now = time.monotonic()
        q = self._fails[self._key(ip, email)]
        self._prune(q, now)
        if len(q) >= settings.LOGIN_MAX_FAILURES:
            return max(1, int(settings.LOGIN_LOCKOUT_SECONDS - (now - q[0])))
        return 0

    def record_failure(self, ip: str, email: str) -> None:
        r = self._get_redis()
        if r is not None:
            try:
                rkey = self._redis_key(ip, email)
                pipe = r.pipeline()
                pipe.incr(rkey)
                pipe.expire(rkey, settings.LOGIN_LOCKOUT_SECONDS)
                pipe.execute()
                return
            except Exception:
                pass

        self._fails[self._key(ip, email)].append(time.monotonic())

    def reset(self, ip: str, email: str) -> None:
        r = self._get_redis()
        if r is not None:
            try:
                r.delete(self._redis_key(ip, email))
            except Exception:
                pass
        self._fails.pop(self._key(ip, email), None)

    def clear_all(self) -> None:
        r = self._get_redis()
        if r is not None:
            try:
                keys = list(r.scan_iter("login_throttle:*"))
                if keys:
                    r.delete(*keys)
            except Exception:
                pass
        self._fails.clear()


login_throttle = LoginThrottle()
