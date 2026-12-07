import { NavLink, Outlet, Link, useLocation } from "react-router";
import { CrisisButton } from "./Crisis";
import { Logo } from "./Brand";
import { useSession } from "@/lib/session";

const NAV = [
  { to: "/hem", label: "Hem", icon: "M4 11 12 4l8 7v9h-5v-6H9v6H4z" },
  { to: "/ovningar", label: "Övningar", icon: "M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19 13 11" },
  { to: "/dagbok", label: "Dagbok", icon: "M5 4h11l3 3v13H5zM8 10h8M8 14h8M8 18h5" },
  { to: "/matningar", label: "Mätningar", icon: "M4 19V5M4 19h16m-13-5 4-4 3 3 5-6" },
  { to: "/las-mer", label: "Läs mer", icon: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14" },
];

function MainNav() {
  return (
    <nav
      aria-label="Huvudmeny"
      className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-bg px-1 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] md:static md:z-auto md:gap-1 md:border-0 md:p-0"
    >
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-semibold no-underline md:flex-none md:flex-row md:gap-2 md:rounded-full md:px-3.5 md:text-[15px] ${
              isActive ? "bg-sky text-deep" : "text-mut"
            }`
          }
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-[22px] w-[22px] md:h-[19px] md:w-[19px]"
          >
            <path d={item.icon} />
          </svg>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export function Layout() {
  const { data: session } = useSession();
  const { pathname } = useLocation();
  const loggedIn = Boolean(session);
  // Under välkomstflödet och samtycket visas ingen meny: en sak i taget.
  const showNav = loggedIn && !["/valkommen", "/samtycke"].includes(pathname);
  return (
    <div className={showNav ? "pb-[78px] md:pb-0" : ""}>
      <a href="#innehall" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 btn">
        Hoppa till innehållet
      </a>
      <header className="sticky top-0 z-20 border-b border-line bg-bg">
        <div className="wrap flex min-h-16 flex-wrap items-center gap-3.5 py-2">
          <Link
            to={loggedIn ? "/hem" : "/"}
            className="mr-auto flex items-center gap-2.5 text-[21px] font-extrabold text-ink no-underline"
          >
            <Logo />
            Lugnare
          </Link>
          {showNav && <MainNav />}
          {showNav && (
            <Link to="/profil" className="btn min-h-[40px] px-3.5 text-sm">
              Profil
            </Link>
          )}
          <CrisisButton />
        </div>
      </header>
      <main id="innehall" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-14 border-t border-line pt-7 pb-10 text-sm text-mut">
      {/* MDR: formuleringen håller appen som självhjälp. Se docs/legal/MDR.md. */}
      {/* språkregel-undantag:start (sidfoten ska säga vad appen inte är, D-024) */}
      <div className="wrap">
        <p className="max-w-[68ch]">
          <b>Lugnare</b> är självhjälp för lindrig till måttlig oro. Appen är inte vård, ställer ingen diagnos och
          ersätter inte bedömning eller behandling. Vid akut fara: ring 112.
        </p>
        {/* språkregel-undantag:slut */}
        <p className="mt-2">
          <Link to="/integritet">Integritet</Link>
        </p>
      </div>
    </footer>
  );
}
