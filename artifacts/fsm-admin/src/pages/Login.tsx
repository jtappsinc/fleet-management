import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const loginMutation = useLogin();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    loginMutation.mutate(
      { data: { email, password } },
      {
        onSuccess: async () => {
          await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          const params = new URLSearchParams(window.location.search);
          const raw = params.get("next");
          let next: string | null = null;
          if (raw) {
            try {
              const decoded = decodeURIComponent(raw);
              if (decoded.startsWith("/") && !decoded.startsWith("//")) {
                next = decoded;
              }
            } catch {
              next = null;
            }
          }
          setLocation(next ?? "/");
        },
        onError: () => setErrorMsg("Invalid email or password"),
      },
    );
  };

  return (
    <div className="grid min-h-screen bg-background md:grid-cols-[1.1fr_1fr]">
      {/* Brand panel — desktop only. Same evergreen as the app sidebar so
          the sign-in screen feels like the front door of the console. */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-sidebar via-sidebar to-sidebar/90 text-sidebar-foreground md:flex md:flex-col md:justify-between md:p-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-primary/30 blur-3xl"
        />
        <div className="relative">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="Joshua Tree"
            className="h-10 w-auto object-contain brightness-0 invert"
          />
        </div>
        <div className="relative space-y-4">
          <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-sidebar-foreground/60">
            Operations Console
          </div>
          <h2 className="max-w-md text-3xl font-bold leading-tight tracking-tight">
            Every truck, every chainsaw, every dollar — one screen.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-sidebar-foreground/70">
            Fleet health, maintenance history, crews, shop supplies and
            accounting rollups for the whole operation.
          </p>
        </div>
        <div className="relative text-[11px] text-sidebar-foreground/50">
          © {new Date().getFullYear()} Joshua Tree Inc.
        </div>
      </aside>

      <div className="flex items-center justify-center p-4 sm:p-8">
      <Card className="w-full max-w-sm border-border/60 shadow-md">
        <CardHeader className="space-y-3">
          <div className="flex items-center md:hidden">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="Joshua Tree"
              className="h-11 w-auto object-contain"
            />
          </div>
          <div className="hidden text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground md:block">
            Sign in
          </div>
          <CardTitle className="text-3xl tracking-tight">Welcome back.</CardTitle>
          <CardDescription>
            Sign in to run the day. Customers, jobs, fleet, and the whole shop —
            in one place.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {errorMsg && (
              <Alert variant="destructive">
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button
              type="submit"
              className="w-full"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? "Signing in…" : "Sign in"}
            </Button>
          </CardFooter>
        </form>
      </Card>
      </div>
    </div>
  );
}
