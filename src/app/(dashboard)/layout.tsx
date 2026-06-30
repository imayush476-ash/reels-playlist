import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/get-session";
import { Sidebar } from "@/components/nav/sidebar";
import { Topbar } from "@/components/nav/topbar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col">
        <Topbar name={session.user.name} email={session.user.email} image={session.user.image} />
        <main className="flex-1 bg-secondary/10 p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
