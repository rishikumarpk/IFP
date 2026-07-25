import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useLogin, useFirebaseLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, ShieldOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { signInWithGoogle, signOutFromGoogle } from "@/lib/firebase";

export default function Login() {
  const [email, setEmail] = useState("user@admin.com");
  const [password, setPassword] = useState("admin123");
  const [totalTroops, setTotalTroops] = useState(20);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [, setLocation] = useLocation();
  const loginMutation = useLogin();
  const firebaseLoginMutation = useFirebaseLogin();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (user && !isLoading) {
      setLocation("/dashboard");
    }
  }, [user, isLoading, setLocation]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate(
      { data: { email, password, totalTroops } },
      {
        onSuccess: (userData) => {
          queryClient.setQueryData(getGetMeQueryKey(), userData);
          setLocation("/dashboard");
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Authentication Failed",
            description: "Invalid credentials.",
          });
        },
      }
    );
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const idToken = await signInWithGoogle();
      firebaseLoginMutation.mutate(
        { data: { idToken } },
        {
          onSuccess: (userData) => {
            queryClient.setQueryData(getGetMeQueryKey(), userData);
            setLocation("/dashboard");
          },
          onError: async (err: unknown) => {
            // A denied Google account must not remain signed into Firebase locally.
            await signOutFromGoogle();
            // Surface the backend 403 message clearly
            const serverMsg =
              (err as { response?: { data?: { error?: string } } })?.response
                ?.data?.error ?? null;
            const isAccessDenied =
              serverMsg?.toLowerCase().includes("access denied") ||
              serverMsg?.toLowerCase().includes("not registered");

            toast({
              variant: "destructive",
              title: isAccessDenied
                ? "Access Denied"
                : "Google Sign-In Failed",
              description: isAccessDenied
                ? "Your Google account is not on the admin list. Contact the system administrator."
                : "Could not authenticate with your Google account. Please try again.",
            });
          },
        }
      );
    } catch (err: unknown) {
      // Firebase popup cancelled or network error
      const code = (err as { code?: string })?.code;
      if (code === "auth/popup-closed-by-user") {
        // silently ignore — user closed the popup
        setGoogleLoading(false);
        return;
      }
      toast({
        variant: "destructive",
        title:
          code === "auth/configuration-not-found"
            ? "Google Sign-In Not Configured"
            : "Google Sign-In Failed",
        description:
          code === "auth/configuration-not-found"
            ? "Enable the Google provider in Firebase Authentication, then try again."
            : err instanceof Error ? err.message : "An unexpected error occurred.",
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const isAnyLoading =
    loginMutation.isPending || firebaseLoginMutation.isPending || googleLoading;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom,rgba(230,57,70,0.05)_0%,rgba(10,15,30,1)_100%)] pointer-events-none" />

      <div className="w-full max-w-md p-8 bg-card border border-border z-10 shadow-2xl">
        {/* Header */}
        <div className="flex flex-col items-center mb-8">
          <Shield className="w-12 h-12 text-primary mb-4" />
          <h1 className="text-2xl font-bold tracking-tight uppercase text-foreground">
            Mission Authentication
          </h1>
          <p className="text-xs text-muted-foreground mt-1 tracking-widest uppercase">
            Authorised personnel only
          </p>
        </div>

        {/* Google Sign-In */}
        <div className="mb-6">
          <Button
            id="google-signin-btn"
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isAnyLoading}
            className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 rounded-none font-semibold tracking-wide transition-all duration-200 shadow-sm disabled:opacity-60 h-11"
          >
            {/* Google "G" logo SVG */}
            <svg
              aria-hidden="true"
              className="w-5 h-5 flex-shrink-0"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            {googleLoading || firebaseLoginMutation.isPending
              ? "Signing in…"
              : "Sign in with Google"}
          </Button>

          {/* Admin-only notice */}
          <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
            <ShieldOff className="w-3 h-3 flex-shrink-0" />
            <span>Only pre-registered admin Google accounts are accepted</span>
          </div>
        </div>

        {/* Email / Password sign-in */}
        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-3 text-muted-foreground tracking-widest">
              Email and password sign-in
            </span>
          </div>
        </div>

        {/* Email / Password form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label
              htmlFor="email"
              className="text-xs uppercase tracking-wider text-muted-foreground"
            >
              Operator Email
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-background border-border text-foreground font-mono focus-visible:ring-primary rounded-none"
              required
            />
          </div>
          <div className="space-y-2">
            <Label
              htmlFor="password"
              className="text-xs uppercase tracking-wider text-muted-foreground"
            >
              Passcode
            </Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-background border-border text-foreground font-mono focus-visible:ring-primary rounded-none"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="totalTroops" className="text-xs uppercase tracking-wider text-muted-foreground">Total Troops Available</Label>
            <Input 
              id="totalTroops" 
              type="number"
              min={1}
              value={totalTroops}
              onChange={(e) => setTotalTroops(Number(e.target.value))}
              className="bg-background border-border text-foreground font-mono focus-visible:ring-primary rounded-none"
              required
            />
          </div>
          <Button
            id="email-login-btn"
            type="submit"
            className="w-full bg-primary hover:bg-primary/90 text-white rounded-none uppercase tracking-widest"
            disabled={isAnyLoading}
          >
            {loginMutation.isPending ? "Authenticating…" : "Authorize"}
          </Button>
        </form>
      </div>
    </div>
  );
}
