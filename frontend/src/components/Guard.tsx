import { Navigate, Outlet, useLocation } from "react-router";
import { ReadabilitySync } from "./Readability";
import { useProfile, useSettings } from "@/lib/queries";
import { useMe, useSession } from "@/lib/session";

function Loading() {
  return (
    <p className="wrap py-12 text-mut" role="status">
      Laddar …
    </p>
  );
}

/**
 * Skyddar vyer som kräver inloggning. Med requireConsent krävs dessutom åldersintyg och
 * samtycke till hälsouppgifter, och med requireOnboarding ett avslutat välkomstflöde.
 * Servern kontrollerar samtycket själv. Det här är bara för att leda användaren rätt.
 */
export function RequireAuth({
  requireConsent = true,
  requireOnboarding = true,
}: {
  requireConsent?: boolean;
  requireOnboarding?: boolean;
}) {
  const location = useLocation();
  const session = useSession();
  const me = useMe(Boolean(session.data) && requireConsent);
  const consented = Boolean(me.data && !me.data.needs_consent);
  const profile = useProfile(consented && requireOnboarding);
  const settings = useSettings(consented);

  if (session.isPending) return <Loading />;
  if (!session.data) return <Navigate to="/logga-in" replace state={{ from: location.pathname }} />;
  if (!requireConsent) return <Outlet />;
  if (me.isPending) return <Loading />;
  if (me.data?.needs_consent) return <Navigate to="/samtycke" replace />;
  if (requireOnboarding) {
    if (profile.isPending) return <Loading />;
    if (profile.data && !profile.data.onboarded) return <Navigate to="/valkommen" replace />;
  }
  return (
    <>
      <ReadabilitySync settings={settings.data} />
      <Outlet />
    </>
  );
}
