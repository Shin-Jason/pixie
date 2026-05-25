import { NavLink } from "react-router-dom";
import { useStore } from "../data/store";

const tabs = [
  { to: "/", label: "Home", icon: FeedIcon, key: "feed" as const },
  {
    to: "/notifications",
    label: "Activity",
    icon: BellIcon,
    key: "activity" as const,
  },
  {
    to: "/profile",
    label: "Profile",
    icon: ProfileIcon,
    key: "profile" as const,
  },
];

export default function BottomNav() {
  const { unreadNotificationCount } = useStore();
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-3">
      <ul className="pointer-events-auto flex items-center gap-1 rounded-full border border-cream-300/70 bg-white/90 px-2 py-1.5 shadow-nav backdrop-blur-md">
        {tabs.map(({ to, label, icon: Icon, key }) => {
          const showDot = key === "activity" && unreadNotificationCount > 0;
          return (
            <li key={to}>
              <NavLink
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-moss-700 text-cream-50"
                      : "text-ink-700 hover:bg-cream-100"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="relative">
                      <Icon active={isActive} />
                      {showDot && (
                        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-clay-500 ring-2 ring-white" />
                      )}
                    </span>
                    <span className={isActive ? "inline" : "hidden sm:inline"}>
                      {label}
                    </span>
                  </>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function FeedIcon({ active }: { active: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-7h-6v7H5a2 2 0 0 1-2-2v-9z"
        stroke="currentColor"
        strokeWidth={active ? 2.2 : 1.7}
        strokeLinejoin="round"
        fill={active ? "currentColor" : "none"}
        fillOpacity={active ? 0.18 : 0}
      />
    </svg>
  );
}

function BellIcon({ active }: { active: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M6 9a6 6 0 1 1 12 0v3.4l1.6 2.6a1 1 0 0 1-.9 1.5H5.3a1 1 0 0 1-.9-1.5L6 12.4V9z"
        stroke="currentColor"
        strokeWidth={active ? 2.2 : 1.7}
        strokeLinejoin="round"
        fill={active ? "currentColor" : "none"}
        fillOpacity={active ? 0.18 : 0}
      />
      <path
        d="M10 19a2 2 0 0 0 4 0"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </svg>
  );
}

function ProfileIcon({ active }: { active: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle
        cx="12"
        cy="8"
        r="3.5"
        stroke="currentColor"
        strokeWidth={active ? 2.2 : 1.7}
      />
      <path
        d="M4.5 20.5c0-3.6 3.4-6.5 7.5-6.5s7.5 2.9 7.5 6.5"
        stroke="currentColor"
        strokeWidth={active ? 2.2 : 1.7}
        strokeLinecap="round"
      />
    </svg>
  );
}
