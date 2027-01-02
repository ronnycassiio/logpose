"""Confere se a entrega saiu mesmo do checkout, com a chave que ele gera para cada webhook.

Yampi: HMAC-SHA256 do corpo original, em base64, no cabeçalho X-Yampi-Hmac-SHA256.
Zedy: o token do webhook em Authorization: Bearer <token>.
"""
from base64 import b64encode
from hashlib import sha256
import hmac
from typing import Mapping

from database.models.webhook_endpoint import WebhookPlatform

SIGNED_PLATFORMS = {WebhookPlatform.YAMPI, WebhookPlatform.ZEDY}


def signature_matches(platform: WebhookPlatform, secret: str, headers: Mapping[str, str], body: bytes) -> bool:
    if platform == WebhookPlatform.YAMPI:
        expected = b64encode(hmac.new(secret.encode(), body, sha256).digest())
        received = headers.get("x-yampi-hmac-sha256", "").strip()
    elif platform == WebhookPlatform.ZEDY:
        scheme, _, received = headers.get("authorization", "").strip().partition(" ")
        if scheme.lower() != "bearer":
            return False
        expected, received = secret.encode(), received.strip()
    else:
        return True
    return hmac.compare_digest(expected, received.encode())
