import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "Porsi • Jurnal makan",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
