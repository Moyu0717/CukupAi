export const metadata = { title: "CukupAI", description: "Your financial lifeline for everyday life" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
