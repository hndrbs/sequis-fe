import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'

import { AuthCard } from '#/components/auth-card'
import { TextField } from '#/components/text-field'
import { login } from '#/lib/auth'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { registered?: boolean } => ({
    registered:
      search.registered === true ||
      search.registered === 'true' ||
      search.registered === 1 ||
      search.registered === '1'
        ? true
        : undefined,
  }),
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const search = Route.useSearch()
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('')

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: async () => {
      await navigate({ to: '/' })
    },
  })

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    mutation.mutate({ userName: userName.trim(), password })
  }

  return (
    <AuthCard
      title="Sign in"
      subtitle="Enter your credentials to access your account."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="link link-primary font-medium">
            Create one
          </Link>
        </>
      }
    >
      {search.registered && (
        <div role="status" className="alert alert-success mb-4 text-sm">
          <span>Account created. Please sign in.</span>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <TextField
          id="username"
          name="userName"
          label="Username"
          type="text"
          autoComplete="username"
          placeholder="your-username"
          required
          value={userName}
          onChange={(event) => setUserName(event.target.value)}
        />
        <TextField
          id="password"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {mutation.isError && (
          <div role="alert" className="alert alert-error text-sm">
            <span>{mutation.error.message}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={mutation.isPending}
          className="btn btn-primary w-full"
        >
          {mutation.isPending && (
            <span className="loading loading-spinner loading-sm" />
          )}
          {mutation.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthCard>
  )
}
