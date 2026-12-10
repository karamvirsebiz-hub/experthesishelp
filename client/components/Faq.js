import { FAQS } from "@/lib/data";

export default function Faq() {
  return (
    <section>
      <h2 id="faq" className="rv">FAQ</h2>
      {FAQS.map(([q, a]) => (
        <details key={q}><summary>{q}</summary><p>{a}</p></details>
      ))}
    </section>
  );
}
