import { Link } from "react-router";

export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="wrap py-10">
      <h1>{title}</h1>
      <p className="mt-2 text-mut">Den här delen kommer i en senare version.</p>
      <Link to="/hem" className="btn mt-4">
        Till Hem
      </Link>
    </div>
  );
}

export function Privacy() {
  return (
    <div className="wrap max-w-2xl py-10">
      <h1>Integritet</h1>
      <p className="mt-3">
        Lugnare samlar bara in det som behövs för att appen ska fungera. Det du skriver krypteras, används inte för
        reklam och delas inte med någon. Inga spårare och ingen analys utan samtycke.
      </p>
      <h2 className="mt-6">Din data är din</h2>
      <p className="mt-2">
        Under Konto kan du när som helst ta med dig allt du har skrivit, som en fil eller för utskrift. Där kan du också
        radera kontot. Då förstörs först nyckeln som låser upp det du har skrivit, och sedan tas allt bort direkt.
        Säkerhetskopior sparas i högst 30 dagar och går inte att läsa utan nyckeln.
      </p>
      <p className="mt-3 text-mut">
        Den fullständiga integritetspolicyn är ett utkast som granskas av jurist före lansering.
      </p>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="wrap py-10">
      <h1>Sidan finns inte</h1>
      <Link to="/" className="btn mt-4">
        Till startsidan
      </Link>
    </div>
  );
}
