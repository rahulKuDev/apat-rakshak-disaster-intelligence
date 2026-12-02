"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Route as RouteIcon,
  Users,
  Building2,
  CloudRain,
  Loader2,
  AlertTriangle,
  ShieldCheck,
  Crosshair,
  RefreshCw,
} from "lucide-react";
import { api } from "@/lib/api";
import type { District } from "@/types";
import type { RouteOverlay } from "@/components/Map/LeafletMap";

type LatLon = { lat: number; lon: number };
type ClickMode = "zone" | "origin" | "dest";

const LeafletMap = dynamic(() => import("@/components/Map/LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[460px] bg-slate-900 flex items-center justify-center rounded-xl border border-slate-800">
      <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
    </div>
  ),
});

const DEMO = {
  origin: { lat: 19.03, lon: 72.8 },
  destination: { lat: 19.03, lon: 72.86 },
  zone: { lat: 19.03, lon: 72.83, radius_m: 700 },
};

const ALLOC_DEMO = {
  resources: [
    { id: "AMB-1", type: "ambulance", lat: 19.10, lon: 72.84 },
    { id: "AMB-2", type: "ambulance", lat: 19.15, lon: 72.90 },
    { id: "BOAT-1", type: "boat", lat: 19.05, lon: 72.82 },
  ],
  zones: [
    { id: "Z-A", name: "Andheri subway", lat: 19.12, lon: 72.85, risk: 0.9, demand: 2 },
    { id: "Z-B", name: "Kurla low-lying", lat: 19.07, lon: 72.88, risk: 0.6, demand: 1 },
    { id: "Z-C", name: "Borivali", lat: 19.23, lon: 72.86, risk: 0.2, demand: 1 },
  ],
};

const card = "rounded-xl border border-slate-700 bg-slate-800/60 p-4";
const input = "w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm text-slate-100";
const btn = "inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50";

