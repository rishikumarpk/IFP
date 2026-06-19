import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { FlaggedCoordinate } from "@workspace/api-client-react";

const redIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#e63946;border:2px solid #ff6b6b;box-shadow:0 0 8px rgba(230,57,70,0.8);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

const yellowIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#f4a261;border:2px solid #ffd166;box-shadow:0 0 8px rgba(244,162,97,0.8);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

const dispatchedIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#2a9d8f;border:2px solid #4ecdc4;box-shadow:0 0 8px rgba(42,157,143,0.8);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

const deviceIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
    <div style="width:10px;height:10px;border-radius:50%;background:#60a5fa;border:2px solid #fff;box-shadow:0 0 10px rgba(96,165,250,0.9);z-index:1;"></div>
    <div style="position:absolute;width:20px;height:20px;border-radius:50%;background:rgba(96,165,250,0.25);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></div>
  </div>
  <style>@keyframes ping{0%{transform:scale(1);opacity:.8}75%,100%{transform:scale(2);opacity:0}}</style>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

interface MapControllerProps {
  devicePos: [number, number] | null;
  coordinates: FlaggedCoordinate[];
}

function MapController({ devicePos, coordinates }: MapControllerProps) {
  const map = useMap();

  useEffect(() => {
    const points: [number, number][] = [
      ...(devicePos ? [devicePos] : []),
      ...coordinates.map((c) => [c.latitude, c.longitude] as [number, number]),
    ];

    if (points.length === 0) return;

    if (points.length === 1) {
      map.setView(points[0], 13, { animate: true });
      return;
    }

    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14, animate: true });
  }, [devicePos, coordinates, map]);

  return null;
}

interface CoordMapProps {
  coordinates: FlaggedCoordinate[];
}

export default function CoordMap({ coordinates }: CoordMapProps) {
  const [devicePos, setDevicePos] = useState<[number, number] | null>(null);
  const [geoStatus, setGeoStatus] = useState<"pending" | "ok" | "denied">("pending");

  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoStatus("denied");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDevicePos([pos.coords.latitude, pos.coords.longitude]);
        setGeoStatus("ok");
      },
      () => setGeoStatus("denied"),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  const defaultCenter: [number, number] = [20, 0];
  const initialCenter = devicePos ?? defaultCenter;
  const initialZoom = devicePos ? 13 : 2;

  return (
    <div style={{ height: "100%", width: "100%", position: "relative" }}>
      <MapContainer
        center={initialCenter}
        zoom={initialZoom}
        style={{ height: "100%", width: "100%", background: "#0a0f1e" }}
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          subdomains="abcd"
        />

        <MapController devicePos={devicePos} coordinates={coordinates} />

        {devicePos && (
          <Marker position={devicePos} icon={deviceIcon}>
            <Popup>
              <div style={{ fontFamily: "monospace", fontSize: "11px", color: "#e2e8f0", background: "#0d1526", padding: "6px", minWidth: "140px" }}>
                <div style={{ color: "#60a5fa", fontWeight: "bold", textTransform: "uppercase", marginBottom: "4px", letterSpacing: "0.1em" }}>⬤ Operator Position</div>
                <div style={{ color: "#64748b" }}>{devicePos[0].toFixed(5)}, {devicePos[1].toFixed(5)}</div>
              </div>
            </Popup>
          </Marker>
        )}

        {coordinates.map((coord) => (
          <Marker
            key={coord.id}
            position={[coord.latitude, coord.longitude]}
            icon={coord.dispatched ? dispatchedIcon : coord.priority === "red" ? redIcon : yellowIcon}
          >
            <Popup>
              <div style={{ fontFamily: "monospace", fontSize: "11px", color: "#e2e8f0", background: "#0d1526", padding: "6px", minWidth: "160px" }}>
                <div style={{ color: coord.priority === "red" ? "#e63946" : "#f4a261", fontWeight: "bold", textTransform: "uppercase", marginBottom: "4px", letterSpacing: "0.1em" }}>
                  {coord.priority === "red" ? "⬤ Critical" : "⬤ Warning"}
                </div>
                {coord.streamLabel && <div style={{ color: "#94a3b8", marginBottom: "2px" }}>{coord.streamLabel}</div>}
                <div style={{ color: "#64748b" }}>{coord.latitude.toFixed(5)}, {coord.longitude.toFixed(5)}</div>
                {coord.dispatched && <div style={{ color: "#2a9d8f", marginTop: "4px", fontWeight: "bold" }}>● EN ROUTE</div>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {geoStatus === "pending" && (
        <div style={{ position: "absolute", bottom: 6, left: 6, zIndex: 1000, background: "rgba(13,21,38,0.85)", border: "1px solid rgba(96,165,250,0.3)", padding: "3px 7px", fontSize: "10px", fontFamily: "monospace", color: "#60a5fa", letterSpacing: "0.05em" }}>
          ACQUIRING POSITION...
        </div>
      )}
      {geoStatus === "denied" && (
        <div style={{ position: "absolute", bottom: 6, left: 6, zIndex: 1000, background: "rgba(13,21,38,0.85)", border: "1px solid rgba(100,116,139,0.3)", padding: "3px 7px", fontSize: "10px", fontFamily: "monospace", color: "#64748b", letterSpacing: "0.05em" }}>
          LOCATION UNAVAILABLE
        </div>
      )}
    </div>
  );
}
