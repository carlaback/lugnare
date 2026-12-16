"""Ge eller ta bort adminrollen. Körs av den som driftar appen, aldrig via API:t.

    python -m lugnare_api.admin promote namn@example.se
    python -m lugnare_api.admin demote namn@example.se

Personen måste ha loggat in en gång och lagt till en passkey för att kunna använda admin.
"""

import asyncio
import sys

from sqlalchemy import update

from ..audit import audit
from ..db import auth_tx, dispose_engines
from ..models import User


async def set_role(email: str, role: str) -> bool:
    async with auth_tx() as db:
        result = await db.execute(
            update(User).where(User.email == email.strip().lower()).values(role=role).returning(User.id)
        )
        user_id = result.scalar_one_or_none()
        if user_id is None:
            return False
        await audit(db, "admin.promoted", user_id, {"role": role})
    await dispose_engines()
    return True


def main(argv: list[str]) -> int:
    if len(argv) != 2 or argv[0] not in ("promote", "demote"):
        print(__doc__)
        return 2
    role = "admin" if argv[0] == "promote" else "user"
    if not asyncio.run(set_role(argv[1], role)):
        print("Hittade inget konto med den adressen.")
        return 1
    print(f"Klart: rollen är nu {role}.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
