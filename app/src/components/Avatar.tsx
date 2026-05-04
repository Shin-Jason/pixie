import type { User } from "../data/types";

export default function Avatar({
  user,
  size = 32,
}: {
  user: User | undefined;
  size?: number;
}) {
  if (!user) return null;
  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={user.username}
        className="rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const initial = (user.name || user.username).charAt(0).toUpperCase();
  return (
    <div
      className="flex items-center justify-center rounded-full font-semibold text-gray-700"
      style={{
        width: size,
        height: size,
        background: user.avatarColor,
        fontSize: size * 0.45,
      }}
    >
      {initial}
    </div>
  );
}
