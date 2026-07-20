import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { SignOutButton } from "@/components/SignOutButton";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile();

  const nav =
    profile.role === "admin"
      ? [
          { href: "/app", label: "Overview" },
          { href: "/app/admin/blocks", label: "Blocks" },
          { href: "/app/admin/people", label: "People" },
          { href: "/app/admin/rules", label: "Rules" },
          { href: "/app/admin/weeks", label: "Weeks" },
          { href: "/app/teacher/offerings", label: "Offerings" },
        ]
      : profile.role === "teacher"
        ? [
            { href: "/app", label: "Overview" },
            { href: "/app/teacher/offerings", label: "My offerings" },
            { href: "/app/teacher/roster", label: "Roster" },
          ]
        : [{ href: "/app/schedule", label: "My week" }];

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex items-center gap-4 border-b border-[var(--line)] bg-[var(--surface)]/90 px-4 py-3 backdrop-blur md:px-6">
        <Link
          href={profile.role === "student" ? "/app/schedule" : "/app"}
          className="font-display text-2xl text-[var(--brand)]"
        >
          Skedulr
        </Link>
        <nav className="flex flex-1 flex-wrap items-center gap-1 md:gap-2">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--muted)] hover:bg-white hover:text-[var(--ink)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-[var(--muted)] sm:inline">
            {profile.display_name}
            <span className="ml-1 opacity-70">({profile.role})</span>
          </span>
          <SignOutButton />
        </div>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
