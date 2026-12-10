import { EMAIL } from "@/lib/data";

export default function Footer() {
  return (
    <footer>
      <div className="w">
        <div className="fg">
          <div>
            <a className="lg" href="#top" style={{ fontSize: "1.3rem" }}>📚 Scholar<span>Edge</span></a>
            <p style={{ fontSize: ".9rem" }}>Academic research support for scholars across the globe. Guidance, editing and analysis you can trust.</p>
          </div>
          <div><h4>Services</h4><a href="#calc">Proposal Development</a><a href="#calc">Literature Review</a><a href="#calc">Manuscript Editing</a><a href="#calc">Statistics</a></div>
          <div><h4>Company</h4><a href="#how">How it works</a><a href="#subj">Subjects</a><a href="#faq">FAQ</a><a href="#inq">Contact</a></div>
          <div><h4>Contact</h4><a href={"mailto:" + EMAIL}>{EMAIL}</a><a href="#">+00 000 000 0000</a><a href="#">Mon–Sat · 9am–9pm</a></div>
        </div>
        <div className="fb">© 2026 ScholarEdge. All rights reserved. · Services are guidance and reference material; users must follow their institution&apos;s academic integrity policy.</div>
      </div>
    </footer>
  );
}
