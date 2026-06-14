import { Link } from "wouter";
import { Shield, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";

export default function Landing() {
  const { data: health } = useHealthCheck({ query: { refetchInterval: 10000, queryKey: getHealthCheckQueryKey() } });

  return (
    <div className="min-h-screen flex flex-col bg-background relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,57,70,0.1)_0%,rgba(10,15,30,1)_70%)] pointer-events-none" />
      
      <header className="absolute top-0 w-full p-6 flex justify-between items-center z-10">
        <div className="flex items-center gap-2 text-foreground">
          <Shield className="w-8 h-8 text-primary" />
          <span className="font-bold text-xl tracking-tight">ThermalEye</span>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-muted-foreground uppercase tracking-wider">
            <Activity className="w-4 h-4 text-success" />
            System Status: {health?.status || "Checking..."}
          </div>
          <Link href="/login" className="z-20">
            <Button variant="outline" className="border-primary/50 hover:bg-primary hover:text-white transition-colors rounded-none uppercase tracking-widest text-xs">
              Login
            </Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 z-10">
        <div className="max-w-3xl space-y-6">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tighter text-foreground drop-shadow-lg uppercase">
            Thermal<span className="text-primary">Eye</span>
          </h1>
          <h2 className="text-2xl md:text-3xl font-medium tracking-tight text-foreground/90">
            AI-powered search and rescue
          </h2>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto border-l-2 border-primary pl-4 text-left font-mono text-sm uppercase">
            Find people faster. Real-time tactical feed processing and coordinate flagging for high-stakes rescue operations. 
          </p>
          <div className="pt-8">
            <Link href="/login">
              <Button size="lg" className="bg-primary text-white hover:bg-primary/90 px-8 py-6 text-lg rounded-none uppercase tracking-widest font-bold border border-primary-foreground/20 hover:border-transparent transition-all shadow-[0_0_20px_rgba(230,57,70,0.3)] hover:shadow-[0_0_30px_rgba(230,57,70,0.5)]">
                Access Mission Control
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
