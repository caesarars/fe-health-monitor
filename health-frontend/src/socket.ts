import { io, Socket } from 'socket.io-client';
import type { AlertEvent, Vital } from './types';

export type Handlers = {
    onConnect? : (id: string | undefined) => void;
    onConnectError? : (msg: string) => void;
    onVitals? : (vitals: Vital[]) => void;
    onAlert? : (evt: AlertEvent) => void;
    onAckOk? : (payload: any) => void;
    onAckErr? : (err : any) => void;
}


export function openSocket(token: string, handlers: Handlers) {
  const socket: Socket = io("http://localhost:4000", {
    transports: ["websocket"],
    auth: { token }
  });

  socket.on("connect", () => handlers.onConnect?.(socket.id));
  socket.on("connect_error", (e: any) => handlers.onConnectError?.(e?.message || 'connect_error'))

  socket.on('vitals:update', (data: Vital[]) => handlers.onVitals?.(data))
  socket.on('alert:new', (evt: AlertEvent) => handlers.onAlert?.(evt))

  socket.on('ack:ok', (m) => handlers.onAckOk?.(m));
  socket.on('ack:error', (e) => handlers.onAckErr?.(e))

  function ackAlert(evt: AlertEvent) {
    socket.emit('alert:ack' , {id: evt.id, alertTs: evt.ts})
  }

  return {socket, ackAlert};        

}

