import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export default function PersonalDetails() {

    const studentName = localStorage.getItem("studentName") || "Student";

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Student intake" },
            { label: "Personal Details" },
          ]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] lg:h-[calc(100svh-3.5rem)] px-4 sm:px-6 py-4 gap-8 overflow-y-auto">
          {studentName}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
