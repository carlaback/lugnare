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
