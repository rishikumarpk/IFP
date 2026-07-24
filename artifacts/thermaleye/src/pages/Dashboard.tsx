import { useState } from "react";
import { Link, useLocation } from "wouter";
import { 
  useListStreams, 
  useListCoordinates, 
  useGetDashboardSummary, 
  useCreateStream, 
  useDispatchTeam,
  useRecallTeam,
  useLogout,
  useDeleteCoordinate,
  useDeleteStream,
  getListCoordinatesQueryKey,
  getGetDashboardSummaryQueryKey,
  getListStreamsQueryKey,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LogOut, MapPin, ShieldAlert, Plus, Video, Target, Users, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import CoordMap from "@/components/CoordMap";
import { useAuth } from "@/context/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  
  const { data: streams, isLoading: loadingStreams } = useListStreams({ query: { refetchInterval: 5000, queryKey: getListStreamsQueryKey() } });
  const { data: coordinates, isLoading: loadingCoords } = useListCoordinates({ query: { refetchInterval: 3000, queryKey: getListCoordinatesQueryKey() } });
  const { data: summary } = useGetDashboardSummary({ query: { refetchInterval: 3000, queryKey: getGetDashboardSummaryQueryKey() } });
  
  const createStream = useCreateStream();
  const deleteStream = useDeleteStream();
  const dispatchTeam = useDispatchTeam();
  const recallTeam = useRecallTeam();
  const logout = useLogout();
  const deleteCoordinate = useDeleteCoordinate();

  // Troop calculation state
  const totalTroops = user?.totalTroops || 20;
  const deployedTroops = coordinates?.reduce((sum, c) => sum + (c.deployedTroops || 0), 0) || 0;
  const availableTroops = Math.max(0, totalTroops - deployedTroops);

  // Dispatch modal state
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [dispatchCoordId, setDispatchCoordId] = useState<number | null>(null);
  const [dispatchTroopsInput, setDispatchTroopsInput] = useState(1);

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        queryClient.setQueryData(getGetMeQueryKey(), null);
        queryClient.clear();
        setLocation("/login");
        toast({ title: "Disconnected", description: "Operator session terminated." });
      },
      onError: (err: any) => {
        console.error("Logout error:", err);
        // Force local logout even if server/network fails
        queryClient.setQueryData(getGetMeQueryKey(), null);
        queryClient.clear();
        setLocation("/login");
        toast({ title: "Disconnected", description: "Logged out locally." });
      }
    });
  };

  const handleAddStream = () => {
    createStream.mutate(
      { data: { label: `Drone Feed ${Math.floor(Math.random() * 1000)}` } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/streams"] });
          toast({ title: "Stream initialized" });
        }
      }
    );
  };

  const handleDeleteStream = (id: number) => {
    deleteStream.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/streams"] });
          toast({ title: "Stream terminated" });
        }
      }
    )
  }

  const handleDispatchClick = (id: number) => {
    setDispatchCoordId(id);
    setDispatchTroopsInput(Math.min(1, availableTroops));
    setDispatchModalOpen(true);
  };

  const handleConfirmDispatch = () => {
    if (dispatchCoordId === null) return;
    if (dispatchTroopsInput < 1 || dispatchTroopsInput > availableTroops) {
      toast({
        variant: "destructive",
        title: "Invalid Troop Count",
        description: `Please enter a value between 1 and ${availableTroops}.`
      });
      return;
    }

    dispatchTeam.mutate(
      {
        id: dispatchCoordId,
        data: { troops: dispatchTroopsInput }
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCoordinatesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setDispatchModalOpen(false);
          setDispatchCoordId(null);
          toast({ title: "Team dispatched", description: `Rescue unit of ${dispatchTroopsInput} troops en route.` });
        },
        onError: (err: any) => {
          toast({
            variant: "destructive",
            title: "Dispatch Failed",
            description: err?.message || "An error occurred."
          });
        }
      }
    );
  };

  const handleRecall = (id: number) => {
    recallTeam.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCoordinatesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        toast({ title: "Team recalled", description: "Rescue unit standing by." });
      }
    });
  };

  const handleDeleteCoord = (id: number) => {
    deleteCoordinate.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCoordinatesQueryKey() });
      }
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card px-6 py-4 flex flex-col md:flex-row gap-4 md:items-center justify-between sticky top-0 z-50 shadow-md">
        <div className="flex items-center gap-4">
          <ShieldAlert className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight uppercase text-foreground">Mission Control</h1>
        </div>
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex gap-4 md:gap-6 mr-0 md:mr-8 text-xs md:text-sm font-mono bg-background px-4 py-2 border border-border flex-wrap">
            {summary && (
              <>
                <div className="flex items-center gap-2 text-muted-foreground"><Target className="w-4 h-4 text-primary"/> Red: <span className="text-foreground font-bold">{summary.redFlags}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><Target className="w-4 h-4 text-warning"/> Yellow: <span className="text-foreground font-bold">{summary.yellowFlags}</span></div>
              </>
            )}
            <div className="flex items-center gap-2 text-muted-foreground"><Users className="w-4 h-4 text-success"/> Deployed: <span className="text-success font-bold">{deployedTroops}</span></div>
            <div className="flex items-center gap-2 text-muted-foreground"><Users className="w-4 h-4 text-blue-400"/> Available: <span className="text-blue-400 font-bold">{availableTroops} / {totalTroops}</span></div>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout} className="border-border rounded-none uppercase text-xs tracking-wider bg-background/50 hover:bg-destructive hover:text-white hover:border-destructive transition-colors">
            <LogOut className="w-4 h-4 md:mr-2" /> <span className="hidden md:inline">Disconnect</span>
          </Button>
        </div>
      </header>

      <main className="flex-1 flex flex-col md:flex-row p-4 md:p-6 gap-6 overflow-hidden md:h-[calc(100vh-80px)]">
        {/* Left Panel: Streams */}
        <div className="flex-1 flex flex-col bg-card border border-border h-full shadow-lg">
          <div className="p-4 border-b border-border flex justify-between items-center bg-muted/30">
            <h2 className="font-bold uppercase tracking-widest text-sm flex items-center gap-2 text-foreground">
              <Video className="w-4 h-4 text-primary" /> Live Streams
            </h2>
            <Button size="sm" variant="secondary" onClick={handleAddStream} className="rounded-none text-xs h-8 bg-background border border-border hover:bg-primary hover:text-white hover:border-primary transition-all" disabled={createStream.isPending}>
              <Plus className="w-4 h-4 mr-1" /> Add Feed
            </Button>
          </div>
          <div className="flex-1 p-4 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-4 auto-rows-max bg-background/30">
            {loadingStreams ? (
              Array(4).fill(0).map((_, i) => <Skeleton key={i} className="aspect-video w-full rounded-none" />)
            ) : streams?.length === 0 ? (
              <div className="col-span-full flex flex-col items-center justify-center h-48 text-muted-foreground text-sm uppercase tracking-widest border border-dashed border-border/50 bg-background/50">
                <Video className="w-8 h-8 mb-2 opacity-20" />
                No active feeds
              </div>
            ) : (
              streams?.map(stream => (
                <Card key={stream.id} className="rounded-none border-border bg-background overflow-hidden flex flex-col shadow-sm group">
                  <div className="aspect-video bg-black relative border-b border-border">
                    <div className="absolute top-2 left-2 flex items-center gap-2 bg-black/80 px-2 py-1 z-10 border border-white/10 backdrop-blur-md">
                      <div className="w-2 h-2 rounded-full bg-primary animate-pulse-fast" />
                      <span className="text-[10px] uppercase font-bold tracking-wider text-white">LIVE</span>
                    </div>
                    {/* Placeholder image */}
                    <div className="absolute inset-0 flex items-center justify-center bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none mix-blend-overlay"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Video className="w-12 h-12 text-muted-foreground/20 group-hover:text-primary/20 transition-colors" />
                    </div>
                  </div>
                  <div className="p-3 flex justify-between items-center bg-card">
                    <span className="font-mono text-sm font-semibold">{stream.label}</span>
                    <div className="flex gap-2">
                      <Button size="icon" variant="ghost" className="h-7 w-7 rounded-none text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => handleDeleteStream(stream.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                      <Link href={`/monitor/${stream.id}`}>
                        <Button size="sm" className="rounded-none bg-secondary hover:bg-primary text-foreground hover:text-white border border-border hover:border-primary text-xs h-7 uppercase tracking-wider transition-colors">
                          Monitor
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* Right Panel: Map + Coordinates */}
        <div className="w-full md:w-[400px] lg:w-[450px] flex flex-col bg-card border border-border h-[700px] md:h-full shadow-lg">
          {/* Map */}
          <div className="border-b border-border">
            <div className="p-3 bg-muted/30 border-b border-border flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-bold uppercase tracking-widest text-foreground">Target Grid</span>
              <span className="ml-auto text-[10px] text-muted-foreground font-mono">{coordinates?.length ?? 0} PIN{(coordinates?.length ?? 0) !== 1 ? "S" : ""}</span>
            </div>
            <div className="h-[220px] w-full">
              <CoordMap coordinates={coordinates ?? []} />
            </div>
          </div>
          {/* Intel list */}
          <div className="p-3 border-b border-border bg-muted/30 flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-bold uppercase tracking-widest text-foreground">Flagged Intel</span>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/30">
            {loadingCoords ? (
              Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-none" />)
            ) : coordinates?.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground text-sm uppercase tracking-widest border border-dashed border-border/50 bg-background/50">
                <MapPin className="w-8 h-8 mb-2 opacity-20" />
                No targets flagged
              </div>
            ) : (
              coordinates?.map(coord => (
                <div key={coord.id} className="border border-border bg-background p-3 flex flex-col gap-3 group relative overflow-hidden transition-all hover:border-primary/50 hover:shadow-[0_0_10px_rgba(230,57,70,0.1)]">
                  {coord.dispatched && <div className="absolute inset-0 border-[3px] border-success/50 pointer-events-none" />}
                  
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      {coord.priority === 'red' ? (
                        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 rounded-none uppercase text-[10px] tracking-wider font-bold">🔴 Critical</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-warning/10 text-warning border-warning/30 rounded-none uppercase text-[10px] tracking-wider font-bold">🟡 Warning</Badge>
                      )}
                      <span className="text-xs text-muted-foreground font-mono bg-muted/30 px-1.5 py-0.5">{new Date(coord.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0 rounded-none text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => handleDeleteCoord(coord.id)}>
                      &times;
                    </Button>
                  </div>
                  
                  <div className="font-mono text-[15px] font-bold tracking-tight text-foreground flex items-center gap-2">
                    <Target className="w-3 h-3 text-muted-foreground" />
                    {coord.latitude.toFixed(6)}, {coord.longitude.toFixed(6)}
                  </div>
                  
                  <div className="flex justify-between items-center mt-1 border-t border-border/50 pt-2">
                    <span className="text-xs text-muted-foreground font-mono truncate max-w-[150px]" title={coord.streamLabel || 'Unknown source'}>
                      {coord.streamLabel || 'Unknown source'}
                    </span>
                    {!coord.dispatched ? (
                      <Button size="sm" onClick={() => handleDispatchClick(coord.id)} className="h-7 text-[10px] uppercase tracking-wider rounded-none bg-secondary hover:bg-primary border border-border hover:border-primary text-foreground hover:text-white transition-colors" disabled={availableTroops === 0}>
                        Dispatch Team
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="rounded-none bg-success/10 text-success border-success/30 uppercase text-[10px] tracking-wider font-bold shadow-[0_0_10px_rgba(42,157,143,0.2)]">
                          En Route ({coord.deployedTroops} Troops)
                        </Badge>
                        <Button size="sm" variant="outline" onClick={() => handleRecall(coord.id)} className="h-7 text-[10px] uppercase tracking-wider rounded-none border-warning/40 text-warning hover:bg-warning hover:text-background transition-colors" disabled={recallTeam.isPending}>
                          Recall
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* Dispatch Modal */}
      <Dialog open={dispatchModalOpen} onOpenChange={setDispatchModalOpen}>
        <DialogContent className="bg-card border-border rounded-none sm:max-w-md shadow-2xl">
          <DialogHeader>
            <DialogTitle className="uppercase tracking-widest text-foreground font-bold flex items-center gap-2 border-b border-border pb-4">
              <Users className="w-5 h-5 text-primary" /> Dispatch Rescue Team
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-muted-foreground text-sm">
              Specify the number of search and rescue personnel to deploy at this target location.
            </p>
            <div className="bg-background border border-border p-4 font-mono text-sm text-foreground space-y-3">
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-muted-foreground uppercase text-[10px] tracking-widest">Available Troops</span>
                <span className="font-bold text-success">{availableTroops}</span>
              </div>
              
              <div className="flex flex-col gap-2 pt-2">
                <Label htmlFor="dispatchTroops" className="text-muted-foreground uppercase text-[10px] tracking-widest">Personnel to Deploy</Label>
                <Input
                  id="dispatchTroops"
                  type="number"
                  min={1}
                  max={availableTroops}
                  value={dispatchTroopsInput}
                  onChange={(e) => setDispatchTroopsInput(Math.min(availableTroops, Math.max(1, Number(e.target.value))))}
                  className="bg-card border-border font-mono rounded-none h-11 text-sm focus-visible:ring-primary focus-visible:border-primary"
                  disabled={availableTroops === 0}
                />
              </div>
            </div>
            {availableTroops === 0 && (
              <p className="text-xs text-primary font-mono bg-primary/10 border border-primary/20 p-2 uppercase tracking-wide">
                ⚠️ All personnel currently deployed. Recall a team before dispatching new units.
              </p>
            )}
          </div>
          <DialogFooter className="gap-3 sm:gap-0 pt-2">
            <Button 
              variant="outline" 
              className="rounded-none border-border uppercase tracking-widest text-xs h-10 hover:bg-muted" 
              onClick={() => {
                setDispatchModalOpen(false);
                setDispatchCoordId(null);
              }}
            >
              Abort
            </Button>
            <Button
              className="rounded-none uppercase tracking-widest font-bold text-xs h-10 text-white bg-primary hover:bg-primary/90"
              onClick={handleConfirmDispatch}
              disabled={dispatchTeam.isPending || availableTroops === 0 || dispatchTroopsInput < 1 || dispatchTroopsInput > availableTroops}
            >
              {dispatchTeam.isPending ? "Dispatching..." : "Confirm Dispatch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
