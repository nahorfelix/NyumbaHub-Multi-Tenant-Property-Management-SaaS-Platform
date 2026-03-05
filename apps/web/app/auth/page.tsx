"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiUrl } from "../../lib/api";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register/landlord";
    const body =
      mode === "login"
        ? { email: form.email, password: form.password }
        : { name: form.name, email: form.email, password: form.password };

    const response = await fetch(`${apiUrl}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.message ?? "Request failed.");
      return;
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("role", data.user.role);
    setMessage("Authenticated successfully. Redirecting to dashboard...");
    router.push("/dashboard");
  };

  return (
    <main className="container">
      <div className="card" style={{ maxWidth: 560 }}>
        <h1>{mode === "login" ? "Sign In" : "Landlord Registration"}</h1>
        <form onSubmit={submit}>
          {mode === "register" ? (
            <label>
              Name
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
              />
            </label>
          ) : null}
          <label>
            Email
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm((v) => ({ ...v, email: e.target.value }))}
              required
            />
          </label>
          <label>
            Password
            <input
              className="input"
              type="password"
              value={form.password}
              onChange={(e) => setForm((v) => ({ ...v, password: e.target.value }))}
              required
            />
          </label>
          <button className="button" type="submit">
            {mode === "login" ? "Login" : "Create Landlord Account"}
          </button>
        </form>
        <button
          className="button secondary"
          style={{ marginTop: 12 }}
          onClick={() => setMode((v) => (v === "login" ? "register" : "login"))}
        >
          Switch to {mode === "login" ? "register" : "login"}
        </button>
        {message ? <p style={{ color: "#1d4ed8", fontWeight: 600 }}>{message}</p> : null}
        <p style={{ marginTop: 14, color: "#475569" }}>
          For demo credentials, check the project README.
        </p>
      </div>
    </main>
  );
}
