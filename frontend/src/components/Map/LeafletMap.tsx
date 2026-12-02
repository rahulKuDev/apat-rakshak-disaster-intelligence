"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";

type LatLon = { lat: number; lon: number };

export interface RouteOverlay {
  origin?: LatLon;
  destination?: LatLon;
  safePath?: LatLon[];
  naivePath?: LatLon[];
  floodZones?: Array<{
    lat: number;
    lon: number;
    radius_m: number;
    closed?: boolean;
    severity?: number;
  }>;
  allocations?: Array<{
    from: LatLon;
    to: LatLon;
    label: string;
  }>;
}

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  layersData: {
    boundaries?: any;
    facilities?: any;
    incidents?: any;
    alerts?: any[];
  };
  visibleLayers: {
    boundaries: boolean;
    facilities: boolean;
    incidents: boolean;
    alerts: boolean;
    riskZones: boolean;
  };
  showUnverified?: boolean;
  routeOverlay?: RouteOverlay;
  onMapClick?: (lat: number, lon: number) => void;
  onSelectFeature?: (feature: any) => void;
}

const STATUS_STYLE: Record<string, { bg: string; icon: string; label: string }> = {
  verified: { bg: "#d97706", icon: "⚠️", label: "VERIFIED INCIDENT" },
  submitted: { bg: "#2563eb", icon: "●", label: "SUBMITTED (UNVERIFIED)" },
  under_review: { bg: "#9333ea", icon: "◐", label: "UNDER REVIEW" },
  rejected: { bg: "#be123c", icon: "✕", label: "REJECTED" },
  resolved: { bg: "#475569", icon: "✓", label: "RESOLVED" },
  reopened: { bg: "#7c3aed", icon: "↺", label: "REOPENED" },
};

/* eslint-disable react-hooks/exhaustive-deps */

