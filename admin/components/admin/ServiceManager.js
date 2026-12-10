"use client";

import { useEffect, useState } from "react";
import {
  getAdminServices,
  createAdminService,
  updateAdminService,
} from "@/lib/api";

const PACKAGE_DEFAULTS = [
  { name: "Demo", description: "", price: 0, turnaround: "Set by admin" },
  { name: "Basic", description: "", price: 0, turnaround: "Set by admin" },
  { name: "Final", description: "", price: 0, turnaround: "Set by admin" },
];

const CATEGORIES = [
  ["coaching", "Coaching"],
  ["editing", "Editing"],
  ["feedback", "Feedback"],
  ["templates", "Templates"],
];

function blankService() {
  return {
    title: "",
    description: "",
    category: "coaching",
    packages: PACKAGE_DEFAULTS.map((item) => ({ ...item })),
    isActive: false,
  };
}

export default function ServiceManager({ apiKey }) {
  const [services, setServices] = useState([]);
  const [draft, setDraft] = useState(blankService);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadServices();
  }, [apiKey]);

  async function loadServices() {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminServices(apiKey);
      setServices(data.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateService(id, field, value) {
    setServices((current) => current.map((service) =>
      service._id === id ? { ...service, [field]: value } : service
    ));
  }

  function updatePackage(serviceId, index, field, value) {
    setServices((current) => current.map((service) => {
      if (service._id !== serviceId) return service;
      const packages = service.packages.map((item, packageIndex) =>
        packageIndex === index ? { ...item, [field]: value } : item
      );
      return { ...service, packages };
    }));
  }

  async function save(service, isNew = false) {
    const key = isNew ? "new" : service._id;
    setSaving(key);
    setError("");
    setMessage("");
    if (service.packages.some((item) =>
      item.price === "" || !Number.isFinite(Number(item.price)) || Number(item.price) < 0 || Number(item.price) > 10000000
    )) {
      setError("Enter valid package prices in INR.");
      setSaving("");
      return;
    }
    if (service.isActive && !service.packages.some((item) => Number(item.price) >= 1)) {
      setError("Set at least one package price to ₹1 or more before activating the service.");
      setSaving("");
      return;
    }
    try {
      const payload = {
        ...service,
        packages: service.packages.map((item) => ({ ...item, price: Number(item.price) })),
      };
      const result = isNew
        ? await createAdminService(apiKey, payload)
        : await updateAdminService(apiKey, service._id, payload);
      if (isNew) {
        setServices((current) => [...current, result].sort((a, b) => a.title.localeCompare(b.title)));
        setDraft(blankService());
        setMessage(`${service.title} service added.`);
      } else {
        setServices((current) => current.map((item) => item._id === result._id ? result : item));
        setMessage(`${service.title} service saved.`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  function renderPackages(service, update) {
    return (
      <div className="admin-service-packages">
        {service.packages.map((item, index) => (
          <div className="admin-service-package" key={item._id || `${item.name}-${index}`}>
            <label className="l">Package name</label>
            <input value={item.name} maxLength={60} onChange={(event) => update(index, "name", event.target.value)} />
            <label className="l">Price (INR)</label>
            <input type="number" min="0" max="10000000" step="0.01" value={item.price ?? ""} onChange={(event) => update(index, "price", event.target.value)} />
            <label className="l">Turnaround</label>
            <input value={item.turnaround} maxLength={60} onChange={(event) => update(index, "turnaround", event.target.value)} />
            <label className="l">Included support</label>
            <textarea rows={2} maxLength={300} value={item.description || ""} onChange={(event) => update(index, "description", event.target.value)} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="admin-pricing">
      <section className="admin-panel admin-pricing-intro">
        <h2>Service catalog</h2>
        <p>Manage coaching, editing, feedback, and template services. Prices are in INR and use Cashfree checkout.</p>
      </section>
      {error && <div className="admin-error">{error}</div>}
      {message && <div className="admin-success">{message}</div>}

      <section className="admin-panel admin-service-card">
        <h2>Add a service</h2>
        <div className="admin-service-fields">
          <input value={draft.title} placeholder="Service title" maxLength={120} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
          <select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>
            {CATEGORIES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <textarea value={draft.description} rows={2} placeholder="Describe the coaching, editing, or feedback offered" maxLength={1200} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
        </div>
        {renderPackages(draft, (index, field, value) => {
          setDraft((current) => ({
            ...current,
            packages: current.packages.map((item, itemIndex) =>
              itemIndex === index ? { ...item, [field]: value } : item
            ),
          }));
        })}
        <div className="admin-service-actions">
          <label><input type="checkbox" checked={draft.isActive} onChange={(event) => setDraft((current) => ({ ...current, isActive: event.target.checked }))} /> Publish service</label>
          <button className="btn" onClick={() => save(draft, true)} disabled={saving === "new" || !draft.title.trim() || !draft.description.trim()}>
            {saving === "new" ? "Adding..." : "Add service"}
          </button>
        </div>
      </section>

      {loading ? (
        <section className="admin-panel"><p className="admin-empty">Loading services...</p></section>
      ) : (
        <div className="admin-pricing-list">
          {services.map((service) => (
            <section className="admin-panel admin-service-card" key={service._id}>
              <div className="admin-service-fields">
                <input value={service.title} maxLength={120} onChange={(event) => updateService(service._id, "title", event.target.value)} aria-label="Service title" />
                <select value={service.category} onChange={(event) => updateService(service._id, "category", event.target.value)}>
                  {CATEGORIES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
                <textarea value={service.description} rows={2} maxLength={1200} onChange={(event) => updateService(service._id, "description", event.target.value)} aria-label="Service description" />
              </div>
              {renderPackages(service, (index, field, value) => updatePackage(service._id, index, field, value))}
              <div className="admin-service-actions">
                <label><input type="checkbox" checked={service.isActive} onChange={(event) => updateService(service._id, "isActive", event.target.checked)} /> Published</label>
                <button className="btn admin-save-pricing" onClick={() => save(service)} disabled={saving === service._id}>
                  {saving === service._id ? "Saving..." : "Save service"}
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
