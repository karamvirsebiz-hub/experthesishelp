"use client";
import { useEffect, useRef, useState } from "react";

function Counter({ n, plus, label }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => { i++; setV(Math.round((n * i) / 30)); if (i >= 30) clearInterval(t); }, 30);
    return () => clearInterval(t);
  }, [n]);
  return <div><b>{v}{plus && v === n ? "+" : ""}</b><small>{label}</small></div>;
}

export default function Hero() {
  const bk = useRef(null);
  const mouse = useRef(null);

  // 3D book: auto-spins, follows the pointer when hovering
  useEffect(() => {
    let ry = -25, rx = -12, raf;
    const loop = () => {
      const m = mouse.current;
      if (!m) { ry += 0.4; rx += (-12 - rx) * 0.05; }
      else { ry += (m.x - ry) * 0.08; rx += (m.y - rx) * 0.08; }
      if (bk.current) bk.current.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    mouse.current = { x: ((e.clientX - r.left) / r.width - 0.5) * 160, y: -((e.clientY - r.top) / r.height - 0.5) * 60 };
  };

  return (
    <section className="hero">
      <div>
        <h1>Your research, <em>guided</em> by experts</h1>
        <p>Proposal development, literature review support, manuscript editing, statistics and viva coaching for PhD and Master&apos;s scholars in every discipline, worldwide.</p>
        <a href="#calc"><button className="btn">Calculate my price →</button></a>{" "}
        <a href="#subj"><button className="btn o">Browse subjects</button></a>
        <div className="st">
          <Counter n={50} plus label="Subject areas" />
          <Counter n={24} label="Hours fastest" />
          <Counter n={6} label="Currencies" />
        </div>
      </div>
      <div className="stage" onPointerMove={onMove} onPointerLeave={() => (mouse.current = null)}>
        <span className="fl" style={{ left: "6%", top: "12%" }}>✏️</span>
        <span className="fl" style={{ right: "8%", top: "6%", animationDelay: ".8s" }}>🔬</span>
        <span className="fl" style={{ left: "10%", bottom: "8%", animationDelay: "1.6s" }}>📐</span>
        <span className="fl" style={{ right: "6%", bottom: "12%", animationDelay: "2.4s" }}>🎓</span>
        <div className="bk" ref={bk}>
          <div className="fr"><span style={{ fontSize: "2rem" }}>📖</span>RESEARCH<br />HANDBOOK</div>
          <div className="bc" /><div className="sp" /><div className="pg" /><div className="tp" />
        </div>
      </div>
    </section>
  );
}
