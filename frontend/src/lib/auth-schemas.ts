import { z } from 'zod';

const byteLength = (value: string): number => new TextEncoder().encode(value).length;

const email = z.string().trim().pipe(z.email('Enter a valid email').max(255));

const password = z.string().refine((value) => byteLength(value) <= 72, {
  message: 'Password is too long (accents and emojis count as more than one character)',
});

export const loginSchema = z.object({
  email,
  password: password.min(1, 'Enter your password'),
});

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'At least 3 characters')
    .max(50, 'At most 50 characters')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Only letters, numbers, _ and -'),
  email,
  password: password.min(10, 'At least 10 characters'),
});

export type LoginForm = z.infer<typeof loginSchema>;
export type RegisterForm = z.infer<typeof registerSchema>;
