import { io } from 'socket.io-client';

export const getToken = () => localStorage.getItem('quizify_token');

const API_URL = const API_URL = "https://quizify-iql5.onrender.com";

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// One shared websocket connection per tab.
let socket;
export function getSocket() {
  if (!socket) socket = io(API_URL, { transports: ['websocket', 'polling'] });
  return socket;
}