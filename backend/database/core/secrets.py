from functools import lru_cache
import os

from cryptography.fernet import Fernet
from sqlalchemy import Text, text
from sqlalchemy.types import TypeDecorator


_PREFIX = "fernet:"
_CREDENTIAL_COLUMNS = (
    ("facebook_accounts", "access_token"),
    ("gemini_accounts", "api_key"),
    ("stripe_accounts", "api_key"),
    ("vturb_accounts", "api_key"),
)


@lru_cache
def _credential_cipher():
    return Fernet(os.environ["CREDENTIAL_ENCRYPTION_KEY"].encode("ascii"))


def _encrypt(value: str) -> str:
    return _PREFIX + _credential_cipher().encrypt(value.encode()).decode("ascii")


def _decrypt(value: str) -> str:
    if not value.startswith(_PREFIX):
        raise ValueError("Unencrypted integration credential")
    return _credential_cipher().decrypt(value[len(_PREFIX):].encode()).decode()


class EncryptedCredential(TypeDecorator):
    impl = Text
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return _encrypt(value) if value is not None else None

    def process_result_value(self, value, dialect):
        return _decrypt(value) if value is not None else None


def encrypt_existing_credentials(engine):
    _credential_cipher()
    with engine.begin() as connection:
        for table, column in _CREDENTIAL_COLUMNS:
            rows = connection.execute(text(
                f"SELECT id, {column} FROM {table} "
                f"WHERE {column} NOT LIKE :encrypted FOR UPDATE"
            ), {"encrypted": _PREFIX + "%"}).all()
            for row_id, credential in rows:
                connection.execute(text(
                    f"UPDATE {table} SET {column} = :credential WHERE id = :id"
                ), {"credential": _encrypt(credential), "id": row_id})
