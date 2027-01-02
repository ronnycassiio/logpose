"""Remove o que outros rastreadores acrescentam às UTMs antes de gravar."""
import re

# A UTMify põe o ID do lead na origem ("FBjLj<id>") e o ID do clique no anúncio ("nome|123::<fbclid>::").
_LEAD_SUFFIX = re.compile(r"jLj[0-9a-f]{24}$", re.IGNORECASE)
_CLICK_SUFFIX = re.compile(r"(\|\d+)::.*$", re.DOTALL)


def clean_utm(value: str | None) -> str | None:
    if not value:
        return value
    return _CLICK_SUFFIX.sub(r"\1", _LEAD_SUFFIX.sub("", value.strip()))
