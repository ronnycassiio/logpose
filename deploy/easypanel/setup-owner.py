"""Set up the owner from inside the app container and seal the temporary password."""
import json
import os
import secrets
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF


def request(path, data=None, token=None, expected=200):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = None if data is None else json.dumps(data).encode()
    try:
        with urlopen(Request(f"http://127.0.0.1:8000/api{path}", data=body, headers=headers), timeout=12) as response:
            if response.status != expected:
                raise RuntimeError(f"{path}: HTTP {response.status}, expected {expected}")
            return json.load(response)
    except HTTPError as error:
        if error.code == expected:
            return None
        raise RuntimeError(f"{path}: HTTP {error.code}, expected {expected}") from None


recipient = X25519PublicKey.from_public_bytes(bytes.fromhex(sys.argv[1]))
email = sys.argv[2]
if request("/setup/status")["is_configured"]:
    sys.exit("A instalação já possui uma conta. O proprietário não foi alterado.")

password = secrets.token_urlsafe(24)
account = {
    "name": "Administrador GPTracking",
    "email": email,
    "password": password,
    "confirm_password": password,
}
request("/setup", {**account, "setup_token": "invalid"}, expected=403)
request("/setup", {**account, "setup_token": os.environ["LOGPOSE_SETUP_TOKEN"]})

# Report the sealed password before checking the remaining endpoints, so a
# post-setup check failure cannot lose the administrator's credentials.
sender = X25519PrivateKey.generate()
nonce = os.urandom(12)
key = HKDF(algorithm=hashes.SHA256(), length=32, salt=nonce, info=b"logpose-owner-v1").derive(sender.exchange(recipient))
ciphertext = AESGCM(key).encrypt(nonce, password.encode(), email.encode())
sealed = (sender.public_key().public_bytes_raw() + nonce + ciphertext).hex()
for start in range(0, len(sealed), 64):
    print(sealed[start:start + 64], flush=True)

assert request("/setup/status")["is_configured"]
session = request("/login", {"email": email, "password": password})
assert request("/profile", token=session["access_token"])["role"] == "owner"
request("/facebook/accounts", expected=401)
assert request("/facebook/accounts", token=session["access_token"]) == []
assert request("/sales/transactions", token=session["access_token"])["total"] == 0
print("SETUP_OK LOGIN_OK AUTH_OK EMPTY_SALES_OK")
