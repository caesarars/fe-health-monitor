export type Vital = {
  id: string;
  name: string;
  hr: number;
  temp: number;
  spo2: number;
  ts: number;
};

export type AlertEvent = {
  id: string;      // patientId
  name: string;
  to: "stable" | "warning" | "critical";
  ts: number;      // alert timestamp (server)
};
