import "./globals.css";

export const metadata = {
  title: "Expert Thesis Help",
  description: "Proposal development, literature review, manuscript editing, statistics and viva coaching for PhD and Master's scholars worldwide.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
