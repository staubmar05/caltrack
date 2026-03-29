import { Switch, Route, Router, Link, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import MealLog from "@/pages/meal-log";
import ExercisePage from "@/pages/exercise";
import ProfilePage from "@/pages/profile";
import { LayoutDashboard, UtensilsCrossed, Dumbbell, User, Languages } from "lucide-react";
import { ThemeProvider } from "@/components/theme-provider";
import { I18nProvider, useI18n } from "@/lib/i18n";

function Sidebar() {
  const [location] = useLocation();
  const { t, lang, setLang } = useI18n();

  const links = [
    { href: "/", label: t.nav_dashboard, icon: LayoutDashboard, testId: "dashboard" },
    { href: "/meals", label: t.nav_meals, icon: UtensilsCrossed, testId: "meals" },
    { href: "/exercise", label: t.nav_exercise, icon: Dumbbell, testId: "exercise" },
    { href: "/profile", label: t.nav_profile, icon: User, testId: "profile" },
  ];

  return (
    <aside className="hidden md:flex flex-col w-56 border-r border-border bg-sidebar min-h-screen p-4 gap-1">
      <div className="flex items-center gap-2.5 px-3 py-4 mb-4">
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-label="CalTrack logo">
          <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="2" className="text-primary" />
          <path d="M10 20 L14 12 L18 17 L22 10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary" />
        </svg>
        <span className="font-semibold text-base tracking-tight">CalTrack</span>
      </div>
      {links.map(({ href, label, icon: Icon, testId }) => {
        const active = location === href || (href !== "/" && location.startsWith(href));
        return (
          <Link key={href} href={href}>
            <div
              data-testid={`nav-${testId}`}
              className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon size={18} />
              {label}
            </div>
          </Link>
        );
      })}
      <div className="mt-4 pt-4 border-t border-border">
        <button
          onClick={() => setLang(lang === "en" ? "de" : "en")}
          data-testid="language-toggle"
          className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-muted-foreground hover:bg-muted hover:text-foreground w-full"
        >
          <Languages size={18} />
          {lang === "en" ? "DE" : "EN"}
        </button>
      </div>
    </aside>
  );
}

function MobileNav() {
  const [location] = useLocation();
  const { t, lang, setLang } = useI18n();

  const links = [
    { href: "/", label: t.nav_dashboard, icon: LayoutDashboard, testId: "dashboard" },
    { href: "/meals", label: t.nav_meals, icon: UtensilsCrossed, testId: "meals" },
    { href: "/exercise", label: t.nav_exercise, icon: Dumbbell, testId: "exercise" },
    { href: "/profile", label: t.nav_profile, icon: User, testId: "profile" },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-background border-t border-border z-50 flex">
      {links.map(({ href, label, icon: Icon, testId }) => {
        const active = location === href || (href !== "/" && location.startsWith(href));
        return (
          <Link key={href} href={href} className="flex-1">
            <div
              className={`flex flex-col items-center gap-0.5 py-2 text-xs ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon size={20} />
              {label}
            </div>
          </Link>
        );
      })}
      <button
        onClick={() => setLang(lang === "en" ? "de" : "en")}
        data-testid="language-toggle-mobile"
        className="flex-1 flex flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground"
      >
        <Languages size={20} />
        {lang === "en" ? "DE" : "EN"}
      </button>
    </nav>
  );
}

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/meals" component={MealLog} />
      <Route path="/exercise" component={ExercisePage} />
      <Route path="/profile" component={ProfilePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <I18nProvider>
          <TooltipProvider>
            <Toaster />
            <Router hook={useHashLocation}>
              <div className="flex min-h-screen">
                <Sidebar />
                <main className="flex-1 pb-20 md:pb-0">
                  <AppRouter />
                </main>
                <MobileNav />
              </div>
            </Router>
          </TooltipProvider>
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
