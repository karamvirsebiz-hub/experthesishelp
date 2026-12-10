const levels = ["Undergraduate", "Postgraduate", "M.Tech", "MBA", "PhD"];
const disciplines = [
  "Engineering",
  "Computer Science & IT",
  "Management & MBA",
  "Finance & Commerce",
  "Science & Mathematics",
  "Agriculture",
  "Medical Sciences",
  "Education",
  "Arts & Humanities",
];
const supportAreas = [
  "Thesis and dissertation coaching, topic selection and proposal planning",
  "Literature reviews, research gaps and methodology guidance",
  "Data collection planning, analysis and statistics support",
  "SPSS, MATLAB and Python guidance for your own research",
  "Case studies, technical reports and project documentation feedback",
  "Presentation support, proofreading and editing of your own draft",
  "Citation checks and help understanding originality reports",
];

export default function AcademicSupport() {
  return (
    <section className="academic-support" aria-labelledby="academic-support-heading">
      <div className="academic-support-main">
        <div className="academic-support-intro">
          <span className="academic-support-kicker">Guidance for your own work</span>
          <h2 id="academic-support-heading">Thesis help &amp; assignment assistance—with integrity</h2>
          <p>
            Get structured academic support across subjects and study levels. Our specialists help you
            understand your topic, organize your research and strengthen your own academic work.
          </p>
          <p>
            From topic selection to final-report planning, we focus on clear, accurate guidance,
            confidentiality and agreed timelines.
          </p>
          <div className="academic-support-levels" aria-label="Study levels supported">
            {levels.map((level) => <span key={level}>{level}</span>)}
          </div>
          <div className="academic-support-actions">
            <a className="cta" href="/services">Explore services</a>
            <a href="/#inq">Talk to a specialist</a>
          </div>
        </div>

        <div className="academic-support-panel">
          <h3>How we can support you</h3>
          <ul>
            {supportAreas.map((area) => <li key={area}>{area}</li>)}
          </ul>
        </div>
      </div>

      <div className="academic-support-disciplines">
        <h3>Subject specialists across disciplines</h3>
        <div className="academic-support-tags">
          {disciplines.map((discipline) => <span key={discipline}>{discipline}</span>)}
        </div>
      </div>

      <p className="academic-support-integrity">
        Assignment assistance means coaching, editing and feedback—not completed work for submission.
        We do not write assignments, thesis chapters or dissertations for students to submit as their own.
      </p>
    </section>
  );
}