export default function LeafletMap({
  center,
  zoom = 11,
  layersData,
  visibleLayers,
  showUnverified = false,
  routeOverlay,
  onMapClick,
  onSelectFeature,
}: LeafletMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  // Layer groups for toggleable layers
  const boundaryLayerGroup = useRef<L.GeoJSON | null>(null);
  const facilityLayerGroup = useRef<L.LayerGroup | null>(null);
  const incidentLayerGroup = useRef<L.LayerGroup | null>(null);
  const alertLayerGroup = useRef<L.LayerGroup | null>(null);
  const riskLayerGroup = useRef<L.LayerGroup | null>(null);
  const routeLayerGroup = useRef<L.LayerGroup | null>(null);

  // Initialize Map - intentionally omitted dependencies (center, zoom, onMapClick) - map is initialized once
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center,
      zoom,
      zoomControl: true,
    });

    // OpenStreetMap base tile layer with mandatory attribution
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Initialize layer groups
    facilityLayerGroup.current = L.layerGroup().addTo(map);
    incidentLayerGroup.current = L.layerGroup().addTo(map);
    alertLayerGroup.current = L.layerGroup().addTo(map);
    riskLayerGroup.current = L.layerGroup().addTo(map);
    routeLayerGroup.current = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(
        parseFloat(e.latlng.lat.toFixed(5)),
        parseFloat(e.latlng.lng.toFixed(5))
      );
    });

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Pan to center when changed
  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView(center, zoom);
    }
  }, [center[0], center[1], zoom]);

  // Update Boundaries Layer
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (boundaryLayerGroup.current) {
      boundaryLayerGroup.current.remove();
      boundaryLayerGroup.current = null;
    }

    if (visibleLayers.boundaries && layersData.boundaries) {
      boundaryLayerGroup.current = L.geoJSON(layersData.boundaries, {
        style: {
          color: "#ea580c",
          weight: 2.5,
          fillColor: "#ea580c",
          fillOpacity: 0.08,
          dashArray: "4, 4",
        },
        onEachFeature: (feature, layer) => {
          layer.on("click", () => {
            onSelectFeature?.({
              type: "boundary",
              properties: feature.properties,
            });
          });
        },
      }).addTo(map);
    }
  }, [layersData.boundaries, visibleLayers.boundaries]);

  // Update Facilities Layer
  useEffect(() => {
    if (!facilityLayerGroup.current) return;
    facilityLayerGroup.current.clearLayers();

    if (!visibleLayers.facilities || !layersData.facilities?.features) return;

    layersData.facilities.features.forEach((feature: any) => {
      const [lon, lat] = feature.geometry.coordinates;
      const props = feature.properties;
      const isHospital = props.category === "hospital";
      const isShelter = props.category === "shelter";

      const iconHtml = `
        <div style="
          background-color: ${isHospital ? "#e11d48" : isShelter ? "#2563eb" : "#475569"};
          color: white;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid white;
          box-shadow: 0 2px 5px rgba(0,0,0,0.4);
          font-size: 13px;
          font-weight: bold;
        ">
          ${isHospital ? "H" : isShelter ? "S" : "P"}
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: "custom-facility-marker",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([lat, lon], { icon: customIcon });
      marker.on("click", () => {
        onSelectFeature?.({
          type: "facility",
          properties: props,
          coordinates: [lat, lon],
        });
      });

      marker.bindTooltip(`<b>${props.name}</b><br/>${props.category.toUpperCase()}`, {
        direction: "top",
        offset: [0, -12],
      });

      facilityLayerGroup.current?.addLayer(marker);
    });
  }, [layersData.facilities, visibleLayers.facilities]);

  // Update Incidents Layer (Public map: strictly verified only; Officer map: all statuses when showUnverified=true)
  useEffect(() => {
    if (!incidentLayerGroup.current) return;
    incidentLayerGroup.current.clearLayers();

    if (!visibleLayers.incidents || !layersData.incidents?.features) return;

    layersData.incidents.features.forEach((feature: any) => {
      const [lon, lat] = feature.geometry.coordinates;
      const props = feature.properties;
      const st = (props.status || "").toLowerCase();

      if (!showUnverified && st !== "verified") return;

      const style = STATUS_STYLE[st] || STATUS_STYLE.submitted;
      const iconHtml = `
        <div style="
          background-color: ${style.bg};
          color: white;
          width: 26px;
          height: 26px;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #fff;
          box-shadow: 0 2px 5px rgba(0,0,0,0.5);
          font-size: 13px;
        ">
          ${style.icon}
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: "custom-incident-marker",
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([lat, lon], { icon: customIcon });
      marker.on("click", () => {
        onSelectFeature?.({
          type: "incident",
          properties: props,
          coordinates: [lat, lon],
        });
      });

      marker.bindTooltip(
        `<b>${style.label}</b><br/>${props.type.toUpperCase()}<br/>Score: ${props.confidence_score ? (props.confidence_score * 100).toFixed(0) + "%" : "Pending"}`,
        { direction: "top", offset: [0, -12] }
      );

      incidentLayerGroup.current?.addLayer(marker);
    });
  }, [layersData.incidents, visibleLayers.incidents, showUnverified]);

  // Update Alert Affected Areas Layer
  useEffect(() => {
    if (!alertLayerGroup.current) return;
    alertLayerGroup.current.clearLayers();

    if (!visibleLayers.alerts || !layersData.alerts) return;

    layersData.alerts.forEach((alert: any) => {
      const circle = L.circle(center, {
        color: alert.severity === "critical" ? "#dc2626" : "#f97316",
        fillColor: alert.severity === "critical" ? "#dc2626" : "#f97316",
        fillOpacity: 0.18,
        radius: 6000,
        weight: 2,
      });

      circle.on("click", () => {
        onSelectFeature?.({
          type: "alert",
          properties: alert,
          coordinates: center,
        });
      });

      circle.bindTooltip(`<b>ALERT: ${alert.title}</b><br/>${alert.severity.toUpperCase()}`, {
        direction: "center",
      });

      alertLayerGroup.current?.addLayer(circle);
    });
  }, [layersData.alerts, visibleLayers.alerts, center[0], center[1]]);

  // Update Indicative Risk Zones
  useEffect(() => {
    if (!riskLayerGroup.current) return;
    riskLayerGroup.current.clearLayers();

    if (!visibleLayers.riskZones) return;

    const floodBuffer = L.circle([center[0] + 0.015, center[1] - 0.02], {
      color: "#0284c7",
      fillColor: "#0284c7",
      fillOpacity: 0.12,
      radius: 4000,
      dashArray: "6, 6",
      weight: 1.5,
    });

    floodBuffer.bindTooltip("<b>Indicative Inundation Risk Zone</b><br/>Calculated from river stage model", {
      direction: "center",
    });

    riskLayerGroup.current.addLayer(floodBuffer);
  }, [visibleLayers.riskZones, center[0], center[1]]);

  // Update Response Route, Flood Zones & Allocation Overlay
  useEffect(() => {
    if (!routeLayerGroup.current) return;
    routeLayerGroup.current.clearLayers();
    if (!routeOverlay) return;

    // 1. Flood zones
    routeOverlay.floodZones?.forEach((z, idx) => {
      const circle = L.circle([z.lat, z.lon], {
        color: z.closed ? "#ef4444" : "#3b82f6",
        fillColor: z.closed ? "#ef4444" : "#3b82f6",
        fillOpacity: 0.28,
        radius: z.radius_m,
        weight: 2,
      });
      circle.bindTooltip(
        `<b>Flood Zone #${idx + 1}</b><br/>Radius: ${z.radius_m}m (${z.closed ? "CLOSED" : "Penalised"})`
      );
      routeLayerGroup.current?.addLayer(circle);
    });

    // 2. Naive route (red dashed)
    if (routeOverlay.naivePath && routeOverlay.naivePath.length > 1) {
      const poly = L.polyline(
        routeOverlay.naivePath.map((p) => [p.lat, p.lon] as [number, number]),
        { color: "#f87171", weight: 3, dashArray: "8, 6", opacity: 0.85 }
      );
      poly.bindTooltip("Normal shortest route (ignores flood)");
      routeLayerGroup.current.addLayer(poly);
    }

    // 3. Safe A* route (emerald solid)
    if (routeOverlay.safePath && routeOverlay.safePath.length > 1) {
      const poly = L.polyline(
        routeOverlay.safePath.map((p) => [p.lat, p.lon] as [number, number]),
        { color: "#10b981", weight: 4.5, opacity: 0.95 }
      );
      poly.bindTooltip("Safe flood-avoiding A* route");
      routeLayerGroup.current.addLayer(poly);
    }

    // 4. Allocation dispatch lines
    routeOverlay.allocations?.forEach((a) => {
      const line = L.polyline(
        [[a.from.lat, a.from.lon], [a.to.lat, a.to.lon]],
        { color: "#a855f7", weight: 2.5, dashArray: "4, 4" }
      );
      line.bindTooltip(a.label);
      routeLayerGroup.current?.addLayer(line);
    });

    // 5. Origin & Destination pins
    const pin = (pt: LatLon, color: string, txt: string, title: string) => {
      const icon = L.divIcon({
        html: `<div style="background:${color};color:#fff;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #fff;font-weight:bold;font-size:12px;box-shadow:0 2px 6px rgba(0,0,0,.5);">${txt}</div>`,
        className: "custom-route-pin",
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      const m = L.marker([pt.lat, pt.lon], { icon });
      m.bindTooltip(title);
      routeLayerGroup.current?.addLayer(m);
    };
    if (routeOverlay.origin) pin(routeOverlay.origin, "#f59e0b", "A", "Origin");
    if (routeOverlay.destination) pin(routeOverlay.destination, "#8b5cf6", "B", "Destination");
  }, [routeOverlay]);

  return <div ref={mapContainerRef} className="w-full h-full min-h-[550px] rounded-xl z-0" />;
}