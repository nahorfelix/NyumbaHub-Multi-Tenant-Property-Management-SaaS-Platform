const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const apiUrl = API_URL;

export const authHeaders = (token?: string): HeadersInit =>
  token ? { Authorization: `Bearer ${token}` } : {};
