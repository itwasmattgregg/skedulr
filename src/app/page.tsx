import type { Metadata } from "next";
import Link from "next/link";
import { LandingWeek } from "@/components/LandingWeek";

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

const OFFERINGS = [
  "Maker Lab",
  "Story Workshop",
  "Outdoor Science",
  "Math Studio",
  "Art Atelier",
  "Music Ensemble",
  "Quiet Study",
  "Movement & Play",
  "Community Circle",
];

function SignInActions({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <div className={`landing-actions ${tone === "dark" ? "is-dark" : ""}`}>
      <Link href="/student-login" className="landing-btn landing-btn-primary">
        Student sign in
      </Link>
      <Link href="/login" className="landing-btn landing-btn-secondary">
        Staff sign in
      </Link>
    </div>
  );
}

function DemoNote({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <p className={`landing-demo ${tone === "dark" ? "is-dark" : ""}`}>
      This is a demo only. If you&apos;re interested in having me build
      something like this for you, please{" "}
      <a
        href="https://www.codegregg.com/#contact"
        target="_blank"
        rel="noopener noreferrer"
      >
        reach out here
      </a>
      .
    </p>
  );
}

export default function HomePage() {
  return (
    <main className="landing">
      <a className="landing-skip" href="#week">
        Skip to the week
      </a>

      <header className="landing-nav">
        <Link href="/" className="landing-mark">
          Skedulr
        </Link>
        <nav aria-label="Sign in">
          <Link href="/student-login">Student sign in</Link>
          <Link href="/login">Staff sign in</Link>
        </nav>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="landing-kicker">
            <span className="landing-live" aria-hidden />
            iPad scheduling for flexible schools
          </p>
          <h1>
            <span>Kids pick their week.</span>
            <span>Seats update live.</span>
          </h1>
          <p className="landing-lead">
            Built for schools where students build their own schedule on iPads —
            block by block, with real capacity and flexible school rules.
          </p>
          <SignInActions />
          <DemoNote />
        </div>
        <div id="week">
          <LandingWeek />
        </div>
      </section>

      <div className="landing-marquee" aria-hidden>
        <div className="landing-marquee-track">
          {[0, 1].map((copy) => (
            <p key={copy}>
              {OFFERINGS.map((name) => (
                <span key={`${copy}-${name}`}>{name}</span>
              ))}
            </p>
          ))}
        </div>
      </div>

      <section className="landing-flow" aria-labelledby="flow-heading">
        <div className="landing-section-head">
          <p className="landing-kicker">The open week</p>
          <h2 id="flow-heading">Four moves. Then the seats go live.</h2>
        </div>
        <ol className="landing-steps">
          <li>
            <span>01</span>
            <h3>The school sets the blocks</h3>
            <p>
              Time blocks define the day — for example six slots, Monday through
              Friday.
            </p>
          </li>
          <li>
            <span>02</span>
            <h3>Teachers publish offerings</h3>
            <p>
              Classes and study hours go up with capacity and meeting patterns,
              like Maker Lab on Monday, Wednesday, and Friday in Block 1, or Art
              Atelier on Monday Block 4 and Friday Block 5.
            </p>
          </li>
          <li>
            <span>03</span>
            <h3>An admin opens the week</h3>
            <p>
              Scheduling stays closed until a week is opened. Only then can
              students claim seats.
            </p>
          </li>
          <li>
            <span>04</span>
            <h3>Students fill every block</h3>
            <p>
              Each student chooses something for every block. Seats are claimed
              immediately, released if they change their mind, and the counts
              stay in sync for everyone else.
            </p>
          </li>
        </ol>
      </section>

      <section className="landing-roles" aria-labelledby="roles-heading">
        <div className="landing-section-head">
          <p className="landing-kicker">Who uses it</p>
          <h2 id="roles-heading">One week, three jobs.</h2>
        </div>
        <div className="landing-role-grid">
          <article>
            <p className="landing-role-label">Students</p>
            <h3>Build the week on an iPad</h3>
            <p>
              Sign in with a school code and PIN. Tap a cell, claim a class or
              study hour, and watch seat counts move as classmates pick.
            </p>
          </article>
          <article>
            <p className="landing-role-label">Teachers</p>
            <h3>Publish the catalog</h3>
            <p>
              Define classes and study hours, set capacity, and see who enrolled
              for the open week.
            </p>
          </article>
          <article>
            <p className="landing-role-label">Admins</p>
            <h3>Run the calendar</h3>
            <p>
              Control time blocks, people, scheduling rules, and when a week
              opens or closes.
            </p>
          </article>
        </div>
      </section>

      <section className="landing-rules" aria-labelledby="rules-heading">
        <div>
          <p className="landing-kicker">School rules</p>
          <h2 id="rules-heading">Freedom, with a fence around it.</h2>
          <p>
            Flexible rules keep student choice from becoming chaos: caps on
            study hours per day and per week, and minimums such as at least one
            core elective. The demo school uses these limits.
          </p>
        </div>
        <ul>
          <li>
            <strong>2</strong>
            <span>study hours max per day, in the demo</span>
          </li>
          <li>
            <strong>6</strong>
            <span>study hours max per week, in the demo</span>
          </li>
          <li>
            <strong>1</strong>
            <span>core elective minimum, in the demo</span>
          </li>
        </ul>
      </section>

      <section className="landing-close">
        <p className="font-display landing-close-mark">Skedulr</p>
        <h2>Kids pick their week. Seats update live.</h2>
        <SignInActions tone="dark" />
        <DemoNote tone="dark" />
      </section>
    </main>
  );
}
