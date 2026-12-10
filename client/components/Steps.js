const STEPS = [
  ["01", "Get a quote", "Use the calculator and submit your request."],
  ["02", "Expert match", "We pair you with a subject specialist."],
  ["03", "Collaborate", "Drafts, feedback and revisions with you."],
  ["04", "Final delivery", "Polished files plus an originality report."],
];

export default function Steps() {
  return (
    <section>
      <h2 id="how" className="rv">How it works</h2>
      <div className="stp rv">
        {STEPS.map(([n, t, d]) => (
          <div className="box" key={n}><i>{n}</i><h3>{t}</h3><p className="sub">{d}</p></div>
        ))}
      </div>
    </section>
  );
}
