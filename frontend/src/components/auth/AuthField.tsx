import type { UseFormRegisterReturn } from 'react-hook-form';

interface AuthFieldProps {
  label: string;
  type: string;
  autoComplete: string;
  error?: string;
  registration: UseFormRegisterReturn;
}

export function AuthField({ label, type, autoComplete, error, registration }: AuthFieldProps) {
  const id = registration.name;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-t2">
        {label}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="w-full rounded-xs border border-line-control bg-page px-3 py-2 text-sm text-t1 outline-hidden focus:border-sea"
        {...registration}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
