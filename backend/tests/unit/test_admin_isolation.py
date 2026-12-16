"""Admin får inte kunna dekryptera något (D-040). Testet laddar adminpaketet i en ny
process och kontrollerar att krypteringsmodulen aldrig blev importerad, inte heller
indirekt via något annat paket."""

import ast
import subprocess
import sys
from pathlib import Path

ADMIN = Path(__file__).parents[2] / "src" / "lugnare_api" / "admin"

CHECK = """
import sys
import lugnare_api.admin.router, lugnare_api.admin.stats, lugnare_api.admin.__main__
loaded = sorted(m for m in sys.modules if m.startswith("lugnare_api.crypto") or m == "cryptography")
print(",".join(loaded))
"""


def test_admin_does_not_load_crypto_even_indirectly() -> None:
    env = {
        "APP_ENV": "test",
        "SECRET_KEY": "x" * 40,
        "PSEUDONYM_KEY": "y" * 40,
        "DATABASE_URL_APP": "postgresql://a@localhost/x",
        "DATABASE_URL_AUTH": "postgresql://a@localhost/x",
        "DATABASE_URL_READONLY": "postgresql://a@localhost/x",
        "PATH": "",
    }
    result = subprocess.run(  # noqa: S603
        [sys.executable, "-c", CHECK], capture_output=True, text=True, env=env, check=True
    )
    assert result.stdout.strip() == ""


def test_admin_source_never_mentions_crypto() -> None:
    for path in ADMIN.glob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom):
                assert "crypto" not in (node.module or ""), path.name
                assert all("crypto" not in a.name for a in node.names), path.name
                assert all(a.name not in ("account", "api", "base", "state") for a in node.names), path.name
            if isinstance(node, ast.Import):
                assert all("crypto" not in a.name for a in node.names), path.name
