"""API för appens hälsofunktioner: profil, skattningar, dagbok, program och Hem.

Alla anrop går genom health_tx(), som
- kräver att användaren har ett gällande samtycke till behandling av hälsouppgifter,
- öppnar en transaktion med RLS för användaren, och
- hämtar användarens nyckel för fältkryptering.
"""
