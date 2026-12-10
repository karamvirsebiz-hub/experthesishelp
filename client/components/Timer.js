"use client";
import { useEffect, useState } from "react";

export default function Timer() {
  const [left, setLeft] = useState(1500);
  const [run, setRun] = useState(false);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, [run]);

  useEffect(() => { if (left <= 0) { setRun(false); setDone(true); setLeft(0); } }, [left]);

  const set = (m) => { setRun(false); setStarted(false); setDone(false); setLeft(m * 60); };
  const fm = String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");

  return (
    <section>
      <h2 id="tool" className="rv">Free Study Timer</h2>
      <p className="sub">Stay focused with the Pomodoro method while you write.</p>
      <div className="box tool rv">
        <div className="tm">{fm}</div>
        <div className="seg" style={{ maxWidth: 420 }}>
          <button onClick={() => set(25)}>Focus 25</button>
          <button onClick={() => set(5)}>Break 5</button>
          <button className="on" onClick={() => { setRun(!run); setStarted(true); setDone(false); }}>
            {run ? "Pause" : started ? "Resume" : "Start"}
          </button>
          <button onClick={() => set(25)}>Reset</button>
        </div>
        <div className="sub" style={{ margin: 0 }}>{done ? "Time is up! Take a short break 🎉" : ""}</div>
      </div>
    </section>
  );
}
