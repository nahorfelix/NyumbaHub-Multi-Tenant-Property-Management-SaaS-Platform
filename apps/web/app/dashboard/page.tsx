"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiUrl, authHeaders } from "../../lib/api";

type UserRole = "admin" | "landlord" | "tenant";

const formatKes = (value: string | number): string =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(
    Number(value || 0)
  );

export default function DashboardPage() {
  const [role, setRole] = useState<UserRole | "">("");
  const [token, setToken] = useState<string>("");
  const [activeTab, setActiveTab] = useState("overview");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<any>({
    summary: null,
    profile: null,
    properties: [],
    tenants: [],
    leases: [],
    payments: [],
    complaints: [],
    notices: [],
    messages: [],
    tenantDashboard: null,
    tenantLease: null,
    tenantPayments: [],
    tenantComplaints: [],
    tenantMessages: [],
    usage: null,
    users: [],
    logs: []
  });

  const [profileForm, setProfileForm] = useState({
    companyName: "",
    paymentDetails: '{"bank":"Equity","paybill":"247247"}'
  });
  const [propertyForm, setPropertyForm] = useState({
    title: "",
    description: "",
    location: "",
    propertyType: "apartment",
    monthlyRent: "",
    depositAmount: "",
    bedrooms: "1",
    bathrooms: "1",
    amenities: "Parking,Security"
  });
  const [tenantForm, setTenantForm] = useState({ name: "", email: "", password: "Tenant@12345" });
  const [leaseForm, setLeaseForm] = useState({
    tenantId: "",
    propertyId: "",
    startDate: "",
    monthlyRent: "",
    depositAmount: "",
    paymentDayOfMonth: "5"
  });
  const [paymentForm, setPaymentForm] = useState({
    leaseId: "",
    paymentMonth: "",
    amount: "",
    status: "pending"
  });
  const [imageForm, setImageForm] = useState({ propertyId: "", url: "" });
  const [landlordMessageForm, setLandlordMessageForm] = useState({ recipientId: "", body: "" });
  const [tenantProofForm, setTenantProofForm] = useState({ paymentId: "", proofUrl: "" });
  const [tenantComplaintForm, setTenantComplaintForm] = useState({ propertyId: "", subject: "", description: "" });
  const [tenantNoticeForm, setTenantNoticeForm] = useState({ propertyId: "", moveOutDate: "", reason: "" });
  const [tenantMessageForm, setTenantMessageForm] = useState({ recipientId: "", body: "" });
  const [selectedApartmentId, setSelectedApartmentId] = useState("");
  const [metricFilter, setMetricFilter] = useState<"all" | "paid" | "pending" | "overdue" | "vacant" | "occupied">("all");

  const request = async (path: string, init?: RequestInit) => {
    const currentToken = token || localStorage.getItem("token") || "";
    const response = await fetch(`${apiUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(currentToken),
        ...(init?.headers ?? {})
      }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.message ?? "Request failed");
    }
    return body;
  };

  const tenantTabs = useMemo(
    () => [
      ["overview", "Overview"],
      ["payments", "Payments"],
      ["communication", "Messages / Complaints"],
      ["notice", "Move-Out Notice"]
    ],
    []
  );

  const adminTabs = useMemo(
    () => [
      ["overview", "Overview"],
      ["users", "Users"],
      ["logs", "Logs"]
    ],
    []
  );

  const currentMonth = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const refreshLandlord = async () => {
    const [
      summary,
      profile,
      properties,
      tenants,
      leases,
      payments,
      complaints,
      notices,
      messages
    ] = await Promise.all([
      request("/api/landlord/dashboard"),
      request("/api/landlord/profile"),
      request("/api/landlord/properties"),
      request("/api/landlord/tenants"),
      request("/api/landlord/leases"),
      request("/api/landlord/payments"),
      request("/api/landlord/complaints"),
      request("/api/landlord/move-out-notices"),
      request("/api/landlord/messages")
    ]);
    setData((v: any) => ({
      ...v,
      summary,
      profile,
      properties,
      tenants,
      leases,
      payments,
      complaints,
      notices,
      messages
    }));
    setProfileForm({
      companyName: profile?.company_name ?? "",
      paymentDetails: JSON.stringify(profile?.payment_details ?? { bank: "Equity", paybill: "247247" })
    });
  };

  const refreshTenant = async () => {
    const [tenantDashboard, tenantLease, tenantPayments, tenantComplaints, tenantMessages] = await Promise.all([
      request("/api/tenant/dashboard"),
      request("/api/tenant/lease"),
      request("/api/tenant/payments"),
      request("/api/tenant/complaints"),
      request("/api/tenant/messages")
    ]);
    setData((v: any) => ({
      ...v,
      tenantDashboard,
      tenantLease,
      tenantPayments,
      tenantComplaints,
      tenantMessages
    }));
  };

  const refreshAdmin = async () => {
    const [usage, users, logs] = await Promise.all([
      request("/api/admin/usage"),
      request("/api/admin/users"),
      request("/api/admin/logs")
    ]);
    setData((v: any) => ({ ...v, usage, users, logs }));
  };

  const refreshByRole = async (currentRole: UserRole) => {
    if (currentRole === "landlord") await refreshLandlord();
    if (currentRole === "tenant") await refreshTenant();
    if (currentRole === "admin") await refreshAdmin();
  };

  useEffect(() => {
    const localToken = localStorage.getItem("token");
    const storedRole = (localStorage.getItem("role") ?? "") as UserRole | "";
    setRole(storedRole);
    setToken(localToken ?? "");
    if (!localToken || !storedRole) {
      setError("Login first to access dashboard.");
      return;
    }

    const load = async () => {
      try {
        await refreshByRole(storedRole);
        setActiveTab("overview");
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load dashboard.");
      }
    };
    void load();
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      if (role) {
        await refreshByRole(role);
      }
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const onCreateProperty = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/landlord/properties", {
        method: "POST",
        body: JSON.stringify({
          ...propertyForm,
          monthlyRent: Number(propertyForm.monthlyRent),
          depositAmount: Number(propertyForm.depositAmount),
          bedrooms: Number(propertyForm.bedrooms),
          bathrooms: Number(propertyForm.bathrooms),
          amenities: propertyForm.amenities
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        })
      });
      setPropertyForm({
        title: "",
        description: "",
        location: "",
        propertyType: "apartment",
        monthlyRent: "",
        depositAmount: "",
        bedrooms: "1",
        bathrooms: "1",
        amenities: "Parking,Security"
      });
    });
  };

  const onCreateTenant = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/landlord/tenants", {
        method: "POST",
        body: JSON.stringify(tenantForm)
      });
      setTenantForm({ name: "", email: "", password: "Tenant@12345" });
    });
  };

  const onSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/landlord/profile", {
        method: "PUT",
        body: JSON.stringify({
          companyName: profileForm.companyName,
          paymentDetails: JSON.parse(profileForm.paymentDetails)
        })
      });
    });
  };

  const onCreateLease = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/landlord/leases", {
        method: "POST",
        body: JSON.stringify({
          ...leaseForm,
          monthlyRent: Number(leaseForm.monthlyRent),
          depositAmount: Number(leaseForm.depositAmount),
          paymentDayOfMonth: Number(leaseForm.paymentDayOfMonth)
        })
      });
    });
  };

  const onUpsertPayment = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/landlord/payments", {
        method: "POST",
        body: JSON.stringify({
          ...paymentForm,
          amount: Number(paymentForm.amount)
        })
      });
    });
  };

  const onAddImage = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request(`/api/landlord/properties/${imageForm.propertyId}/images`, {
        method: "POST",
        body: JSON.stringify({ url: imageForm.url })
      });
      setImageForm({ propertyId: "", url: "" });
    });
  };

  const onLandlordMessage = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/landlord/messages", {
        method: "POST",
        body: JSON.stringify(landlordMessageForm)
      });
      setLandlordMessageForm({ recipientId: "", body: "" });
    });
  };

  const onUploadProof = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request(`/api/tenant/payments/${tenantProofForm.paymentId}/proof`, {
        method: "PATCH",
        body: JSON.stringify({ proofUrl: tenantProofForm.proofUrl })
      });
      setTenantProofForm({ paymentId: "", proofUrl: "" });
    });
  };

  const onTenantComplaint = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/tenant/complaints", {
        method: "POST",
        body: JSON.stringify(tenantComplaintForm)
      });
      setTenantComplaintForm({ propertyId: "", subject: "", description: "" });
    });
  };

  const onTenantNotice = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/tenant/move-out-notices", {
        method: "POST",
        body: JSON.stringify(tenantNoticeForm)
      });
      setTenantNoticeForm({ propertyId: "", moveOutDate: "", reason: "" });
    });
  };

  const onTenantMessage = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await request("/api/tenant/messages", {
        method: "POST",
        body: JSON.stringify(tenantMessageForm)
      });
      setTenantMessageForm({ recipientId: "", body: "" });
    });
  };

  const suspendUser = async (id: string) =>
    run(async () => {
      await request(`/api/admin/users/${id}/suspend`, { method: "PATCH" });
    });
  const reactivateUser = async (id: string) =>
    run(async () => {
      await request(`/api/admin/users/${id}/reactivate`, { method: "PATCH" });
    });
  const resetUser = async (id: string) =>
    run(async () => {
      await request(`/api/admin/users/${id}/reset-password`, { method: "POST" });
    });
  const runReminders = async () =>
    run(async () => {
      await request("/api/admin/reminders/run", { method: "POST" });
    });

  const landlordSections = useMemo(
    () => [
      ["overview", "Overview"],
      ["portfolio", "Apartment Portfolio"],
      ["properties", "Manage Properties"],
      ["tenants", "Tenants"],
      ["leases", "Leases"],
      ["payments", "Payments"],
      ["messages", "Messages"],
      ["issues", "Complaints / Notices"],
      ["profile", "Profile"]
    ],
    []
  );

  const apartmentPortfolio = useMemo(() => {
    if (role !== "landlord") return [];

    const tenantById = new Map<string, any>();
    data.tenants.forEach((tenant: any) => tenantById.set(tenant.id, tenant));

    const leaseByProperty = new Map<string, any>();
    data.leases.forEach((lease: any) => {
      if (!leaseByProperty.has(lease.property_id)) {
        leaseByProperty.set(lease.property_id, lease);
      }
    });

    const currentMonthPaymentByLease = new Map<string, any>();
    data.payments
      .filter((payment: any) => payment.payment_month === currentMonth)
      .forEach((payment: any) => {
        currentMonthPaymentByLease.set(payment.lease_id, payment);
      });

    const groups = new Map<string, any>();
    data.properties.forEach((property: any) => {
      const blockName = property.title.includes(" - Unit")
        ? property.title.split(" - Unit")[0]
        : property.title;
      const lease = leaseByProperty.get(property.id);
      const tenant = lease ? tenantById.get(lease.tenant_id) : null;
      const payment = lease ? currentMonthPaymentByLease.get(lease.id) : null;

      const unit = {
        propertyId: property.id,
        unitName: property.title,
        propertyType: property.property_type,
        bedrooms: property.bedrooms,
        bathrooms: property.bathrooms,
        rent: property.monthly_rent,
        occupancy: property.occupancy,
        image: property.images?.[0] ?? "https://images.unsplash.com/photo-1484154218962-a197022b5858",
        tenantName: tenant?.name ?? lease?.tenant_name ?? "-",
        tenantEmail: tenant?.email ?? "-",
        leaseId: lease?.id ?? "",
        paymentStatus: payment?.status ?? (property.occupancy === "occupied" ? "pending" : "vacant"),
        paymentAmount: payment?.amount ?? property.monthly_rent,
        paymentMonth: payment?.payment_month ?? currentMonth
      };

      if (!groups.has(blockName)) {
        groups.set(blockName, {
          apartmentName: blockName,
          location: property.location,
          image: unit.image,
          units: []
        });
      }
      groups.get(blockName).units.push(unit);
    });

    return Array.from(groups.values()).map((block: any) => ({
      ...block,
      units: block.units.sort((a: any, b: any) => a.unitName.localeCompare(b.unitName))
    }));
  }, [role, data.properties, data.leases, data.payments, data.tenants, currentMonth]);

  const landlordAnalytics = useMemo(() => {
    const paidThisMonth = data.payments.filter(
      (payment: any) => payment.payment_month === currentMonth && payment.status === "paid"
    );
    const pendingThisMonth = data.payments.filter(
      (payment: any) => payment.payment_month === currentMonth && payment.status === "pending"
    );
    const overdueThisMonth = data.payments.filter(
      (payment: any) => payment.payment_month === currentMonth && payment.status === "overdue"
    );
    const occupied = data.properties.filter((property: any) => property.occupancy === "occupied").length;
    const vacant = data.properties.filter((property: any) => property.occupancy === "vacant").length;
    const paidRevenueThisMonth = paidThisMonth.reduce((sum: number, payment: any) => sum + Number(payment.amount), 0);

    return {
      paidCount: paidThisMonth.length,
      pendingCount: pendingThisMonth.length,
      overdueCount: overdueThisMonth.length,
      occupiedCount: occupied,
      vacantCount: vacant,
      paidRevenueThisMonth
    };
  }, [data.payments, data.properties, currentMonth]);

  const selectedBlock = useMemo(
    () => apartmentPortfolio.find((block: any) => block.apartmentName === selectedApartmentId) ?? null,
    [apartmentPortfolio, selectedApartmentId]
  );

  const handleSelectApartment = (apartmentName: string) => {
    setSelectedApartmentId(apartmentName);
    setMetricFilter("all");
    const target = document.getElementById("apartment-details-panel");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  useEffect(() => {
    if (role !== "landlord") return;
    if (apartmentPortfolio.length && !selectedApartmentId) {
      setSelectedApartmentId(apartmentPortfolio[0].apartmentName);
    }
  }, [role, apartmentPortfolio, selectedApartmentId]);

  if (error) {
    return <main className="container"><div className="panel">{error}</div></main>;
  }

  return (
    <main className="container">
      <h1 style={{ marginBottom: 6 }}>{role ? `${role.toUpperCase()} Dashboard` : "Dashboard"}</h1>
      <p style={{ color: "#475569", marginTop: 0 }}>
        Secure role-based workspace with multi-tenant data isolation.
      </p>

      {busy ? <div className="panel">Processing request...</div> : null}

      {role === "landlord" ? (
        <div className="landlord-shell">
          <aside className="landlord-sidebar">
            {landlordSections.map(([key, label]) => (
              <button
                className={`landlord-nav-btn ${activeTab === key ? "active" : ""}`}
                key={key}
                onClick={() => setActiveTab(key)}
              >
                {label}
              </button>
            ))}
          </aside>
          <section>

          {activeTab === "overview" ? (
            <>
              <div className="stats-grid">
                <div
                  className="metric-card clickable-card"
                  onClick={() => {
                    setMetricFilter("paid");
                    setActiveTab("portfolio");
                  }}
                >
                  <div className="metric-label">Paid This Month</div>
                  <div className="metric-value">{landlordAnalytics.paidCount}</div>
                </div>
                <div
                  className="metric-card clickable-card"
                  onClick={() => {
                    setMetricFilter("occupied");
                    setActiveTab("portfolio");
                  }}
                >
                  <div className="metric-label">Occupied Houses</div>
                  <div className="metric-value">{landlordAnalytics.occupiedCount}</div>
                </div>
                <div
                  className="metric-card clickable-card"
                  onClick={() => {
                    setMetricFilter("vacant");
                    setActiveTab("portfolio");
                  }}
                >
                  <div className="metric-label">Vacant Houses</div>
                  <div className="metric-value">{landlordAnalytics.vacantCount}</div>
                </div>
                <div
                  className="metric-card clickable-card"
                  onClick={() => {
                    setMetricFilter("overdue");
                    setActiveTab("portfolio");
                  }}
                >
                  <div className="metric-label">Overdue This Month</div>
                  <div className="metric-value">{landlordAnalytics.overdueCount}</div>
                </div>
                <div
                  className="metric-card clickable-card"
                  onClick={() => {
                    setMetricFilter("all");
                    setActiveTab("portfolio");
                  }}
                >
                  <div className="metric-label">Current Month Paid Revenue</div>
                  <div className="metric-value">{formatKes(landlordAnalytics.paidRevenueThisMonth)}</div>
                </div>
              </div>
              <div className="panel">
                <h3>Portfolio Summary ({currentMonth})</h3>
                <p style={{ margin: 0, color: "#334155" }}>
                  Total apartments: <strong>{apartmentPortfolio.length}</strong> | Total units:{" "}
                  <strong>{data.properties.length}</strong> | Active leases:{" "}
                  <strong>{data.summary?.leases?.active_leases ?? 0}</strong> | Open complaints:{" "}
                  <strong>{data.summary?.complaints?.open_complaints ?? 0}</strong>
                </p>
              </div>
            </>
          ) : null}

          {activeTab === "portfolio" ? (
            <>
              <div className="panel">
                <h3>Apartment Blocks</h3>
                <p style={{ marginTop: 0, color: "#475569" }}>
                  Click a block to inspect each house/unit, tenant details and rent status.
                </p>
                <div className="apartment-grid">
                  {apartmentPortfolio.map((block: any) => (
                    <article
                      key={block.apartmentName}
                      className="card clickable-card"
                      onClick={() => handleSelectApartment(block.apartmentName)}
                      style={{
                        border:
                          selectedApartmentId === block.apartmentName ? "2px solid #1e3a8a" : "1px solid #bfdbfe"
                      }}
                    >
                      <img className="property-image" src={block.image} alt={block.apartmentName} />
                      <h3 style={{ margin: 0 }}>{block.apartmentName}</h3>
                      <p style={{ margin: "6px 0", color: "#475569" }}>{block.location}</p>
                      <p style={{ margin: 0, color: "#1e3a8a", fontWeight: 700 }}>
                        {block.units.length} houses/units
                      </p>
                      <button
                        className="button"
                        style={{ marginTop: 10 }}
                        onClick={(event) => {
                          event.stopPropagation();
                          handleSelectApartment(block.apartmentName);
                        }}
                      >
                        Open Block Details
                      </button>
                    </article>
                  ))}
                </div>
              </div>
              <div className="panel table-wrap" id="apartment-details-panel">
                <h3>{selectedApartmentId || "Select apartment"} - Houses & Tenant Rent Status ({currentMonth})</h3>
                {selectedBlock ? (
                  <p style={{ marginTop: 0, color: "#475569" }}>
                    Viewing <strong>{selectedBlock.apartmentName}</strong> in {selectedBlock.location}. Units:{" "}
                    <strong>{selectedBlock.units.length}</strong>
                  </p>
                ) : (
                  <p style={{ marginTop: 0, color: "#475569" }}>Select an apartment block above.</p>
                )}
                <div className="tabs">
                  {[
                    ["all", "All"],
                    ["paid", "Paid"],
                    ["pending", "Pending"],
                    ["overdue", "Overdue"],
                    ["occupied", "Occupied"],
                    ["vacant", "Vacant"]
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      className={`tab-btn ${metricFilter === key ? "active" : ""}`}
                      onClick={() => setMetricFilter(key as any)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>House / Unit</th>
                      <th>Type</th>
                      <th>Tenant</th>
                      <th>Tenant Email</th>
                      <th>Rent</th>
                      <th>Occupancy</th>
                      <th>Rent Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedBlock?.units ?? [])
                      .filter((unit: any) => {
                        if (metricFilter === "all") return true;
                        if (metricFilter === "occupied" || metricFilter === "vacant") {
                          return unit.occupancy === metricFilter;
                        }
                        return unit.paymentStatus === metricFilter;
                      })
                      .map((unit: any) => (
                        <tr key={unit.propertyId}>
                          <td>{unit.unitName}</td>
                          <td>
                            {unit.propertyType} ({unit.bedrooms}BR/{unit.bathrooms}BA)
                          </td>
                          <td>{unit.tenantName}</td>
                          <td>{unit.tenantEmail}</td>
                          <td>{formatKes(unit.rent)}</td>
                          <td>{unit.occupancy}</td>
                          <td>{unit.paymentStatus}</td>
                        </tr>
                      ))}
                    {(selectedBlock?.units ?? []).length > 0 &&
                    (selectedBlock?.units ?? []).filter((unit: any) => {
                      if (metricFilter === "all") return true;
                      if (metricFilter === "occupied" || metricFilter === "vacant") {
                        return unit.occupancy === metricFilter;
                      }
                      return unit.paymentStatus === metricFilter;
                    }).length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ color: "#64748b" }}>
                          No units match the selected filter for this apartment. Try another filter.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {activeTab === "properties" ? (
            <>
              <form className="panel" onSubmit={onCreateProperty}>
                <h3>Add Property / Apartment</h3>
                <div className="grid">
                  <input className="input" placeholder="Title" value={propertyForm.title} onChange={(e) => setPropertyForm((v) => ({ ...v, title: e.target.value }))} required />
                  <input className="input" placeholder="Location" value={propertyForm.location} onChange={(e) => setPropertyForm((v) => ({ ...v, location: e.target.value }))} required />
                  <select className="select" value={propertyForm.propertyType} onChange={(e) => setPropertyForm((v) => ({ ...v, propertyType: e.target.value }))}>
                    <option value="house">House</option><option value="apartment">Apartment</option><option value="studio">Studio</option><option value="other">Other</option>
                  </select>
                  <input className="input" placeholder="Monthly Rent (KES)" type="number" value={propertyForm.monthlyRent} onChange={(e) => setPropertyForm((v) => ({ ...v, monthlyRent: e.target.value }))} required />
                  <input className="input" placeholder="Deposit (KES)" type="number" value={propertyForm.depositAmount} onChange={(e) => setPropertyForm((v) => ({ ...v, depositAmount: e.target.value }))} required />
                  <input className="input" placeholder="Bedrooms" type="number" value={propertyForm.bedrooms} onChange={(e) => setPropertyForm((v) => ({ ...v, bedrooms: e.target.value }))} required />
                  <input className="input" placeholder="Bathrooms" type="number" value={propertyForm.bathrooms} onChange={(e) => setPropertyForm((v) => ({ ...v, bathrooms: e.target.value }))} required />
                  <input className="input" placeholder="Amenities comma separated" value={propertyForm.amenities} onChange={(e) => setPropertyForm((v) => ({ ...v, amenities: e.target.value }))} />
                </div>
                <textarea rows={3} className="input" placeholder="Description" value={propertyForm.description} onChange={(e) => setPropertyForm((v) => ({ ...v, description: e.target.value }))} required />
                <button className="button" type="submit">Save Property</button>
              </form>
              <form className="panel" onSubmit={onAddImage}>
                <h3>Upload Property Image (URL)</h3>
                <div className="grid">
                  <select className="select" value={imageForm.propertyId} onChange={(e) => setImageForm((v) => ({ ...v, propertyId: e.target.value }))} required>
                    <option value="">Select property</option>
                    {data.properties.map((item: any) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                  <input className="input" placeholder="https://..." value={imageForm.url} onChange={(e) => setImageForm((v) => ({ ...v, url: e.target.value }))} required />
                </div>
                <button className="button" type="submit">Add Image</button>
              </form>
              <div className="panel table-wrap">
                <h3>My Properties</h3>
                <table><thead><tr><th>Title</th><th>Location</th><th>Type</th><th>Rent</th><th>Occupancy</th></tr></thead><tbody>
                  {data.properties.map((item: any) => <tr key={item.id}><td>{item.title}</td><td>{item.location}</td><td>{item.property_type}</td><td>{formatKes(item.monthly_rent)}</td><td>{item.occupancy}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}

          {activeTab === "tenants" ? (
            <>
              <form className="panel" onSubmit={onCreateTenant}>
                <h3>Add Tenant</h3>
                <div className="grid">
                  <input className="input" placeholder="Full name" value={tenantForm.name} onChange={(e) => setTenantForm((v) => ({ ...v, name: e.target.value }))} required />
                  <input className="input" placeholder="Email" value={tenantForm.email} onChange={(e) => setTenantForm((v) => ({ ...v, email: e.target.value }))} required />
                  <input className="input" placeholder="Password" value={tenantForm.password} onChange={(e) => setTenantForm((v) => ({ ...v, password: e.target.value }))} required />
                </div>
                <button className="button" type="submit">Create Tenant</button>
              </form>
              <div className="panel table-wrap">
                <h3>Tenants</h3>
                <table><thead><tr><th>Name</th><th>Email</th><th>Status</th></tr></thead><tbody>
                  {data.tenants.map((item: any) => <tr key={item.id}><td>{item.name}</td><td>{item.email}</td><td>{item.suspended ? "Suspended" : "Active"}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}

          {activeTab === "leases" ? (
            <>
              <form className="panel" onSubmit={onCreateLease}>
                <h3>Assign Tenant to Property (Create Lease)</h3>
                <div className="grid">
                  <select className="select" value={leaseForm.tenantId} onChange={(e) => setLeaseForm((v) => ({ ...v, tenantId: e.target.value }))} required>
                    <option value="">Select tenant</option>
                    {data.tenants.map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                  <select className="select" value={leaseForm.propertyId} onChange={(e) => setLeaseForm((v) => ({ ...v, propertyId: e.target.value }))} required>
                    <option value="">Select property</option>
                    {data.properties.map((item: any) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                  <input className="input" type="date" value={leaseForm.startDate} onChange={(e) => setLeaseForm((v) => ({ ...v, startDate: e.target.value }))} required />
                  <input className="input" placeholder="Monthly rent" type="number" value={leaseForm.monthlyRent} onChange={(e) => setLeaseForm((v) => ({ ...v, monthlyRent: e.target.value }))} required />
                  <input className="input" placeholder="Deposit" type="number" value={leaseForm.depositAmount} onChange={(e) => setLeaseForm((v) => ({ ...v, depositAmount: e.target.value }))} required />
                  <input className="input" placeholder="Payment day (1-28)" type="number" value={leaseForm.paymentDayOfMonth} onChange={(e) => setLeaseForm((v) => ({ ...v, paymentDayOfMonth: e.target.value }))} required />
                </div>
                <button className="button" type="submit">Create Lease</button>
              </form>
              <div className="panel table-wrap">
                <h3>Leases</h3>
                <table><thead><tr><th>Tenant</th><th>Property</th><th>Start</th><th>Rent</th></tr></thead><tbody>
                  {data.leases.map((item: any) => <tr key={item.id}><td>{item.tenant_name}</td><td>{item.property_title}</td><td>{item.start_date?.slice(0, 10)}</td><td>{formatKes(item.monthly_rent)}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}

          {activeTab === "payments" ? (
            <>
              <form className="panel" onSubmit={onUpsertPayment}>
                <h3>Track Monthly Payments</h3>
                <div className="grid">
                  <select className="select" value={paymentForm.leaseId} onChange={(e) => setPaymentForm((v) => ({ ...v, leaseId: e.target.value }))} required>
                    <option value="">Select lease</option>
                    {data.leases.map((item: any) => <option key={item.id} value={item.id}>{item.tenant_name} - {item.property_title}</option>)}
                  </select>
                  <input className="input" placeholder="YYYY-MM" value={paymentForm.paymentMonth} onChange={(e) => setPaymentForm((v) => ({ ...v, paymentMonth: e.target.value }))} required />
                  <input className="input" placeholder="Amount" type="number" value={paymentForm.amount} onChange={(e) => setPaymentForm((v) => ({ ...v, amount: e.target.value }))} required />
                  <select className="select" value={paymentForm.status} onChange={(e) => setPaymentForm((v) => ({ ...v, status: e.target.value }))}>
                    <option value="paid">Paid</option><option value="pending">Pending</option><option value="overdue">Overdue</option>
                  </select>
                </div>
                <button className="button" type="submit">Save Payment Record</button>
              </form>
              <div className="panel table-wrap">
                <h3>Payment History</h3>
                <table><thead><tr><th>Month</th><th>Tenant</th><th>Property</th><th>Amount</th><th>Status</th></tr></thead><tbody>
                  {data.payments.map((item: any) => <tr key={item.id}><td>{item.payment_month}</td><td>{item.tenant_name}</td><td>{item.property_title}</td><td>{formatKes(item.amount)}</td><td>{item.status}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}

          {activeTab === "messages" ? (
            <>
              <form className="panel" onSubmit={onLandlordMessage}>
                <h3>Send Message to Tenant</h3>
                <div className="grid">
                  <select className="select" value={landlordMessageForm.recipientId} onChange={(e) => setLandlordMessageForm((v) => ({ ...v, recipientId: e.target.value }))} required>
                    <option value="">Select tenant</option>
                    {data.tenants.map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                  <input className="input" placeholder="Message" value={landlordMessageForm.body} onChange={(e) => setLandlordMessageForm((v) => ({ ...v, body: e.target.value }))} required />
                </div>
                <button className="button" type="submit">Send</button>
              </form>
              <div className="panel table-wrap">
                <h3>Conversation History</h3>
                <table><thead><tr><th>From</th><th>To</th><th>Message</th><th>At</th></tr></thead><tbody>
                  {data.messages.map((item: any) => <tr key={item.id}><td>{item.sender_name}</td><td>{item.recipient_name}</td><td>{item.body}</td><td>{item.created_at?.slice(0, 10)}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}

          {activeTab === "issues" ? (
            <>
              <div className="panel table-wrap">
                <h3>Tenant Complaints</h3>
                <table><thead><tr><th>Tenant</th><th>Property</th><th>Issue</th><th>Status</th><th>Action</th></tr></thead><tbody>
                  {data.complaints.map((item: any) => (
                    <tr key={item.id}>
                      <td>{item.tenant_name}</td><td>{item.property_title}</td><td>{item.subject}</td><td>{item.status}</td>
                      <td>
                        <button className="tab-btn" onClick={() => run(async () => { await request(`/api/landlord/complaints/${item.id}`, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) }); })}>Mark Resolved</button>
                      </td>
                    </tr>
                  ))}
                </tbody></table>
              </div>
              <div className="panel table-wrap">
                <h3>Move-Out Notices</h3>
                <table><thead><tr><th>Tenant</th><th>Property</th><th>Move Out Date</th><th>Reason</th></tr></thead><tbody>
                  {data.notices.map((item: any) => <tr key={item.id}><td>{item.tenant_name}</td><td>{item.property_title}</td><td>{item.move_out_date?.slice(0, 10)}</td><td>{item.reason ?? "-"}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}

          {activeTab === "profile" ? (
            <form className="panel" onSubmit={onSaveProfile}>
              <h3>Company / Payment Details</h3>
              <input className="input" placeholder="Company Name" value={profileForm.companyName} onChange={(e) => setProfileForm((v) => ({ ...v, companyName: e.target.value }))} />
              <textarea rows={5} className="input" value={profileForm.paymentDetails} onChange={(e) => setProfileForm((v) => ({ ...v, paymentDetails: e.target.value }))} />
              <button className="button" type="submit">Save Profile</button>
            </form>
          ) : null}
          </section>
        </div>
      ) : null}

      {role === "tenant" ? (
        <>
          <div className="tabs">
            {tenantTabs.map(([key, label]) => (
              <button className={`tab-btn ${activeTab === key ? "active" : ""}`} key={key} onClick={() => setActiveTab(key)}>
                {label}
              </button>
            ))}
          </div>
          {activeTab === "overview" ? (
            <>
              <div className="stats-grid">
                <div className="metric-card"><div className="metric-label">Property</div><div className="metric-value" style={{ fontSize: "1rem" }}>{data.tenantDashboard?.activeLease?.property_title ?? "No lease assigned"}</div></div>
                <div className="metric-card"><div className="metric-label">Monthly Rent</div><div className="metric-value">{formatKes(data.tenantDashboard?.activeLease?.monthly_rent ?? 0)}</div></div>
                <div className="metric-card"><div className="metric-label">Deposit</div><div className="metric-value">{formatKes(data.tenantDashboard?.activeLease?.deposit_amount ?? 0)}</div></div>
              </div>
              <div className="panel">
                <h3>Lease Details</h3>
                {data.tenantLease ? (
                  <p style={{ color: "#334155", margin: 0 }}>
                    {data.tenantLease.title} - {data.tenantLease.location}. Start: {data.tenantLease.start_date?.slice(0, 10)}.
                  </p>
                ) : (
                  <p style={{ margin: 0 }}>No active lease found yet.</p>
                )}
              </div>
            </>
          ) : null}
          {activeTab === "payments" ? (
            <>
              <form className="panel" onSubmit={onUploadProof}>
                <h3>Upload Rent Payment Proof</h3>
                <div className="grid">
                  <select className="select" value={tenantProofForm.paymentId} onChange={(e) => setTenantProofForm((v) => ({ ...v, paymentId: e.target.value }))} required>
                    <option value="">Select payment month</option>
                    {data.tenantPayments.map((item: any) => <option key={item.id} value={item.id}>{item.payment_month} ({item.status})</option>)}
                  </select>
                  <input className="input" placeholder="Proof URL https://..." value={tenantProofForm.proofUrl} onChange={(e) => setTenantProofForm((v) => ({ ...v, proofUrl: e.target.value }))} required />
                </div>
                <button className="button" type="submit">Submit Proof</button>
              </form>
              <div className="panel table-wrap">
                <h3>Payment Status by Month</h3>
                <table><thead><tr><th>Month</th><th>Amount</th><th>Status</th><th>Proof</th></tr></thead><tbody>
                  {data.tenantPayments.map((item: any) => <tr key={item.id}><td>{item.payment_month}</td><td>{formatKes(item.amount)}</td><td>{item.status}</td><td>{item.proof_url ? "Uploaded" : "Pending"}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}
          {activeTab === "communication" ? (
            <>
              <form className="panel" onSubmit={onTenantComplaint}>
                <h3>Submit Maintenance Complaint</h3>
                <div className="grid">
                  <input className="input" placeholder="Property ID" value={tenantComplaintForm.propertyId} onChange={(e) => setTenantComplaintForm((v) => ({ ...v, propertyId: e.target.value }))} required />
                  <input className="input" placeholder="Subject" value={tenantComplaintForm.subject} onChange={(e) => setTenantComplaintForm((v) => ({ ...v, subject: e.target.value }))} required />
                </div>
                <textarea rows={3} className="input" placeholder="Description" value={tenantComplaintForm.description} onChange={(e) => setTenantComplaintForm((v) => ({ ...v, description: e.target.value }))} required />
                <button className="button" type="submit">Submit Complaint</button>
              </form>
              <form className="panel" onSubmit={onTenantMessage}>
                <h3>Send Message</h3>
                <div className="grid">
                  <input className="input" placeholder="Recipient ID (landlord or related tenant)" value={tenantMessageForm.recipientId} onChange={(e) => setTenantMessageForm((v) => ({ ...v, recipientId: e.target.value }))} required />
                  <input className="input" placeholder="Message" value={tenantMessageForm.body} onChange={(e) => setTenantMessageForm((v) => ({ ...v, body: e.target.value }))} required />
                </div>
                <button className="button" type="submit">Send Message</button>
              </form>
              <div className="panel table-wrap">
                <h3>Complaints and Messages</h3>
                <table><thead><tr><th>Type</th><th>Details</th><th>Date</th></tr></thead><tbody>
                  {data.tenantComplaints.map((item: any) => <tr key={item.id}><td>Complaint</td><td>{item.subject} ({item.status})</td><td>{item.created_at?.slice(0, 10)}</td></tr>)}
                  {data.tenantMessages.map((item: any) => <tr key={item.id}><td>Message</td><td>{item.body}</td><td>{item.created_at?.slice(0, 10)}</td></tr>)}
                </tbody></table>
              </div>
            </>
          ) : null}
          {activeTab === "notice" ? (
            <form className="panel" onSubmit={onTenantNotice}>
              <h3>Submit Move-Out Notice</h3>
              <div className="grid">
                <input className="input" placeholder="Property ID" value={tenantNoticeForm.propertyId} onChange={(e) => setTenantNoticeForm((v) => ({ ...v, propertyId: e.target.value }))} required />
                <input className="input" type="date" value={tenantNoticeForm.moveOutDate} onChange={(e) => setTenantNoticeForm((v) => ({ ...v, moveOutDate: e.target.value }))} required />
              </div>
              <textarea rows={3} className="input" placeholder="Reason" value={tenantNoticeForm.reason} onChange={(e) => setTenantNoticeForm((v) => ({ ...v, reason: e.target.value }))} />
              <button className="button" type="submit">Submit Notice</button>
            </form>
          ) : null}
        </>
      ) : null}

      {role === "admin" ? (
        <>
          <div className="tabs">
            {adminTabs.map(([key, label]) => (
              <button className={`tab-btn ${activeTab === key ? "active" : ""}`} key={key} onClick={() => setActiveTab(key)}>
                {label}
              </button>
            ))}
          </div>
          {activeTab === "overview" ? (
            <>
              <div className="stats-grid">
                <div className="metric-card"><div className="metric-label">Users</div><div className="metric-value">{data.usage?.users ?? 0}</div></div>
                <div className="metric-card"><div className="metric-label">Landlords</div><div className="metric-value">{data.usage?.landlords ?? 0}</div></div>
                <div className="metric-card"><div className="metric-label">Tenants</div><div className="metric-value">{data.usage?.tenants ?? 0}</div></div>
                <div className="metric-card"><div className="metric-label">Properties</div><div className="metric-value">{data.usage?.properties ?? 0}</div></div>
                <div className="metric-card"><div className="metric-label">Payments</div><div className="metric-value">{data.usage?.payments ?? 0}</div></div>
              </div>
              <div className="panel">
                <button className="button" onClick={runReminders}>Run Rent Reminder Cycle</button>
              </div>
            </>
          ) : null}
          {activeTab === "users" ? (
            <div className="panel table-wrap">
              <h3>All Users / Account Controls</h3>
              <table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>
                {data.users.map((item: any) => (
                  <tr key={item.id}>
                    <td>{item.name}</td><td>{item.email}</td><td>{item.role}</td><td>{item.suspended ? "Suspended" : "Active"}</td>
                    <td style={{ display: "flex", gap: 8 }}>
                      {item.suspended ? (
                        <button className="tab-btn" onClick={() => reactivateUser(item.id)}>Reactivate</button>
                      ) : (
                        <button className="tab-btn" onClick={() => suspendUser(item.id)}>Suspend</button>
                      )}
                      <button className="tab-btn" onClick={() => resetUser(item.id)}>Reset Password</button>
                    </td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          ) : null}
          {activeTab === "logs" ? (
            <div className="panel table-wrap">
              <h3>System Audit Logs</h3>
              <table><thead><tr><th>Actor</th><th>Action</th><th>At</th></tr></thead><tbody>
                {data.logs.map((item: any) => <tr key={item.id}><td>{item.actor_name ?? "System"}</td><td>{item.action}</td><td>{item.created_at?.slice(0, 19).replace("T", " ")}</td></tr>)}
              </tbody></table>
            </div>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
