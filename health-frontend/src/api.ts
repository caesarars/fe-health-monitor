const API_BASE = "http://localhost:4000";

export async function login(username: string, password: string, role: "nurse") {
    const response = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username, password, role})
    });
    if(!response.ok) throw new Error(`login failed ${response.status}`)
    const { token } = await response.json();
    return token as string; 
}

export async function fetchAuditSummary() {
  const r = await fetch(`${API_BASE}/api/audit/summary`);
  if (!r.ok) throw new Error(`Summary failed ${r.status}`);
  return r.json() as Promise<Array<{ userId: string; total: number; avgMs: number }>>;
}