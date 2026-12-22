import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'

import { AuthCard } from '#/components/auth-card'
import { TextField } from '#/components/text-field'
import { register } from '#/lib/auth'
import type { RegisterInput } from '#/lib/auth'

export const Route = createFileRoute('/register')({
  component: RegisterPage,
})

function RegisterPage() {
  const navigate = useNavigate()
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: register,
    onSuccess: async (session) => {
      if (session) {
        await navigate({ to: '/' })
      } else {
        await navigate({ to: '/login', search: { registered: true } })
      }
    },
  })

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.')
      return
    }

    setFormError(null)
    const input: RegisterInput = {
      userName: userName.trim(),
      password,
    }
    mutation.mutate(input)
  }

  return (
    <AuthCard
      title="Create an account"
      subtitle="Fill in your details to get started."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="link link-primary font-medium">
            Sign in
          </Link>
        </>
      }
    >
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
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <TextField
          id="confirm-password"
          name="confirmPassword"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />

        {(formError ?? mutation.error?.message) && (
          <div role="alert" className="alert alert-error text-sm">
            <span>{formError ?? mutation.error?.message}</span>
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
          {mutation.isPending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthCard>
  )
}
