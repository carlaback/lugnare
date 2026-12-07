import { Navigate, Outlet, useLocation } from "react-router";
import { useMe, useSession } from "@/lib/session";

function Loading() {
  return (
    <p className="wrap py-12 text-mut" role="status">
      Laddar …
    </p>
  );
}

/**
 * Skyddar vyer som kräver inloggning. Med requireConsent krävs dessutom
 * åldersintyg och samtycke till hälsouppgifter innan något hälsorelaterat visas.
 * Servern kontrollerar samma sak, det här är bara för att leda användaren rätt.
 */
export function RequireAuth({ requireConsent = true }: { requireConsent?: boolean }) {
  const location = useLocation();
  const session = useSession();
  const me = useMe(Boolean(session.data) && requireConsent);

  if (session.isPending) return <Loading />;
  if (!session.data) return <Navigate to="/logga-in" replace state={{ from: location.pathname }} />;
  if (!requireConsent) return <Outlet />;
  if (me.isPending) return <Loading />;
  if (me.data?.needs_consent) return <Navigate to="/samtycke" replace />;
  return <Outlet />;
}
