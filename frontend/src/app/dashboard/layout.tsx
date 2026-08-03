import AdminTopHeader
  from "./_components/AdminTopHeader";
import Sidebar
  from "@/components/layout/Sidebar";


export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen overflow-x-hidden bg-[#f7f3eb] text-slate-900">
      <Sidebar />

      <section className="min-h-screen min-w-0 pt-16 xl:pl-64 xl:pt-0">
        <AdminTopHeader />

        <div className="mx-auto w-full max-w-[1600px] min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </section>
    </main>
  );
}