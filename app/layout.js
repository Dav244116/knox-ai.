import "./globals.css";

export const metadata = {
  title: "KNOX AI",
  description: "Your intelligent AI assistant.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}