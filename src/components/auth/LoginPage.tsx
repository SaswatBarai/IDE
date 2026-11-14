import { Check, SquareCode } from 'lucide-react'

import { FormMessage } from '@/components/auth/AuthFields'
import { AuthForm } from '@/components/auth/AuthForms'
import { useAuthStore } from '@/store/authStore'

const HIGHLIGHTS = [
  'C, C++, Java, JavaScript and Python',
  'Run your code against custom input',
  'A focused, distraction-free editor',
]

/**
 * Full-window entry page. Signing in here is the only way into the IDE (there
 * is no guest access). The user enters their email and receives a magic link.
 * Always white, independent of the IDE theme.
 */
export function LoginPage() {
  const notice = useAuthStore((s) => s.notice)

  return (
    <div data-auth-page className="flex h-full overflow-y-auto bg-white font-sans text-auth-ink [color-scheme:light]">
      {/* Left: quiet product panel (large screens only). */}
      <aside className="hidden w-[42%] max-w-[560px] shrink-0 flex-col justify-between border-r border-auth-line bg-[#f9fafb] p-12 lg:flex">
        <Brand />
        <div>
          <h2 className="max-w-[22ch] text-[28px] leading-[1.2] font-semibold tracking-[-0.02em]">
            Write, run and submit code in one workspace.
          </h2>
          <ul className="mt-8 flex flex-col gap-3.5">
            {HIGHLIGHTS.map((text) => (
              <li key={text} className="flex items-center gap-3 text-[14px] text-auth-muted">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-auth-input bg-white">
                  <Check className="size-3 text-auth-ink" strokeWidth={2.5} aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[12px] text-auth-muted">Coding assessment workspace</p>
      </aside>

      {/* Right: the form. */}
      <main className="flex min-h-full flex-1 flex-col px-6 py-8 sm:px-10">
        <div className="lg:hidden">
          <Brand />
        </div>

        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-10">
          <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.015em]">Sign in</h1>
          <p className="mt-1.5 mb-7 text-[14px] text-auth-muted">
            Enter your email and we'll send you a sign-in link. No password needed.
          </p>

          {notice && (
            <div className="mb-4">
              <FormMessage tone="success">{notice}</FormMessage>
            </div>
          )}

          {/* Always show the magic-link sign-in form; view switching is not needed. */}
          <AuthForm view="signin" onSwitch={() => undefined} />
        </div>
      </main>
    </div>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-[8px] bg-auth-ink text-white">
        <SquareCode className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.01em]">Workspace</span>
    </div>
  )
}
