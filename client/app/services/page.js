"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getServices } from "@/lib/api";

const money = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(amount);

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getServices()
      .then(({ items }) => setServices(items))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Header />
      <main className="service-page w">
        <div className="service-page-heading">
          <span>ScholarEdge services</span>
          <h1>Support for your own research</h1>
          <p>Choose coaching, editing, or feedback packages. We work with your ideas and your own draft—we do not write academic work for submission.</p>
        </div>
        {error && <div className="package-error">{error}</div>}
        {loading ? (
          <p className="sub">Loading services...</p>
        ) : services.length ? (
          <div className="service-list">
            {services.map((service) => (
              <article className="service-list-card" key={service._id}>
                <div className="service-list-heading">
                  <span>{service.category}</span>
                  <h2>{service.title}</h2>
                  <p>{service.description}</p>
                </div>
                <div className="service-list-offer">
                  <div className="service-list-packages">
                    {service.packages.filter((item) => item.price >= 1).map((item) => (
                      <div className="service-list-package" key={item._id}>
                        <strong>{item.name}</strong>
                        <b>{money(item.price)}</b>
                        <span>{item.turnaround}</span>
                        {item.description && <p>{item.description}</p>}
                      </div>
                    ))}
                  </div>
                  <button
                    className="btn service-book-cta"
                    type="button"
                    onClick={() => window.dispatchEvent(new Event("scholaredge-auth-open"))}
                  >
                    Sign in to book
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="admin-panel service-empty">
            <h2>Services are being prepared</h2>
            <p>Our team is updating available support packages. Please check back soon.</p>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
