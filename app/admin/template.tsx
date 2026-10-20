// Remounts on every admin navigation, so each page settles in the same way.
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="a-page">{children}</div>;
}
