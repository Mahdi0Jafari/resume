import base64
import hashlib
import hmac
import secrets
import time
import unicodedata
from collections import deque

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from fastapi import HTTPException, Request

from app.core.config import settings

# Values that are public in this repository, so they protect nothing.
PLACEHOLDER_KEYS = ("", "change_me_in_production", "your_secret_admin_token_here")


def sha256(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def server_key_configured() -> bool:
    """Secrets in the database are encrypted with it."""
    return settings.ADMIN_TOKEN not in PLACEHOLDER_KEYS


def _scrypt(password: str, salt: bytes) -> bytes:
    # The same letters can be typed as different code points on different keyboards.
    data = unicodedata.normalize("NFKC", password).encode()
    return hashlib.scrypt(data, salt=salt, n=2**15, r=8, p=3, maxmem=2**26, dklen=32)


def hash_password(password: str) -> str:
    """Slow on purpose; call it in a thread."""
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${_scrypt(password, salt).hex()}"


def check_password(password: str, stored: str) -> bool:
    """Slow on purpose; call it in a thread."""
    salt, digest = (bytes.fromhex(part) for part in stored.split("$"))
    return hmac.compare_digest(_scrypt(password, salt), digest)


def _fernet() -> Fernet:
    key = HKDF(SHA256(), 32, salt=None, info=b"telegram-token-v1").derive(
        settings.ADMIN_TOKEN.encode()
    )
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt(value: str) -> str:
    return _fernet().encrypt(value.encode()).decode()


def decrypt(value: str) -> str | None:
    """None when ADMIN_TOKEN changed since the value was stored."""
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:
        return None


def client_ip(request: Request) -> str:
    """Used in memory for rate limiting only; never stored or logged."""
    cloudflare = request.headers.get("CF-Connecting-IP")
    if cloudflare:
        return cloudflare
    # The last hop is the one our own proxy added; earlier ones can be forged.
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return request.client.host if request.client else "unknown"


class RateLimit:
    """Sliding window, per client and overall. One API process, so memory is enough."""

    def __init__(self, per_client: int, overall: int, seconds: int):
        self.per_client, self.overall, self.seconds = per_client, overall, seconds
        self.clients: dict[str, deque[float]] = {}
        self.all: deque[float] = deque()

    def _trim(self, hits: deque[float], now: float) -> None:
        while hits and now - hits[0] >= self.seconds:
            hits.popleft()

    async def __call__(self, request: Request) -> None:
        now = time.monotonic()
        for ip in [ip for ip, hits in self.clients.items() if now - hits[-1] >= self.seconds]:
            del self.clients[ip]
        hits = self.clients.get(ip := client_ip(request), deque())
        self._trim(hits, now)
        self._trim(self.all, now)
        if len(hits) >= self.per_client or len(self.all) >= self.overall:
            raise HTTPException(429, "too_many", headers={"Retry-After": str(self.seconds)})
        hits.append(now)
        self.all.append(now)
        self.clients[ip] = hits

    def reset(self) -> None:
        self.clients.clear()
        self.all.clear()
