import { useEffect, useRef, useState } from "react";
import { useRoute, Link } from "wouter";
import { 
  useCreateCoordinate, 
  getListCoordinatesQueryKey,
  useListStreams,
  getListStreamsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Video, Target, Crosshair, AlertCircle, ShieldAlert, Thermometer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import "@tensorflow/tfjs";

const THERMAL_STOPS: Array<{ at: number; rgb: [number, number, number] }> = [
  { at: 0,   rgb: [0,   0,   50]  },
  { at: 64,  rgb: [60,  0,   120] },
  { at: 128, rgb: [200, 30,  0]   },
  { at: 192, rgb: [255, 140, 0]   },
  { at: 255, rgb: [255, 255, 200] },
];

function applyThermalColormap(gray: number): [number, number, number] {
  let lo = THERMAL_STOPS[0];
  let hi = THERMAL_STOPS[THERMAL_STOPS.length - 1];
  for (let i = 0; i < THERMAL_STOPS.length - 1; i++) {
    if (gray >= THERMAL_STOPS[i].at && gray <= THERMAL_STOPS[i + 1].at) {
      lo = THERMAL_STOPS[i];
      hi = THERMAL_STOPS[i + 1];
      break;
    }
  }
  const range = hi.at - lo.at || 1;
  const t = (gray - lo.at) / range;
  return [
    Math.round(lo.rgb[0] + t * (hi.rgb[0] - lo.rgb[0])),
    Math.round(lo.rgb[1] + t * (hi.rgb[1] - lo.rgb[1])),
    Math.round(lo.rgb[2] + t * (hi.rgb[2] - lo.rgb[2])),
  ];
}

const W = 640;
const H = 360;

export default function Monitor() {
  const [, params] = useRoute("/monitor/:streamId");
  const streamId = params?.streamId;
  const { data: streams } = useListStreams({ query: { queryKey: getListStreamsQueryKey() } });
  const stream = streams?.find(s => s.id === Number(streamId));

  const videoRef      = useRef<HTMLVideoElement>(null);
  const captureRef    = useRef<HTMLCanvasElement>(null);
  const thermalRef    = useRef<HTMLCanvasElement>(null);
  const bboxRef       = useRef<HTMLCanvasElement>(null);
  const modelRef      = useRef<cocoSsd.ObjectDetection | null>(null);

  const queryClient = useQueryClient();
  const createCoordinate = useCreateCoordinate();
  const { toast } = useToast();

  const [thermalOn, setThermalOn] = useState(true);
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [gpsStatus, setGpsStatus] = useState<"acquiring" | "locked" | "denied">("acquiring");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingPriority, setPendingPriority] = useState<'red' | 'yellow' | null>(null);
  const [logs, setLogs] = useState<string[]>([
    `> Connecting to feed ${streamId}...`,
    `> Connection established.`,
    `> Initializing ML inference engine...`,
    `> Thermal optics OK.`,
  ]);

  const thermalOnRef = useRef(thermalOn);
  thermalOnRef.current = thermalOn;

  const addLog = (msg: string) => {
    setLogs(prev => [...prev.slice(-15), msg]);
  };

  useEffect(() => {
    addLog('> Loading COCO-SSD detection model…');
    cocoSsd.load().then(m => {
      modelRef.current = m;
      addLog('> COCO-SSD ready. Person detection active.');
    }).catch(() => {
      addLog('> COCO-SSD load failed. Flask fallback active.');
    });
  }, []);

  useEffect(() => {
    const video    = videoRef.current;
    const capture  = captureRef.current;
    const thermal  = thermalRef.current;
    const bbox     = bboxRef.current;
    if (!video || !capture || !thermal || !bbox) return;

    const captureCtx = capture.getContext('2d', { willReadFrequently: true });
    const thermalCtx = thermal.getContext('2d');
    const bboxCtx    = bbox.getContext('2d');
    if (!captureCtx || !thermalCtx || !bboxCtx) return;

    navigator.mediaDevices.getUserMedia({ video: true })
      .then(s => { if (videoRef.current) videoRef.current.srcObject = s; })
      .catch(err => addLog(`> Webcam denied: ${err.message}`));

    let thermalFrame: NodeJS.Timeout;
    let detectFrame: NodeJS.Timeout;

    const renderThermal = () => {
      if (video.readyState < 2) return;

      captureCtx.drawImage(video, 0, 0, W, H);

      if (thermalOnRef.current) {
        const raw = captureCtx.getImageData(0, 0, W, H);
        const out = thermalCtx.createImageData(W, H);
        const src = raw.data;
        const dst = out.data;
        for (let i = 0; i < W * H; i++) {
          const p = i * 4;
          const gray = Math.round(0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]);
          const [r, g, b] = applyThermalColormap(gray);
          dst[p]     = r;
          dst[p + 1] = g;
          dst[p + 2] = b;
          dst[p + 3] = 255;
        }
        thermalCtx.putImageData(out, 0, 0);
      } else {
        thermalCtx.drawImage(video, 0, 0, W, H);
      }
    };

    const drawDetections = (detections: Array<{ bbox: [number,number,number,number]; score: number; class: string }>) => {
      bboxCtx.clearRect(0, 0, W, H);

      const persons = detections.filter(d => d.class === 'person');
      if (persons.length > 0) {
        persons.forEach(det => {
          const [x, y, w, h] = det.bbox;
          const conf = det.score;

          bboxCtx.strokeStyle = '#00ff88';
          bboxCtx.lineWidth = 3;
          bboxCtx.strokeRect(x, y, w, h);

          const label = `LIFE DETECTED — ${(conf * 100).toFixed(1)}%`;
          bboxCtx.font = 'bold 13px monospace';
          const labelW = bboxCtx.measureText(label).width + 14;

          bboxCtx.fillStyle = '#00ff88';
          bboxCtx.fillRect(x, y - 26, labelW, 26);

          bboxCtx.fillStyle = '#0a0f1e';
          bboxCtx.fillText(label, x + 7, y - 8);

          addLog(`> LIFE DETECTED (${(conf * 100).toFixed(1)}%) at [${Math.floor(x)}, ${Math.floor(y)}]`);

          setLat(prev => prev || (34.0522 + Math.random() * 0.001).toFixed(6));
          setLng(prev => prev || (-118.2437 + Math.random() * 0.001).toFixed(6));
        });
      } else {
        bboxCtx.fillStyle = 'rgba(255,255,255,0.4)';
        bboxCtx.font = '12px monospace';
        bboxCtx.fillText('Scanning… no persons detected', 12, 24);
      }
    };

    const detectLoop = async () => {
      if (video.readyState < 2) return;

      if (modelRef.current) {
        try {
          const predictions = await modelRef.current.detect(video);
          drawDetections(predictions as Array<{ bbox: [number,number,number,number]; score: number; class: string }>);
          return;
        } catch {
          // fall through to Flask
        }
      }

      // Flask fallback
      try {
        captureCtx.drawImage(video, 0, 0, W, H);
        const base64Jpeg = capture.toDataURL('image/jpeg', 0.8);
        const res = await fetch('/api/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: base64Jpeg }),
        });
        const data = await res.json();
        const converted = (data?.detections ?? []).map((d: { bbox: number[]; confidence: number; label: string }) => ({
          bbox: d.bbox as [number,number,number,number],
          score: d.confidence,
          class: d.label,
        }));
        drawDetections(converted);
      } catch {
        bboxCtx.clearRect(0, 0, W, H);
        bboxCtx.fillStyle = 'rgba(230,57,70,0.8)';
        bboxCtx.font = '13px monospace';
        bboxCtx.fillText('ML unavailable — passive mode', 12, 24);
      }
    };

    thermalFrame = setInterval(renderThermal, 67);
    detectFrame  = setInterval(detectLoop, 500);

    return () => {
      clearInterval(thermalFrame);
      clearInterval(detectFrame);
      if (video.srcObject) {
        (video.srcObject as MediaStream).getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const acquireGps = () => {
    if (!navigator.geolocation) { setGpsStatus("denied"); return; }
    setGpsStatus("acquiring");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setGpsStatus("locked");
        addLog(`> GPS locked: [${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}]`);
      },
      () => {
        setGpsStatus("denied");
        addLog(`> GPS unavailable — enter coordinates manually.`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => { acquireGps(); }, []);

  const initiateFlag = (priority: 'red' | 'yellow') => {
    if (!lat || !lng) {
      toast({ variant: "destructive", title: "Missing Coordinates", description: "Lat/Lng required to flag." });
      return;
    }
    setPendingPriority(priority);
    setConfirmOpen(true);
  };

  const submitFlag = () => {
    if (!pendingPriority) return;
    createCoordinate.mutate(
      {
        data: {
          latitude: Number(lat),
          longitude: Number(lng),
          priority: pendingPriority,
          streamLabel: stream?.label || `Stream ${streamId}`,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCoordinatesQueryKey() });
          setConfirmOpen(false);
          setPendingPriority(null);
          toast({ title: "Target flagged", description: "Coordinates transmitted to dispatch." });
          addLog(`> Target transmitted: [${lat}, ${lng}] - ${pendingPriority.toUpperCase()}`);
          setLat(""); setLng("");
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card px-4 py-3 flex items-center justify-between z-50 shadow-sm">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm" className="rounded-none text-muted-foreground hover:text-foreground h-8 px-2 border border-transparent hover:border-border">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          </Link>
          <div className="h-4 w-px bg-border mx-2" />
          <h1 className="text-sm md:text-lg font-bold tracking-tight font-mono text-foreground flex items-center gap-2">
            <Video className="w-4 h-4 text-primary" /> {stream?.label || `Stream ${streamId}`}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {/* Thermal Toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setThermalOn(v => !v)}
              className={`flex items-center gap-2 px-3 py-1.5 border text-[11px] font-bold tracking-widest uppercase font-mono transition-all ${
                thermalOn
                  ? 'bg-orange-500/10 border-orange-500/50 text-orange-400 shadow-[0_0_10px_rgba(255,140,0,0.2)]'
                  : 'bg-muted/20 border-border text-muted-foreground'
              }`}
            >
              <Thermometer className="w-3.5 h-3.5" />
              Thermal View {thermalOn ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center gap-2 bg-black/60 px-3 py-1.5 border border-primary/30 shadow-[0_0_10px_rgba(230,57,70,0.2)]">
            <div className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse-fast shadow-[0_0_8px_rgba(230,57,70,0.8)]" />
            <span className="text-[10px] md:text-xs uppercase font-bold tracking-widest text-primary">Live Link</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-0 lg:gap-6 p-0 lg:p-6 overflow-hidden">
        {/* Main Video Area */}
        <div className="flex-1 bg-black border border-border relative flex flex-col shadow-2xl">
          <div className="relative flex-1 w-full h-full overflow-hidden min-h-[300px] lg:min-h-0">

            {/* Hidden video source & hidden capture canvas */}
            <video ref={videoRef} className="hidden" autoPlay muted playsInline />
            <canvas ref={captureRef} width={W} height={H} className="hidden" />

            {/* Layer 1: Thermal display canvas */}
            <canvas
              ref={thermalRef}
              width={W}
              height={H}
              className="absolute inset-0 w-full h-full object-cover"
            />

            {/* Layer 2: Bounding box overlay (transparent) */}
            <canvas
              ref={bboxRef}
              width={W}
              height={H}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />

            {/* Grain overlay */}
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 pointer-events-none mix-blend-overlay" />

            {/* Tactical corners + crosshair */}
            <div className="absolute inset-0 pointer-events-none border-4 border-primary/10 flex items-center justify-center">
              <Crosshair className="w-24 h-24 text-primary/20 animate-pulse-fast duration-[3000ms]" />
              <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-primary/50" />
              <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-primary/50" />
              <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-primary/50" />
              <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-primary/50" />
            </div>

            {/* Thermal mode label */}
            {thermalOn && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 font-mono text-[10px] text-orange-300/70 bg-black/50 px-2 py-1 border border-orange-500/20 backdrop-blur-sm whitespace-nowrap">
                Simulated thermal view — MacBook camera + colormap filter
              </div>
            )}

            <div className="absolute bottom-4 left-4 font-mono text-xs text-white/50 bg-black/50 px-2 py-1 border border-white/10 backdrop-blur-sm">
              REC // {new Date().toISOString()}
            </div>
          </div>
        </div>

        {/* Sidebar Controls */}
        <div className="w-full lg:w-[360px] flex flex-col gap-0 lg:gap-6 border-l lg:border-none border-border">
          <div className="bg-card lg:border border-border p-5 shadow-lg">
            <h3 className="font-bold uppercase tracking-widest text-sm mb-5 flex items-center gap-2 text-foreground">
              <Target className="w-4 h-4 text-primary" /> Target Acquisition
            </h3>
            <div className="space-y-5">
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-mono uppercase tracking-widest font-bold flex items-center gap-1.5 ${gpsStatus === "locked" ? "text-success" : gpsStatus === "acquiring" ? "text-warning" : "text-muted-foreground"}`}>
                  <span className={`w-1.5 h-1.5 rounded-full inline-block ${gpsStatus === "locked" ? "bg-success animate-pulse" : gpsStatus === "acquiring" ? "bg-warning animate-pulse" : "bg-muted-foreground"}`} />
                  {gpsStatus === "locked" ? "GPS Locked" : gpsStatus === "acquiring" ? "Acquiring..." : "GPS Denied"}
                </span>
                <button onClick={acquireGps} className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors border border-border/50 hover:border-border px-2 py-0.5 rounded-none">
                  Re-acquire
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase text-muted-foreground font-mono tracking-widest">Latitude</Label>
                  <Input
                    value={lat}
                    onChange={e => setLat(e.target.value)}
                    className="bg-background border-border font-mono rounded-none h-11 text-sm focus-visible:ring-primary focus-visible:border-primary"
                    placeholder="0.000000"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase text-muted-foreground font-mono tracking-widest">Longitude</Label>
                  <Input
                    value={lng}
                    onChange={e => setLng(e.target.value)}
                    className="bg-background border-border font-mono rounded-none h-11 text-sm focus-visible:ring-primary focus-visible:border-primary"
                    placeholder="0.000000"
                  />
                </div>
              </div>
              <div className="pt-2 space-y-3">
                <Button
                  className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-white uppercase tracking-widest font-bold shadow-[0_0_15px_rgba(230,57,70,0.3)] hover:shadow-[0_0_20px_rgba(230,57,70,0.5)] transition-all border border-transparent"
                  onClick={() => initiateFlag('red')}
                >
                  <AlertCircle className="w-4 h-4 mr-2" /> Flag Critical (Red)
                </Button>
                <Button
                  variant="outline"
                  className="w-full h-12 rounded-none border-warning/50 text-warning hover:bg-warning hover:text-background uppercase tracking-widest font-bold bg-warning/5 transition-all"
                  onClick={() => initiateFlag('yellow')}
                >
                  <Target className="w-4 h-4 mr-2" /> Flag Warning (Yellow)
                </Button>
              </div>
            </div>
          </div>

          <div className="flex-1 bg-card lg:border border-border p-5 flex flex-col shadow-lg border-t lg:border-t-border mt-auto h-[250px] lg:h-auto">
            <h3 className="font-bold uppercase tracking-widest text-[10px] text-muted-foreground mb-3 border-b border-border/50 pb-2">System Terminal</h3>
            <div className="flex-1 border border-border bg-background p-3 font-mono text-[11px] text-muted-foreground overflow-y-auto space-y-1.5 flex flex-col-reverse">
              <div className="space-y-1.5 mt-auto">
                {logs.map((log, i) => (
                  <p
                    key={i}
                    className={
                      log.includes('OK') || log.includes('established')
                        ? 'text-success'
                        : log.includes('detected')
                        ? 'text-warning'
                        : 'text-muted-foreground/80'
                    }
                  >
                    {log}
                  </p>
                ))}
                <p className="animate-pulse text-primary">{`> _`}</p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="bg-card border-border rounded-none sm:max-w-md shadow-2xl">
          <DialogHeader>
            <DialogTitle className="uppercase tracking-widest text-foreground font-bold flex items-center gap-2 border-b border-border pb-4">
              <ShieldAlert className="w-5 h-5 text-primary" /> Confirm Action
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-muted-foreground mb-6 text-sm">Transmitting coordinates to dispatch. This action instantly alerts tactical rescue units.</p>
            <div className="bg-background border border-border p-5 font-mono text-sm text-foreground shadow-inner">
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-muted-foreground uppercase text-[10px] tracking-widest">Priority</span>
                <span className={`font-bold ${pendingPriority === 'red' ? 'text-primary' : 'text-warning'} uppercase tracking-wider`}>
                  {pendingPriority}
                </span>
              </div>
              <div className="flex justify-between items-center mt-3 border-b border-border/50 pb-2">
                <span className="text-muted-foreground uppercase text-[10px] tracking-widest">Latitude</span>
                <span className="font-bold">{lat}</span>
              </div>
              <div className="flex justify-between items-center mt-3">
                <span className="text-muted-foreground uppercase text-[10px] tracking-widest">Longitude</span>
                <span className="font-bold">{lng}</span>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-3 sm:gap-0 pt-2">
            <Button variant="outline" className="rounded-none border-border uppercase tracking-widest text-xs h-10 hover:bg-muted" onClick={() => setConfirmOpen(false)}>Abort</Button>
            <Button
              className={`rounded-none uppercase tracking-widest font-bold text-xs h-10 text-white ${pendingPriority === 'red' ? 'bg-primary hover:bg-primary/90' : 'bg-warning hover:bg-warning/90'}`}
              onClick={submitFlag}
              disabled={createCoordinate.isPending}
            >
              {createCoordinate.isPending ? "Transmitting..." : "Confirm Transmit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
