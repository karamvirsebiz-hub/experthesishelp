"use client";

import { useEffect, useState } from "react";
import {
  getAdminPricing,
  createAdminSubject,
  updateAdminSubject,
} from "@/lib/api";

const packageDefaults = [
  { key: "demo", name: "Demo", description: "", priceUsd: 0, active: false },
  { key: "basic", name: "Basic", description: "", priceUsd: 0, active: false },
  { key: "complete", name: "Final", description: "", priceUsd: 0, active: false },
];

export default function PricingManager({ apiKey }) {
  const [subjects, setSubjects] = useState([]);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadPricing();
  }, [apiKey]);

  async function loadPricing() {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminPricing(apiKey);
      setSubjects(data.subjects);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateSubject(id, field, value) {
    setSubjects((current) => current.map((subject) =>
      subject._id === id ? { ...subject, [field]: value } : subject
    ));
  }

  function updatePackage(subjectId, packageKey, field, value) {
    setSubjects((current) => current.map((subject) =>
      subject._id === subjectId
        ? {
          ...subject,
          packages: subject.packages.map((item) =>
            item.key === packageKey ? { ...item, [field]: value } : item
          ),
        }
        : subject
    ));
  }

  async function saveSubject(subject) {
    setSaving(subject._id);
    setError("");
    setMessage("");
    if (subject.packages.some((item) =>
      item.priceUsd === "" || !Number.isFinite(Number(item.priceUsd)) || Number(item.priceUsd) < 0 || Number(item.priceUsd) > 100000
    )) {
      setError("Enter a valid USD price between 0 and 100,000 for each package.");
      setSaving("");
      return;
    }
    try {
      const payload = {
        ...subject,
        packages: subject.packages.map((item) => ({ ...item, priceUsd: Number(item.priceUsd) })),
      };
      const data = await updateAdminSubject(apiKey, subject._id, payload);
      setSubjects(data.subjects);
      setMessage(`${subject.name} pricing saved.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  async function addSubject(event) {
    event.preventDefault();
    setSaving("new");
    setError("");
    setMessage("");
    try {
      const data = await createAdminSubject(apiKey, {
        name: newName,
        description: newDescription,
        packages: packageDefaults,
      });
      setSubjects(data.subjects);
      setNewName("");
      setNewDescription("");
      setMessage(`${newName} added. Set its prices before enabling packages.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  return (
    <div className="admin-pricing">
      <section className="admin-panel admin-pricing-intro">
        <div>
          <h2>Subject packages and prices</h2>
          <p>Set a separate USD price and description for Demo, Basic, and Final. Enabled prices are converted using the website currency rates.</p>
        </div>
      </section>

      {error && <div className="admin-error">{error}</div>}
      {message && <div className="admin-success">{message}</div>}

      <form className="admin-panel admin-add-subject" onSubmit={addSubject}>
        <div>
          <h2>Add a subject</h2>
          <p>New subjects start with all three packages disabled until you set prices.</p>
        </div>
        <div className="admin-add-subject-fields">
          <input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Subject name"
            minLength={2}
            maxLength={80}
            required
          />
          <input
            value={newDescription}
            onChange={(event) => setNewDescription(event.target.value)}
            placeholder="Short subject description (optional)"
            maxLength={300}
          />
          <button className="btn" type="submit" disabled={saving === "new"}>
            {saving === "new" ? "Adding..." : "Add subject"}
          </button>
        </div>
      </form>

      {loading ? (
        <section className="admin-panel"><p className="admin-empty">Loading pricing...</p></section>
      ) : (
        <div className="admin-pricing-list">
          {subjects.map((subject) => (
            <section className="admin-panel admin-subject-card" key={subject._id}>
              <div className="admin-subject-heading">
                <div>
                  <input
                    className="admin-subject-name"
                    value={subject.name}
                    onChange={(event) => updateSubject(subject._id, "name", event.target.value)}
                    aria-label="Subject name"
                    minLength={2}
                    maxLength={80}
                  />
                  <input
                    className="admin-subject-description"
                    value={subject.description || ""}
                    onChange={(event) => updateSubject(subject._id, "description", event.target.value)}
                    placeholder="Subject description"
                    maxLength={300}
                    aria-label="Subject description"
                  />
                </div>
                <button className="btn admin-save-pricing" onClick={() => saveSubject(subject)} disabled={saving === subject._id}>
                  {saving === subject._id ? "Saving..." : "Save subject"}
                </button>
              </div>

              <div className="admin-package-edit-grid">
                {subject.packages.map((item) => (
                  <div className="admin-package-edit" key={item.key}>
                    <div className="admin-package-edit-title">
                      <strong>{item.name}</strong>
                      <label>
                        <input
                          type="checkbox"
                          checked={item.active}
                          onChange={(event) => updatePackage(subject._id, item.key, "active", event.target.checked)}
                        />
                        Available to customers
                      </label>
                    </div>
                    <label className="l">Price (USD)</label>
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="0.01"
                      value={item.priceUsd ?? ""}
                      onChange={(event) => updatePackage(subject._id, item.key, "priceUsd", event.target.value)}
                    />
                    <label className="l">What is included?</label>
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={item.description}
                      onChange={(event) => updatePackage(subject._id, item.key, "description", event.target.value)}
                      placeholder={`${item.name} package details`}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
          {!subjects.length && <section className="admin-panel"><p className="admin-empty">No subjects yet. Add one above.</p></section>}
        </div>
      )}
    </div>
  );
}
