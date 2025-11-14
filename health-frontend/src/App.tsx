import { useMemo, useRef, useState } from "react";
import { fetchAuditSummary, login } from "./api";
import "./index.css";
import { openSocket } from "./socket";
import type { AlertEvent, Vital } from "./types";

type ConnState = { id?: string; error?: string; token?: string };

function statusOf(v: Vital): "ok" | "warn" | "crit" {
  if (v.hr > 120 || v.temp >= 39 || v.spo2 < 92) return "crit";
  if (v.hr > 100 || (v.temp >= 38 && v.temp < 39) || (v.spo2 >= 92 && v.spo2 < 95)) return "warn";
  return "ok";
}

export default function App() {
  const [conn, setConn] = useState<ConnState>({});
  const [username, setUsername] = useState("nurse1");
  const [password, setPassword] = useState("secret");
  const [role, setRole] = useState<"nurse" | "admin">("nurse");

  const [vitals, setVitals] = useState<Vital[]>([]);
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [summary, setSummary] = useState<{ userId: string; total: number; avgMs: number }[]>([]);

  const socketRef = useRef<ReturnType<typeof openSocket> | null>(null);

  // login + connect
  const handleConnect = async () => {
    try {
      const token = await login(username, password, role);
      setConn({ token });
      const opened = openSocket(token, {
        onConnect: (id) => setConn((c) => ({ ...c, id, error: undefined })),
        onConnectError: (msg) => setConn((c) => ({ ...c, error: msg })),
        onVitals: setVitals,
        onAlert: (evt) => setAlerts((a) => [evt, ...a].slice(0, 100)),
        onAckOk: () => loadSummary(),
        onAckErr: (e) => console.warn("ack error", e),
      });
      socketRef.current = opened;
      await loadSummary();
    } catch (e: any) {
      setConn((c) => ({ ...c, error: e?.message || String(e) }));
    }
  };

  const loadSummary = async () => {
    try {
      const s = await fetchAuditSummary();
      setSummary(s);
    } catch (e) {
      // ignore
    }
  };

  const grouped = useMemo(() => {
    const counts = { ok: 0, warn: 0, crit: 0 };
    for (const v of vitals) counts[statusOf(v)]++;
    return counts;
  }, [vitals]);

  const handleAck = (evt: AlertEvent) => {
    socketRef.current?.ackAlert(evt);
  };

  return (
    <div className="app">
      <div className="topbar">
        <h1>Realtime Health Monitor</h1>
        <div className="row">
          <div>
            <label>Username</label>
            <input value={username} onChange={e=>setUsername(e.target.value)} />
          </div>
          <div>
            <label>Password</label>
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)} />
          </div>
          <div>
            <label>Role</label>
            <select value={role} onChange={(e)=>setRole(e.target.value as any)}>
              <option value="nurse">nurse</option>
              <option value="admin">admin</option>
            </select>
          </div>
          <button onClick={handleConnect}>Connect</button>
        </div>
      </div>

      <div className="card">
        <div className="kpi">
          <div className="chip">Socket: {conn.id ? `connected (${conn.id.slice(0,6)}…)` : "disconnected"}</div>
          <div className="chip">Patients: {vitals.length}</div>
          <div className="chip">Stable: {grouped.ok}</div>
          <div className="chip">Warning: {grouped.warn}</div>
          <div className="chip">Critical: {grouped.crit}</div>
        </div>
        {conn.error && <p style={{color:"#ff7788", marginTop: 8}}>connect_error: {conn.error}</p>}
      </div>

      <div className="grid" style={{gridTemplateColumns: "2fr 1fr"}}>
        {/* Vitals table */}
        <div className="card">
          <h2 style={{marginTop:0}}>Vitals</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>HR</th>
                <th>Temp</th>
                <th>SpO₂</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {vitals.map(v => {
                const s = statusOf(v);
                return (
                  <tr key={v.id}>
                    <td>{v.name}</td>
                    <td>{v.hr} bpm</td>
                    <td>{v.temp.toFixed(1)} °C</td>
                    <td>{v.spo2} %</td>
                    <td>
                      <span className={`badge ${s === "ok" ? "ok" : s === "warn" ? "warn" : "crit"}`}>
                        {s === "ok" ? "stable" : s}
                      </span>
                    </td>
                    <td><small>{new Date(v.ts).toLocaleTimeString()}</small></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Alerts panel */}
        <div className="card">
          <h2 style={{marginTop:0}}>Alerts</h2>
          {alerts.length === 0 && <small>No alerts yet.</small>}
          {alerts.map((a, idx) => (
            <div key={idx} className="alertItem">
              <div>
                <div><b>{a.name}</b> → <span className={`badge ${a.to==="critical"?"crit":"warn"}`}>{a.to}</span></div>
                <small>{new Date(a.ts).toLocaleTimeString()}</small>
              </div>
              <button onClick={()=>handleAck(a)}>Acknowledge</button>
            </div>
          ))}
          <hr className="sep" />
          <h3 style={{margin:"8px 0"}}>ACK Summary</h3>
          {summary.length === 0 ? <small>No data</small> : (
            <table className="table">
              <thead><tr><th>User</th><th>Total</th><th>Avg Response (ms)</th></tr></thead>
              <tbody>
                {summary.map((s,i)=>(
                  <tr key={i}>
                    <td>{s.userId}</td>
                    <td>{s.total}</td>
                    <td>{s.avgMs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
