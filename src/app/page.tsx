import type { Metadata } from "next";
import Link from "next/link";

const title = "Skedulr — Kids pick their week. Seats update live.";
const description =
  "A demo scheduling app for schools where students build their own week on iPads — live seat claiming, teacher offerings, and flexible school rules.";

export const metadata: Metadata = {
  title: {
    absolute: title,
  },
  description,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Skedulr",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Skedulr — student-driven weekly class scheduling",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og.png"],
  },
};

export default function HomePage() {
  return (
    <main className="relative flex min-h-full flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%230f6b5c' fill-opacity='0.08'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative z-10 flex flex-1 flex-col justify-center px-8 py-16 md:px-16 lg:px-24">
        <p className="font-display text-6xl tracking-tight text-[var(--brand)] md:text-8xl">
          Skedulr
        </p>
        <h1 className="mt-4 max-w-xl text-2xl font-semibold text-[var(--ink)] md:text-3xl">
          Kids pick their week. Seats update live.
        </h1>
        <p className="mt-3 max-w-lg text-lg text-[var(--muted)]">
          Built for schools where students build their own schedule on iPads —
          block by block, with real capacity and flexible school rules.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/student-login"
            className="rounded-xl bg-[var(--accent)] px-6 py-3.5 text-base font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95"
          >
            Student sign in
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-[var(--line)] bg-white/80 px-6 py-3.5 text-base font-semibold text-[var(--ink)] backdrop-blur transition hover:bg-white"
          >
            Staff sign in
          </Link>
        </div>
        <p className="mt-8 max-w-lg text-sm leading-relaxed text-[var(--muted)]">
          This is a demo only. If you&apos;re interested in having me build
          something like this for you, please{" "}
          <a
            href="https://www.codegregg.com/#contact"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--brand)] underline-offset-2 hover:underline"
          >
            reach out here
          </a>
          .
        </p>
      </div>
    </main>
  );
}
