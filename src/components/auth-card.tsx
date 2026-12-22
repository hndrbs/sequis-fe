import type { ReactNode } from 'react'

interface AuthCardProps {
  title: string
  subtitle: string
  footer: ReactNode
  children: ReactNode
}

export function AuthCard({ title, subtitle, footer, children }: AuthCardProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm opacity-70">{subtitle}</p>
        </div>

        <div className="card bg-base-100 shadow-md">
          <div className="card-body">{children}</div>
        </div>

        <p className="mt-4 text-center text-sm opacity-70">{footer}</p>
      </div>
    </main>
  )
}