export default function ResponsePlannerPage() {
  const [districts, setDistricts] = useState<District[]>([]);
  const [districtId, setDistrictId] = useState(2);
  const [mapLayers, setMapLayers] = useState<any>({});
  const [clickMode, setClickMode] = useState<ClickMode>("zone");

  const [zone, setZone] = useState(DEMO.zone);
  const [closed, setClosed] = useState(true);
  const [origin, setOrigin] = useState<LatLon>(DEMO.origin);
  const [dest, setDest] = useState<LatLon>(DEMO.destination);

  const [route, setRoute] = useState<any>(null);
  const [evacResult, setEvacResult] = useState<any>(null);
  const [impact, setImpact] = useState<any>(null);
  const [whatIf, setWhatIf] = useState<any>(null);
  const [alloc, setAlloc] = useState<any>(null);

  const [mult, setMult] = useState(1.5);
  const [rain1h, setRain1h] = useState(18);
  const [rain24h, setRain24h] = useState(60);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getDistricts().then(setDistricts).catch(() => {});
  }, []);

  useEffect(() => {
    api.getMapLayers(districtId).then((layers) => {
      setMapLayers({
        boundaries: layers.boundaries,
        facilities: layers.facilities,
        incidents: layers.incidents,
      });
    }).catch(() => {});
  }, [districtId]);

  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name); setError(null);
    try { await fn(); } catch (e: any) { setError(e.message || "Request failed"); } finally { setBusy(null); }
  };

  const zones = useMemo(() => [{ ...zone, closed }], [zone, closed]);

  const num = (v: string) => (v === "" || Number.isNaN(Number(v)) ? 0 : Number(v));

  const selectedDistrict = districts.find((d) => d.id === districtId);
  const mapCenter: [number, number] = selectedDistrict
    ? [selectedDistrict.center_lat, selectedDistrict.center_lon]
    : [zone.lat, zone.lon];

  const handleMapClick = (lat: number, lon: number) => {
    if (clickMode === "origin") setOrigin({ lat, lon });
    else if (clickMode === "dest") setDest({ lat, lon });
    else setZone((prev) => ({ ...prev, lat, lon }));
  };

  const activeRoute = evacResult?.found ? evacResult : route;
  const routeOverlay: RouteOverlay = useMemo(() => {
    const allocLines = (alloc?.assignments || []).map((a: any) => {
      const r = ALLOC_DEMO.resources.find((x) => x.id === a.resource_id);
      const z = ALLOC_DEMO.zones.find((x) => x.id === a.zone_id);
      if (!r || !z) return null;
      return { from: { lat: r.lat, lon: r.lon }, to: { lat: z.lat, lon: z.lon }, label: `${a.resource_id} → ${a.zone_name}` };
    }).filter(Boolean);

    return {
      origin,
      destination: evacResult?.target_facility
        ? { lat: evacResult.target_facility.latitude, lon: evacResult.target_facility.longitude }
        : dest,
      safePath: activeRoute?.found ? activeRoute.path : undefined,
      naivePath: activeRoute?.found ? activeRoute.naive_path : undefined,
      floodZones: zones,
      allocations: allocLines,
    };
  }, [origin, dest, activeRoute, evacResult, zones, alloc]);

  return (
    <div className="space-y-6 p-4 text-slate-100">
      <header>
        <h1 className="text-2xl font-bold">Response Planner</h1>
        <p className="text-sm text-slate-400">
          Interactive decision support for officers: flood-aware A* routing, nearest safe shelter evacuation,
          facility impact, Hungarian resource allocation, and what-if simulation. Indicative only, not an official warning.
        </p>
      </header>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-red-700 bg-red-900/40 p-3 text-sm text-red-200">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Interactive Leaflet GIS Canvas */}
      <section className={card}>
        <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <Crosshair className="h-4 w-4 text-emerald-400" /> Interactive Tactical Map (click map to place)
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(["zone", "origin", "dest"] as ClickMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setClickMode(m)}
                className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                  clickMode === m
                    ? "border-emerald-500 bg-emerald-950 text-emerald-300"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {m === "zone" ? "Click: Flood Zone" : m === "origin" ? "Click: Origin (A)" : "Click: Destination (B)"}
              </button>
            ))}
          </div>
        </div>
        <div className="h-[460px] overflow-hidden rounded-xl border border-slate-700">
          <LeafletMap
            center={mapCenter}
            zoom={12}
            layersData={mapLayers}
            visibleLayers={{ boundaries: true, facilities: true, incidents: false, alerts: false, riskZones: false }}
            routeOverlay={routeOverlay}
            onMapClick={handleMapClick}
          />
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Green line = flood-avoiding A* route | Red dashed = normal shortest route | Circles = flood zones | Purple dashed = resource dispatch | S/H = shelters &amp; hospitals.
        </p>
      </section>

      <section className={card}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><CloudRain className="h-4 w-4" /> Flood zone &amp; District (shared by all tools)</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <label className="text-xs">District
            {districts.length > 0 ? (
              <select
                aria-label="District"
                className={input}
                value={districtId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setDistrictId(id);
                  const d = districts.find((x) => x.id === id);
                  if (d) {
                    setOrigin({ lat: Number((d.center_lat - 0.02).toFixed(4)), lon: Number((d.center_lon - 0.03).toFixed(4)) });
                    setDest({ lat: Number((d.center_lat + 0.02).toFixed(4)), lon: Number((d.center_lon + 0.03).toFixed(4)) });
                    setZone((z) => ({ ...z, lat: Number(d.center_lat.toFixed(4)), lon: Number(d.center_lon.toFixed(4)) }));
                  }
                }}
              >
                {districts.map((d) => <option key={d.id} value={d.id}>{d.name} (#{d.id})</option>)}
              </select>
            ) : (
              <input className={input} type="number" value={districtId} onChange={(e) => setDistrictId(num(e.target.value))} />
            )}
          </label>
          <label className="text-xs">Zone lat<input className={input} type="number" step="0.001" value={zone.lat} onChange={(e) => setZone({ ...zone, lat: num(e.target.value) })} /></label>
          <label className="text-xs">Zone lon<input className={input} type="number" step="0.001" value={zone.lon} onChange={(e) => setZone({ ...zone, lon: num(e.target.value) })} /></label>
          <label className="text-xs">Radius (m)<input className={input} type="number" value={zone.radius_m} onChange={(e) => setZone({ ...zone, radius_m: Math.max(1, num(e.target.value)) })} /></label>
          <label className="flex items-end gap-2 text-xs"><input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} /> Roads closed</label>
        </div>
      </section>

      <section className={card}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><RouteIcon className="h-4 w-4" /> Flood-aware route &amp; Evacuation</h2>
        <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="text-xs">Origin lat<input className={input} type="number" step="0.001" value={origin.lat} onChange={(e) => setOrigin({ ...origin, lat: num(e.target.value) })} /></label>
          <label className="text-xs">Origin lon<input className={input} type="number" step="0.001" value={origin.lon} onChange={(e) => setOrigin({ ...origin, lon: num(e.target.value) })} /></label>
          <label className="text-xs">Dest lat<input className={input} type="number" step="0.001" value={dest.lat} onChange={(e) => setDest({ ...dest, lat: num(e.target.value) })} /></label>
          <label className="text-xs">Dest lon<input className={input} type="number" step="0.001" value={dest.lon} onChange={(e) => setDest({ ...dest, lon: num(e.target.value) })} /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btn} disabled={busy === "route"} onClick={() => run("route", async () => {
            setEvacResult(null);
            setRoute(await api.planRoute({ origin, destination: dest, flood_zones: zones }));
          })}>{busy === "route" && <Loader2 className="h-4 w-4 animate-spin" />} Plan route (A to B)</button>

          <button
            className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            disabled={busy === "evac"}
            onClick={() => run("evac", async () => {
              setRoute(null);
              setEvacResult(await api.evacuateToShelter({ district_id: districtId, origin, category: "shelter", flood_zones: zones }));
            })}
          >
            {busy === "evac" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Evacuate to Safest Shelter
          </button>
        </div>

        {activeRoute && (
          <div className="mt-4 space-y-1 text-sm bg-slate-900/70 p-3 rounded-lg border border-slate-700">
            {activeRoute.found ? (
              <>
                {activeRoute.target_facility && (
                  <p className="text-emerald-300 font-semibold">
                    Target Safe Facility: {activeRoute.target_facility.name} ({activeRoute.target_facility.category}, capacity {activeRoute.target_facility.capacity ?? "N/A"})
                  </p>
                )}
                <p><span className="text-emerald-400">Safe route:</span> {(activeRoute.distance_m / 1000).toFixed(2)} km, ~{activeRoute.estimated_minutes} min</p>
                <p>Flooded segments on safe route: <b>{activeRoute.flooded_segments_on_route}</b></p>
                <p className={activeRoute.naive_route_enters_flood ? "text-red-300" : "text-slate-300"}>
                  Normal shortest route {activeRoute.naive_route_enters_flood ? "ENTERS the flood zone" : "avoids the flood zone"} ({activeRoute.naive_route_flooded_segments} flooded segments)
                </p>
                <p>Detour vs shortest: {activeRoute.detour_m} m</p>
                <p className="text-xs text-slate-400">{activeRoute.method}. Road data: {activeRoute.road_data}.</p>
              </>
            ) : (
              <p className="text-red-300">{activeRoute.reason}</p>
            )}
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Building2 className="h-4 w-4" /> Impact on facilities</h2>
        <button className={btn} disabled={busy === "impact"} onClick={() => run("impact", async () => {
          setImpact(await api.estimateImpact({ district_id: districtId, flood_zones: zones }));
        })}>{busy === "impact" && <Loader2 className="h-4 w-4 animate-spin" />} Estimate impact</button>
        {impact && (
          <div className="mt-3 text-sm">
            <p>{impact.facilities_exposed} of {impact.facilities_total} facilities exposed. Usable shelter capacity: <b>{impact.usable_shelter_capacity}</b></p>
            <ul className="mt-2 list-disc pl-5">
              {impact.exposed.map((f: any) => <li key={f.name}>{f.name} <span className="text-slate-400">({f.category})</span></li>)}
            </ul>
            <p className="mt-2 text-xs text-slate-400">{impact.population_note}</p>
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><CloudRain className="h-4 w-4" /> What-if simulation</h2>
        <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="text-xs">Rain 1h (mm)<input className={input} type="number" value={rain1h} onChange={(e) => setRain1h(num(e.target.value))} /></label>
          <label className="text-xs">Rain 24h (mm)<input className={input} type="number" value={rain24h} onChange={(e) => setRain24h(num(e.target.value))} /></label>
          <label className="col-span-2 text-xs">Rainfall multiplier: <b>x{mult.toFixed(1)}</b>
            <input className="w-full" type="range" min={0.5} max={3} step={0.1} value={mult} onChange={(e) => setMult(Number(e.target.value))} /></label>
        </div>
        <button className={btn} disabled={busy === "whatif"} onClick={() => run("whatif", async () => {
          setWhatIf(await api.runWhatIf({ district_id: districtId, rainfall_1h_mm: rain1h, rainfall_24h_mm: rain24h,
            rainfall_multiplier: mult, flood_zones: zones }));
        })}>{busy === "whatif" && <Loader2 className="h-4 w-4 animate-spin" />} Run scenario</button>
        {whatIf && (
          <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
            <div className="rounded-md bg-slate-900 p-3"><p className="text-xs text-slate-400">Baseline</p>
              <p>Risk: <b>{whatIf.baseline.risk_level}</b></p><p>Facilities exposed: {whatIf.baseline.facilities_exposed}</p>
              <p>Usable shelter capacity: {whatIf.baseline.usable_shelter_capacity}</p></div>
            <div className="rounded-md bg-slate-900 p-3"><p className="text-xs text-slate-400">Projected (x{mult.toFixed(1)} rain)</p>
              <p>Risk: <b>{whatIf.projected.risk_level}</b> <span className="text-xs text-slate-400">({whatIf.projected.risk_basis})</span></p>
              <p>Facilities exposed: {whatIf.projected.facilities_exposed} (+{whatIf.delta.additional_facilities_exposed})</p>
              <p>Usable shelter capacity: {whatIf.projected.usable_shelter_capacity}</p></div>
            <p className="col-span-full text-xs text-slate-400">{whatIf.disclaimer}</p>
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Users className="h-4 w-4" /> Resource allocation (demo data)</h2>
        <button className={btn} disabled={busy === "alloc"} onClick={() => run("alloc", async () => {
          setAlloc(await api.allocateResources(ALLOC_DEMO));
        })}>{busy === "alloc" && <Loader2 className="h-4 w-4 animate-spin" />} Allocate 3 units to 3 zones</button>
        {alloc && (
          <div className="mt-3 text-sm">
            <p>Coverage: <b>{Math.round(alloc.coverage * 100)}%</b> | total distance {alloc.total_distance_km} km</p>
            <table className="mt-2 w-full text-left text-xs">
              <thead className="text-slate-400"><tr><th>Unit</th><th>Zone</th><th>Risk</th><th>Distance</th></tr></thead>
              <tbody>{alloc.assignments.map((a: any) => (
                <tr key={a.resource_id}><td>{a.resource_id}</td><td>{a.zone_name}</td><td>{a.zone_risk}</td><td>{a.distance_km} km</td></tr>))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-slate-400">Unmet demand: {Object.entries(alloc.unmet_demand).map(([k, v]) => `${k}: ${v}`).join(", ")}</p>
          </div>
        )}
      </section>
    </div>
  );
}
