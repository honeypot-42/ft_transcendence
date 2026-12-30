import type { User } from '../auth/auth-context';

interface AvatarProps {
  user: Pick<User, 'username' | 'display_name' | 'avatar_url'>;
}

// 'Ana García' -> 'AG'. The spread keeps an emoji in one piece
function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('')
    .toUpperCase();
}

export function Avatar({ user }: AvatarProps) {
  if (user.avatar_url) {
    return (
      <img src={user.avatar_url} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-accent/30 bg-accent-subtle text-sm font-semibold text-accent"
    >
      {initials(user.display_name ?? user.username)}
    </span>
  );
}
