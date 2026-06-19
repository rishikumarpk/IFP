import { useEffect } from "react";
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

function FitBounds({ coordinates }: { coordinates: FlaggedCoordinate[] }) {
  const map = useMap();
  useEffect(() => {
    if (coordinates.length === 0) return;
    const bounds = L.latLngBounds(
      coordinates.map((c) => [c.latitude, c.longitude] as [number, number])
    );
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
  }, [coordinates, map]);
  return null;
}

interface CoordMapProps {
  coordinates: FlaggedCoordinate[];
}

export default function CoordMap({ coordinates }: CoordMapProps) {
  const defaultCenter: [number, number] = [20, 0];

  return (
    <MapContainer
      center={defaultCenter}
      zoom={2}
      style={{ height: "100%", width: "100%", background: "#0a0f1e" }}
      zoomControl={false}
      attributionControl={false}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        subdomains="abcd"
      />
      {coordinates.map((coord) => (
        <Marker
          key={coord.id}
          position={[coord.latitude, coord.longitude]}
          icon={coord.dispatched ? dispatchedIcon : coord.priority === "red" ? redIcon : yellowIcon}
        >
          <Popup className="tactical-popup">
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
      {coordinates.length > 0 && <FitBounds coordinates={coordinates} />}
    </MapContainer>
  );
}
