"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiUrl } from "../lib/api";

type Property = {
  id: string;
  title: string;
  description: string;
  location: string;
  property_type: string;
  monthly_rent: string;
  deposit_amount: string;
  occupancy: string;
  images: string[];
};

const heroImage =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=80";

const formatKes = (value: string): string =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(
    Number(value)
  );

export default function HomePage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [query, setQuery] = useState({ location: "", propertyType: "", minPrice: "", maxPrice: "" });

  const loadProperties = async () => {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await fetch(`${apiUrl}/api/public/properties?${params.toString()}`);
    const data = await response.json();
    setProperties(data);
  };

  useEffect(() => {
    void loadProperties();
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await loadProperties();
  };

  return (
    <main className="container">
      <section className="hero" style={{ backgroundImage: `url(${heroImage})` }}>
        <div className="hero-content">
          <h1>Available Homes & Apartments for Rent in Kenya</h1>
          <p>
            NyumbaHub connects tenants to modern homes from trusted landlords - from bedsitters to family apartments
            in top neighborhoods.
          </p>
        </div>
      </section>

      <form className="card" onSubmit={onSubmit} style={{ marginTop: 18 }}>
        <div className="grid">
          <label>
            Location / Area
            <input
              className="input"
              value={query.location}
              onChange={(e) => setQuery((v) => ({ ...v, location: e.target.value }))}
            />
          </label>
          <label>
            Property Type
            <select
              className="select"
              value={query.propertyType}
              onChange={(e) => setQuery((v) => ({ ...v, propertyType: e.target.value }))}
            >
              <option value="">All</option>
              <option value="house">House</option>
              <option value="apartment">Apartment</option>
              <option value="studio">Studio</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>
            Min Rent (KES)
            <input
              className="input"
              type="number"
              value={query.minPrice}
              onChange={(e) => setQuery((v) => ({ ...v, minPrice: e.target.value }))}
            />
          </label>
          <label>
            Max Rent (KES)
            <input
              className="input"
              type="number"
              value={query.maxPrice}
              onChange={(e) => setQuery((v) => ({ ...v, maxPrice: e.target.value }))}
            />
          </label>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span style={{ color: "#475569", fontSize: "0.9rem" }}>{properties.length} homes currently available</span>
          <button className="button" type="submit">
            Search Homes
          </button>
        </div>
      </form>

      <div className="grid" style={{ marginTop: 16 }}>
        {properties.map((property) => (
          <article className="card" key={property.id}>
            <img
              className="property-image"
              src={property.images?.[0] ?? "https://images.unsplash.com/photo-1484154218962-a197022b5858"}
              alt={property.title}
            />
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span className="pill">{property.property_type.toUpperCase()}</span>
              <span className="pill">{property.occupancy.toUpperCase()}</span>
            </div>
            <h3 style={{ marginBottom: 6 }}>{property.title}</h3>
            <p style={{ color: "#334155", margin: 0 }}>{property.location}</p>
            <p className="price" style={{ margin: "10px 0 6px" }}>
              {formatKes(property.monthly_rent)} / month
            </p>
            <p style={{ margin: "0 0 8px", color: "#64748b" }}>Deposit: {formatKes(property.deposit_amount)}</p>
            <p style={{ color: "#334155" }}>{property.description.slice(0, 110)}...</p>
            <a className="button" style={{ display: "inline-block", marginTop: 8 }} href={`/properties/${property.id}`}>
              View Details
            </a>
          </article>
        ))}
      </div>
    </main>
  );
}
