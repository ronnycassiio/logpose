import re
import unicodedata


def normalize_payment_method(value: str | None) -> str | None:
    if not isinstance(value, str) or not value.strip():
        return None
    text = unicodedata.normalize("NFKD", value.casefold()).encode("ascii", "ignore").decode()
    key = re.sub(r"[^a-z0-9]+", "_", text).strip("_")
    if key in {"pix", "instant_payment"}:
        return "pix"
    if key in {"card", "cartao", "credit_card", "creditcard", "debit_card", "debitcard",
               "cartao_de_credito", "cartao_credito", "cartao_de_debito", "cartao_debito"}:
        return "card"
    if key in {"boleto", "boleto_bancario", "bank_slip", "billet", "bankslip"}:
        return "boleto"
    return "other"
