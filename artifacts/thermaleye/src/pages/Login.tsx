import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useLogin, useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";

export default function Login() {
  const [email, setEmail] = useState("user@admin.com");
  const [password, setPassword] = useState("admin123");
  const [totalTroops, setTotalTroops] = useState(20);
  const [, setLocation] = useLocation();
  const loginMutation = useLogin();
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom,rgba(230,57,70,0.05)_0%,rgba(10,15,30,1)_100%)] pointer-events-none" />
      
      <div className="w-full max-w-md p-8 bg-card border border-border z-10 shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <Shield className="w-12 h-12 text-primary mb-4" />
          <h2 className="text-2xl font-bold tracking-tight uppercase text-foreground">Mission Authentication</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs uppercase tracking-wider text-muted-foreground">Operator Email</Label>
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
            <Label htmlFor="password" className="text-xs uppercase tracking-wider text-muted-foreground">Passcode</Label>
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
            type="submit" 
            className="w-full bg-primary hover:bg-primary/90 text-white rounded-none uppercase tracking-widest"
            disabled={loginMutation.isPending}
          >
            {loginMutation.isPending ? "Authenticating..." : "Authorize"}
          </Button>
        </form>
      </div>
    </div>
  );
}
