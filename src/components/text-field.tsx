import type { InputHTMLAttributes } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
}

export function TextField({ label, id, name, ...props }: TextFieldProps) {
  const inputId = id ?? name

  return (
    <label className="block" htmlFor={inputId}>
      <span className="label">{label}</span>
      <input id={inputId} name={name} className="input w-full" {...props} />
    </label>
  )
}
