import "./styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { CrisisProvider } from "./components/Crisis";
import { RequireAuth } from "./components/Guard";
import { Layout } from "./components/Layout";
import { setUnauthorizedHandler } from "./lib/api";
import { sessionKey } from "./lib/session";
import { Account } from "./routes/Account";
import { Admin } from "./routes/Admin";
import { Consent } from "./routes/Consent";
import { Login } from "./routes/Login";
import { applyStoredReadability } from "./lib/readability";
import { ExercisePage, Exercises } from "./routes/Exercises";
import { ExportPrint } from "./routes/ExportPrint";
import { Home } from "./routes/Home";
import { Journal } from "./routes/Journal";
import { Lesson } from "./routes/Lesson";
import { Measurements } from "./routes/Measurements";
import { Onboarding } from "./routes/Onboarding";
import { ComingSoon, NotFound, Privacy } from "./routes/Placeholders";
import { Profile } from "./routes/Profile";
import { Program, RelapsePlan } from "./routes/Program";
import { Start } from "./routes/Start";
import { Verify } from "./routes/Verify";

applyStoredReadability();

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Start /> },
      { path: "/logga-in", element: <Login /> },
      { path: "/logga-in/verifiera", element: <Verify /> },
      { path: "/integritet", element: <Privacy /> },
      {
        element: <RequireAuth requireConsent={false} />,
        children: [
          { path: "/samtycke", element: <Consent /> },
          { path: "/konto", element: <Account /> },
          { path: "/konto/utskrift", element: <ExportPrint /> },
          { path: "/admin", element: <Admin /> },
        ],
      },
      {
        element: <RequireAuth requireOnboarding={false} />,
        children: [
          { path: "/valkommen", element: <Onboarding /> },
          { path: "/profil", element: <Profile /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "/hem", element: <Home /> },
          { path: "/lektion/:key", element: <Lesson /> },
          { path: "/ovningar", element: <Exercises /> },
          { path: "/ovningar/:key", element: <ExercisePage /> },
          { path: "/dagbok", element: <Journal /> },
          { path: "/matningar", element: <Measurements /> },
          { path: "/las-mer", element: <ComingSoon title="Läs mer" /> },
          { path: "/program", element: <Program /> },
          { path: "/program/plan", element: <RelapsePlan /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

// Sessionen tog slut på servern (inaktivitet eller utloggning i annan flik).
setUnauthorizedHandler(() => {
  const wasLoggedIn = Boolean(queryClient.getQueryData(sessionKey));
  queryClient.setQueryData(sessionKey, null);
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "session" });
  if (wasLoggedIn) void router.navigate("/logga-in?utloggad=1", { replace: true });
});

const root = document.getElementById("root");
if (!root) throw new Error("#root saknas");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <CrisisProvider>
        <RouterProvider router={router} />
      </CrisisProvider>
    </QueryClientProvider>
  </StrictMode>,
);
