import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  robots: { index: false, follow: false },
  title: "EXPIM · Аналитика маркетплейсов",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
