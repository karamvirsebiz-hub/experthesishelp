import "./globals.css";

export const metadata = {
  title: "Expert Thesis Help Admin",
  description: "ScholarEdge administration workspace.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default function AdminLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
