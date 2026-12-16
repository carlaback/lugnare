"""Minimal admin (D-040).

Admin kan se aggregerad statistik och innehållsversioner, men aldrig läsa en användares
data. Det är tekniskt omöjligt, inte bara förbjudet:

- Paketet importerar inte krypteringsmodulen och kan alltså inte dekryptera något.
  tests/unit/test_admin_isolation.py kontrollerar det.
- Statistiken läses med databasrollen lugnare_readonly, som saknar behörighet till
  krypterade kolumner, e-postadresser och datanycklar.
- Admin kräver rollen admin och en session som loggades in med passkey.
"""
