import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useNavigate,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { SiteHeader } from "../components/msa/site-header";
import { SiteFooter } from "../components/msa/site-footer";
import { StaffShell } from "../components/msa/staff-shell";
import { Toaster } from "../components/ui/sonner";
import { useAuth } from "../lib/auth";
import { ThemeProvider } from "../lib/theme";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Mymensingh Student Association" },
      {
        name: "description",
        content:
          "Community platform connecting alumni, teachers, and students of the Mymensingh Student Association, Sylhet chapter.",
      },
      { name: "author", content: "Mymensingh Student Association" },
      { property: "og:title", content: "Mymensingh Student Association" },
      {
        property: "og:description",
        content: "Directory, events, and committee for the association community.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TemporaryPasswordRedirect />
        <Layout />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

/**
 * Moderators and admins get the management sidebar only (no public nav bar or footer);
 * members and visitors get the public site.
 */
function Layout() {
  const { user, isModerator } = useAuth();
  // Required: nested routes render in <Outlet />. Removing it breaks all child routes.
  if (user && isModerator) {
    return (
      <>
        <StaffShell user={user}>
          <Outlet />
        </StaffShell>
        <Toaster position="top-center" offset={16} mobileOffset={{ top: 64 }} />
      </>
    );
  }
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 pt-8 sm:pt-10">
        <Outlet />
      </main>
      <SiteFooter />
      <Toaster position="top-center" offset={76} mobileOffset={{ top: 72 }} />
    </div>
  );
}

/** A member with a temporary password must set a new one before using the site. */
function TemporaryPasswordRedirect() {
  const { user } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  useEffect(() => {
    if (user?.mustChangePassword && pathname !== "/change-password") {
      navigate({ to: "/change-password" });
    }
  }, [user, pathname, navigate]);
  return null;
}
