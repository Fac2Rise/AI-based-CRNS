import { UMTIcon } from "@/components/app-sidebar.tsx"
import { LoginForm } from "@/components/login-form"
import { Slideshow } from "@/components/ui/slideshow.tsx"

export default function LoginPage() {

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <a href="#" className="flex items-center gap-2 font-medium font-geist">
            <UMTIcon className="h-8 w-10" />
            Universiti Malaysia Terengganu
          </a>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <LoginForm />
          </div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block">
        <Slideshow className="absolute inset-0 h-full w-full autoplay" objectPosition="left" />
      </div>
    </div>
  )
}
