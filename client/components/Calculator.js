"use client";
import { useEffect, useState } from "react";
import { fx } from "@/lib/data";
import { downloadPdf, downloadWord } from "@/lib/demoProjectPackage";

const PACKAGE_KEYS = ["demo", "basic", "complete"];

export default function Calculator({ catalog, catalogError, cur, subject, setSubject, setQuote, onRequest }) {
  const [packageKey, setPackageKey] = useState("demo");
  const [downloadBusy, setDownloadBusy] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const selectedSubject = catalog.find((item) => item.name === subject);
  const packages = PACKAGE_KEYS.map((key) => selectedSubject?.packages.find((item) => item.key === key)).filter(Boolean);
  const selectedPackage = packages.find((item) => item.key === packageKey && item.active);
  const summary = selectedPackage
    ? `Subject: ${subject}\nPackage: ${selectedPackage.name}\n${selectedPackage.description}\nPrice: ${fx(selectedPackage.priceUsd, cur)} ${cur}`
    : `Subject: ${subject}\nChoose an available package to see its price.`;

  useEffect(() => {
    setQuote({
      summary,
      service: selectedPackage?.name || "",
      data: selectedPackage ? {
        service: selectedPackage.name,
        subject,
        packageId: selectedPackage.key,
        level: "Master's",
        amount: 1,
        turnaround: "14+ days",
        addons: [],
        currency: cur,
      } : null,
    });
  }, [summary, selectedPackage, subject, cur, setQuote]);

  async function downloadPackage(format) {
    setDownloadBusy(format);
    setDownloadError("");
    try {
      if (format === "pdf") await downloadPdf(subject);
      else await downloadWord(subject);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "Could not create the download.");
    } finally {
      setDownloadBusy("");
    }
  }

  return (
    <section>
      <h2 id="calc" className="rv">Choose your support package</h2>
      <p className="sub">Compare the three options for your subject and choose what works for you.</p>
      {catalogError && <p className="package-error">Could not load live package pricing: {catalogError}</p>}
      <div className="package-picker rv">
        <div className="package-subject">
          <label className="l" htmlFor="package-subject">Subject area</label>
          <select
            id="package-subject"
            value={subject}
            onChange={(event) => {
              setSubject(event.target.value);
              setPackageKey("demo");
            }}
            disabled={!catalog.length}
          >
            {catalog.map((item) => <option value={item.name} key={item._id || item.name}>{item.name}</option>)}
          </select>
        </div>
        <div className="package-grid">
          {packages.map((item) => {
            const available = item.active;
            return (
              <button
                type="button"
                key={item.key}
                className={`package-card ${packageKey === item.key && available ? "selected" : ""} ${!available ? "unavailable" : ""}`}
                onClick={() => available && setPackageKey(item.key)}
                disabled={!available}
              >
                <span className="package-icon">{item.key === "demo" ? "◉" : item.key === "basic" ? "◇" : "✦"}</span>
                <strong>{item.name}</strong>
                <span className="package-price">{available ? `${fx(item.priceUsd, cur)} ${cur}` : "Coming soon"}</span>
                <span className="package-description">{item.description || "Details coming soon."}</span>
                {packageKey === item.key && available && <span className="package-selected">Selected</span>}
              </button>
            );
          })}
          {!packages.length && <p className="sub">Package options are loading. Please try again shortly.</p>}
        </div>
        <div className="package-total">
          <div>
            <span className="l">Currency</span>
            <strong>INR</strong>
          </div>
          <div className="package-total-price">
            <span>Your selected package</span>
            <strong>{selectedPackage ? `${fx(selectedPackage.priceUsd, cur)} ${cur}` : "Select an available package"}</strong>
          </div>
          <button className="btn" disabled={!selectedPackage} onClick={onRequest}>Continue with this package</button>
        </div>
        {selectedPackage?.key === "demo" && (
          <div className="package-downloads">
            <p>Download the 75-100 page Demo project package before continuing.</p>
            <div>
              <button type="button" className="package-download-button" disabled={Boolean(downloadBusy)} onClick={() => downloadPackage("pdf")}>
                {downloadBusy === "pdf" ? "Preparing PDF..." : "Download PDF"}
              </button>
              <button type="button" className="package-download-button" disabled={Boolean(downloadBusy)} onClick={() => downloadPackage("docx")}>
                {downloadBusy === "docx" ? "Preparing Word..." : "Download Word"}
              </button>
            </div>
            {downloadError && <p className="package-error" role="alert">{downloadError}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
