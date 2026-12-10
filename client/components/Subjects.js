"use client";
import { useState } from "react";
import { SB, fx } from "@/lib/data";

export default function Subjects({ cur, onPick, catalog = [] }) {
  const [cs, setCs] = useState("All");

  const tilt = (e) => {
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateY(${x * 18}deg) rotateX(${-y * 18}deg) translateY(-4px)`;
  };
  const reset = (e) => (e.currentTarget.style.transform = "");

  return (
    <section>
      <h2 id="subj" className="rv">Explore by Subject</h2>
      <p className="sub">Tap a discipline to filter. Click a card to start a quote.</p>
      <div className="chips">
        {["All", ...catalog.map((item) => item.name)].map((s) => (
          <button key={s} className={"chip" + (s === cs ? " on" : "")} onClick={() => setCs(s)}>{s}</button>
        ))}
      </div>
      <div className="gr">
        {catalog.filter((item) => cs === "All" || item.name === cs).map((item) => {
          const icon = SB[item.name]?.[0] || "📚";
          const activePrices = item.packages.filter((plan) => plan.active).map((plan) => plan.priceUsd);
          const startingPrice = activePrices.length ? Math.min(...activePrices) : null;
          return (
          <div key={item._id || item.name} className="sc" onPointerMove={tilt} onPointerLeave={reset} onClick={() => onPick(item.name)}>
            <span className="ic">{icon}</span>
            <h3>{item.name}</h3>
            <p>{item.description || "Explore our available support packages."}</p>
            <p>{startingPrice == null ? "Packages being updated" : <>Starting from <b>{fx(startingPrice, cur)} {cur}</b></>}</p>
          </div>
          );
        })}
        {!catalog.length && <p className="sub">Subjects are unavailable until the server is connected.</p>}
      </div>
    </section>
  );
}
