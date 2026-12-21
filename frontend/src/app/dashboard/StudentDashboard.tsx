import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AnimatedCircularProgressBar } from "@/components/progressBar.tsx"
import { cn } from "@/lib/utils"

type StepStatus = "completed" | "current" | "upcoming"

interface NextStepItem {
  number: number
  title: string
  description: string
  status: StepStatus
  statusLabel: string
  actionLabel: string
  url: string
}

const NEXT_STEPS: NextStepItem[] = [
  {
    number: 1,
    title: "Personal Details",
    description:
      "Confirm your full name, matric number, and convocation details.",
    status: "completed",
    statusLabel: "Completed",
    actionLabel: "View",
    url: "/personalDetails",
  },
  {
    number: 2,
    title: "Intake",
    description:
      "Upload your reference photos and record how to pronounce your name.",
    status: "current",
    statusLabel: "Up next",
    actionLabel: "Continue",
    url: "/intake",
  },
  {
    number: 3,
    title: "Review",
    description:
      "Check your submitted photos, pronunciation, and record before convocation.",
    status: "upcoming",
    statusLabel: "Upcoming",
    actionLabel: "Review",
    url: "/review",
  },
]

export default function StudentDashboard() {

  const [progressBarValue, setProgressBarValue] = useState(0);
  const studentName = localStorage.getItem("studentName") || "Student";

  useEffect(() => {
      const handleIncrement = (prev: number) => {
      if (prev === 100) {
          return 0;
      }
      return prev + 10;
      };
      setProgressBarValue(handleIncrement);
      const interval = setInterval(() => setProgressBarValue(handleIncrement), 2000);
      return () => clearInterval(interval);
  }, []);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Student intake" },
            { label: "Dashboard" },
          ]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] lg:h-[calc(100svh-3.5rem)] px-4 sm:px-6 py-4 gap-8 overflow-y-auto">
          {/* Top section (~2/5 height): welcome header + horizontal container */}
            <div className="shrink-0 lg:flex-[2] w-full min-h-0 lg:min-h-72 flex flex-col gap-4">
                <div className="shrink-0 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-col gap-4">
                        <p className="text-xs font-semibold tracking-wider text-[#663D6A]">
                        YOUR GRADUATION JOURNEY STARTS HERE
                        </p>
                        <h1 className="text-2xl font-bold">
                        Welcome, {studentName}!
                        </h1>
                        <p className="text-sm text-muted-foreground">
                        A new chapter is waiting. Let&apos;s get your student profile
                        ready.
                        </p>
                    </div>
                </div>

                {/* Horizontal container */}
                <div className="flex-1 w-full min-h-40 lg:min-h-44 rounded-xl border bg-card p-5 sm:p-6 flex items-center justify-between gap-4 sm:gap-6 overflow-hidden shadow-xs" >
                   <div className="min-w-0">
                      <h1 className="text-2xl font-bold py-1">Make it yours, one step at a time. </h1>
                      <p className="text-sm text-muted-foreground">
                        You've completed your personal details. Next, add your referene photos and pronunciation. 
                      </p>


                    </div>
                  
                    <AnimatedCircularProgressBar
                        max={100}
                        min={0}
                        value={progressBarValue}
                        gaugePrimaryColor="#663DA6"
                        gaugeSecondaryColor="rgba(0, 0, 0, 0.1)"
                        className="h-28 w-28 lg:h-full lg:max-h-40 lg:w-auto max-w-full text-xl xl:text-2xl"
                    />
                </div>
            </div>

          {/* Bottom section (~3/5 height): 3/4 left + 1/4 right */}
          <div className="flex-1 lg:flex-[3] w-full min-h-[60svh] lg:min-h-80 grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-3 w-full min-w-0 min-h-64 lg:min-h-0 rounded-xl border bg-card p-5 sm:p-6 flex flex-col gap-5 shadow-xs">
              <div>
                <h2 className="text-lg font-semibold">Your next steps</h2>
              </div>

              <ol className="flex flex-col">
                {NEXT_STEPS.map((step, index) => {
                  const isLast = index === NEXT_STEPS.length - 1
                  const isCompleted = step.status === "completed"
                  const isCurrent = step.status === "current"

                  return (
                    <li key={step.number} className="relative flex gap-4">
                      {/* Step indicator and connector line */}
                      <div className="flex flex-col items-center pt-3.5 sm:pt-4">
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                            isCompleted &&
                              "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
                            isCurrent &&
                              "border-[#663DA6] bg-[#663DA6] text-white",
                            !isCompleted &&
                              !isCurrent &&
                              "border-border bg-muted text-muted-foreground"
                          )}
                        >
                          {step.number}
                        </span>
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "mt-2 -mb-1.5 sm:-mb-2 w-px flex-1",
                              isCompleted
                                ? "bg-emerald-200 dark:bg-emerald-800"
                                : "bg-border"
                            )}
                          />
                        )}
                      </div>

                      {/* Step content */}
                      <div className={cn("min-w-0 flex-1", !isLast && "pb-4")}>
                        <div
                          className={cn(
                            "flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4",
                            isCurrent
                              ? "border-[#663DA6]/30 bg-[#663DA6]/[0.04] dark:bg-[#663DA6]/15"
                              : "border-border/70 bg-background/50"
                          )}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-foreground sm:text-base">
                                {step.title}
                              </h3>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[0.6875rem] font-medium",
                                  isCompleted &&
                                    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
                                  isCurrent &&
                                    "border-[#663DA6]/30 bg-[#663DA6]/10 text-[#663DA6] dark:bg-[#663DA6]/25 dark:text-purple-200",
                                  !isCompleted &&
                                    !isCurrent &&
                                    "border-border bg-muted/60 text-muted-foreground"
                                )}
                              >
                                {step.statusLabel}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {step.description}
                            </p>
                          </div>

                          <Link
                            to={step.url}
                            className={cn(
                              buttonVariants({
                                variant: isCurrent ? "default" : "outline",
                                size: "lg",
                              }),
                              "shrink-0 self-start sm:self-center",
                              isCurrent &&
                                "bg-[#663DA6] text-white hover:bg-[#55318c]"
                            )}
                          >
                            {step.actionLabel}
                          </Link>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>

            
            <div className="lg:col-span-1 w-full min-w-0 min-h-64 lg:min-h-0 rounded-xl border bg-card p-5 sm:p-6 flex flex-col shadow-xs gap-4">
              <h2 className="text-lg font-semibold">Your Student Record</h2>
              <div className="flex flex-col gap-0.5">
                <p className="text-sm text-muted-foreground">
                  Matric Number
                </p>
                <p>S76123</p>
              </div>

              <div className="flex flex-col gap-0.5">
                <p className="text-sm text-muted-foreground">
                  Programme of Study
                </p>
                <p>Bachelor of Science in Computer Science</p>
              </div>

              <div className="flex flex-col gap-0.5">
                <p className="text-sm text-muted-foreground">
                  Faculty
                </p>
                <p>Faculty of Computer Science and Mathematics</p>
              </div>

              <div className="flex flex-col gap-0.5">
                <p className="text-sm text-muted-foreground">
                  Graduation Year
                </p>
                <p>2028</p>
              </div>
            </div>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}