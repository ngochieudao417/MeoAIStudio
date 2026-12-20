import './layout.css';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="app-wrap">{children}</div>
    </>
  );
}
