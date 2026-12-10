export const metadata = { title: "Payment cancelled – Expert Thesis Help" };

export default function Cancel() {
  return (
    <div className="w" style={{ padding: "80px 18px", textAlign: "center" }}>
      <div className="box">
        <div style={{ fontSize: "3rem" }}>↩️</div>
        <h1 style={{ fontSize: "2rem" }}>Payment cancelled</h1>
        <p className="sub">No charge was made. You can return to your dashboard or start checkout again.</p>
        <a href="/dashboard"><button className="btn">Back to dashboard</button></a>
        <p><a href="/#inq">Return to inquiries</a></p>
      </div>
    </div>
  );
}
