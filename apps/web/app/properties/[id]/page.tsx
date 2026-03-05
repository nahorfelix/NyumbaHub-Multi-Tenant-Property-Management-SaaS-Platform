"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiUrl } from "../../../lib/api";

const formatKes = (value: string): string =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(
    Number(value)
  );

export default function PropertyDetailsPage() {
  const params = useParams<{ id: string }>();
  const propertyId = params.id;
  const [property, setProperty] = useState<any>(null);
  const [status, setStatus] = useState<string>("");
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", message: "" });

  useEffect(() => {
    if (!propertyId) return;
    const load = async () => {
      const response = await fetch(`${apiUrl}/api/public/properties/${propertyId}`);
      const data = await response.json();
      setProperty(data);
    };
    void load();
  }, [propertyId]);

  const apply = async (event: FormEvent) => {
    event.preventDefault();
    const response = await fetch(`${apiUrl}/api/public/properties/${propertyId}/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    if (response.ok) {
      setStatus("Application sent successfully.");
      setForm({ fullName: "", email: "", phone: "", message: "" });
      return;
    }
    setStatus("Could not submit application.");
  };

  if (!property) {
    return <main className="container">Loading property...</main>;
  }

  return (
    <main className="container">
      <div className="card">
        <img
          className="property-image"
          src={property.images?.[0] ?? "https://images.unsplash.com/photo-1484154218962-a197022b5858"}
          alt={property.title}
          style={{ height: 260 }}
        />
        <span className="pill">{property.property_type.toUpperCase()}</span>
        <h1>{property.title}</h1>
        <p style={{ color: "#334155" }}>
          {property.location} | {property.property_type}
        </p>
        <p className="price" style={{ fontSize: "1.1rem" }}>
          Monthly Rent: {formatKes(property.monthly_rent)}
        </p>
        <p style={{ color: "#1e40af" }}>Deposit: {formatKes(property.deposit_amount)}</p>
        <p style={{ color: "#334155" }}>{property.description}</p>
      </div>

      <form className="card" style={{ marginTop: 16 }} onSubmit={apply}>
        <h2>Request to Rent</h2>
        <label>
          Full Name
          <input
            className="input"
            value={form.fullName}
            onChange={(e) => setForm((v) => ({ ...v, fullName: e.target.value }))}
            required
          />
        </label>
        <label>
          Email
          <input
            className="input"
            value={form.email}
            onChange={(e) => setForm((v) => ({ ...v, email: e.target.value }))}
            required
          />
        </label>
        <label>
          Phone
          <input
            className="input"
            value={form.phone}
            onChange={(e) => setForm((v) => ({ ...v, phone: e.target.value }))}
          />
        </label>
        <label>
          Message
          <textarea
            rows={4}
            value={form.message}
            onChange={(e) => setForm((v) => ({ ...v, message: e.target.value }))}
          />
        </label>
        <button className="button" type="submit">
          Submit Application
        </button>
        {status ? <p style={{ color: "#1d4ed8" }}>{status}</p> : null}
      </form>
    </main>
  );
}
