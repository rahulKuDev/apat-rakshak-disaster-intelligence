/**
 * API client for the Disaster Intelligence backend.
 */
import type { State, District } from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const API_WS_BASE = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";
const TOKEN_KEY = "cap_access_token";

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const u = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") u.append(k, String(v));
  });
  const s = u.toString();
  return s ? `?${s}` : "";
}

class ApiClient {
  getToken(): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setToken(token: string | null): void {
    if (typeof window === "undefined") return;
    try {
      if (token) window.localStorage.setItem(TOKEN_KEY, token);
      else window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable */
    }
  }

  private async request<T = any>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
    if (init.body && !isForm && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    const token = this.getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        if (typeof body.detail === "string") detail = body.detail;
        else if (Array.isArray(body.detail)) detail = body.detail.map((d: any) => d.msg).join("; ");
        else if (body.error && typeof body.error.message === "string") detail = body.error.message;
      } catch {
        /* non-JSON error body */
      }
      throw new Error(detail);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  private post<T = any>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
  }

  // ---- auth ----
  async login(email: string, password: string) {
    const res = await this.post("/auth/login", { email, password });
    this.setToken(res.access_token);
    return { ...res, email };
  }
  getMe() { return this.request("/auth/me"); }
  register(data: { email: string; full_name: string; password: string }) {
    return this.post("/auth/register", data);
  }

  // ---- locations ----
  getStates(): Promise<State[]> { return this.request<State[]>("/locations/states"); }
  getDistricts(stateId?: number): Promise<District[]> { return this.request<District[]>(`/locations/districts${qs({ state_id: stateId })}`); }
  resolveDistrict(latitude: number, longitude: number) { return this.post("/locations/resolve", { latitude, longitude }); }

  // ---- public views ----
  getDistrictOverview(districtId: number) { return this.request(`/overview${qs({ district_id: districtId })}`); }
  getMapLayers(districtId?: number) { return this.request(`/map/layers${qs({ district_id: districtId })}`); }
  getActiveAlerts(districtId?: number) { return this.request(`/alerts${qs({ district_id: districtId, status: "active" })}`); }
  getAwareness(hazard: string, stage: string, language: string) {
    return this.request(`/awareness${qs({ hazard, stage, language })}`);
  }

  // ---- reports ----
  submitReport(data: { type: string; description: string; latitude: number; longitude: number }) {
    return this.post("/reports", data);
  }
  uploadReportMedia(reportId: number, file: File) {
    const form = new FormData();
    form.append("file", file);
    return this.request(`/reports/${reportId}/media`, { method: "POST", body: form });
  }
  getMyReports() { return this.request("/reports/my"); }

  // ---- notifications ----
  subscribePush(data: { endpoint: string; district_id?: number; p256dh?: string; auth?: string }) {
    return this.post("/notifications/subscribe", data);
  }

  // ---- officer ----
  getOfficerMetrics() { return this.request("/officer/metrics"); }
  getOfficerQueue(status?: string, hazard?: string) {
    return this.request(`/officer/reports${qs({ status, hazard })}`);
  }
  getReportDetail(id: number) { return this.request(`/officer/reports/${id}/detail`); }
  assignReport(id: number) { return this.post(`/officer/reports/${id}/assign`); }
  reviewReport(id: number, decision: string, notes?: string) {
    return this.post(`/officer/reports/${id}/review`, { decision, notes });
  }
  reopenReport(id: number, notes: string) { return this.post(`/officer/reports/${id}/reopen`, { notes }); }
  getOperationalIncidents(status?: string) { return this.request(`/officer/operational-incidents${qs({ status })}`); }
  getAuditEvents(action?: string, actor?: string, limit?: number) {
    return this.request(`/audit/events${qs({ action, actor, limit })}`);
  }
  createAlert(data: Record<string, any>) {
    const { as_draft, ...body } = data;
    return this.post(as_draft ? "/alerts/draft" : "/alerts", body);
  }

  // ---- intelligence ----
  getDistrictRisk(districtId: number) { return this.request(`/intelligence/risk/district/${districtId}`); }
  getMLBenchmark() { return this.request("/intelligence/ml/benchmark"); }
  getDuplicateClusters(districtId?: number) { return this.post("/intelligence/duplicates/cluster", { district_id: districtId }); }
  evaluateReportConfidence(data: Record<string, any>) { return this.post("/intelligence/confidence/evaluate", data); }

  // ---- integrations ----
  getIntegrationSources() { return this.request("/integrations/sources"); }
  syncIntegrations(sourceName?: string) { return this.post(`/integrations/sync${qs({ source_name: sourceName })}`); }

  // ---- response planning (v1.1) ----
  getFacilities(districtId: number) { return this.request(`/locations/facilities${qs({ district_id: districtId })}`); }
  planRoute(data: Record<string, any>) { return this.post("/response/route", data); }
  evacuateToShelter(data: Record<string, any>) { return this.post("/response/evacuate", data); }
  estimateImpact(data: Record<string, any>) { return this.post("/response/impact", data); }
  allocateResources(data: Record<string, any>) { return this.post("/response/allocate", data); }
  runWhatIf(data: Record<string, any>) { return this.post("/response/what-if", data); }

  // ---- WebSocket Real-time Updates ----
  /**
   * Create a WebSocket connection for real-time updates
   * @param districtId - District to subscribe to
   * @param clientId - Optional unique client identifier
   * @param onMessage - Callback for received messages
   * @param onConnect - Callback when connection is established
   * @param onDisconnect - Callback when connection is lost
   */
  createWebSocketConnection(
    districtId: number,
    clientId: string | undefined,
    onMessage: (message: any) => void,
    onConnect?: () => void,
    onDisconnect?: () => void
  ): WebSocket {
    const wsUrl = `${API_WS_BASE}/ws/alerts/${districtId}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log(`WebSocket connected to ${wsUrl}`);
      // Send ping to verify connection
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "ping" }));
      }
      onConnect?.();
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        onMessage(message);
      } catch (e) {
        console.error("Failed to parse WebSocket message:", e);
      }
    };

    ws.onclose = (event) => {
      console.log("WebSocket closed:", event.reason);
      onDisconnect?.();
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    return ws;
  }

  /**
   * Check WebSocket connection status for a district
   */
  getWebSocketStatus(districtId: number) {
    return this.request(`/ws/status?district_id=${districtId}`);
  }
}

export const api = new ApiClient();
