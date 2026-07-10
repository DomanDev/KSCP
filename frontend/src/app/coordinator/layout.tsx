import CoordinatorSidebar from "@/components/layout/CoordinatorSidebar";

export default function CoordinatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#f7f3eb] text-slate-900">
      <CoordinatorSidebar />

      <section className="min-h-screen pl-64">
        <div className="mx-auto max-w-7xl px-8 py-8">{children}</div>
      </section>
    </main>
  );
}