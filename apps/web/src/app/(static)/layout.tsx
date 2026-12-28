import "lenis/dist/lenis.css";
import "./landing.css";
export default function StaticLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <main className="landing">{children}</main>;
}
