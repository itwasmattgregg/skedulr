"use client";

import { useEffect, useState } from "react";

type Cell = {
  title: string;
  kind: "class" | "study";
  seats: string;
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;

const BLOCKS = [
  { label: "Block 1", time: "09:00" },
  { label: "Block 2", time: "10:15" },
  { label: "Block 3", time: "11:30" },
  { label: "Block 4", time: "13:30" },
  { label: "Block 5", time: "14:45" },
  { label: "Block 6", time: "16:00" },
] as const;

const WEEK: (Cell | null)[][] = [
  [
    null,
    { title: "Quiet Study", kind: "study", seats: "4/20" },
    { title: "Maker Lab", kind: "class", seats: "5/8" },
    { title: "Quiet Study", kind: "study", seats: "3/20" },
    { title: "Maker Lab", kind: "class", seats: "7/8" },
  ],
  [
    { title: "Story Workshop", kind: "class", seats: "8/10" },
    { title: "Story Workshop", kind: "class", seats: "6/10" },
    { title: "Story Workshop", kind: "class", seats: "9/10" },
    { title: "Story Workshop", kind: "class", seats: "7/10" },
    { title: "Story Workshop", kind: "class", seats: "5/10" },
  ],
  [
    { title: "Math Studio", kind: "class", seats: "7/10" },
    { title: "Outdoor Science", kind: "class", seats: "10/12" },
    { title: "Math Studio", kind: "class", seats: "8/10" },
    { title: "Outdoor Science", kind: "class", seats: "11/12" },
    { title: "Math Studio", kind: "class", seats: "6/10" },
  ],
  [
    { title: "Art Atelier", kind: "class", seats: "5/8" },
    { title: "Music Ensemble", kind: "class", seats: "12/15" },
    { title: "Quiet Study", kind: "study", seats: "5/20" },
    { title: "Music Ensemble", kind: "class", seats: "9/15" },
    { title: "Movement & Play", kind: "class", seats: "14/16" },
  ],
  [
    { title: "Movement & Play", kind: "class", seats: "11/16" },
    { title: "Movement & Play", kind: "class", seats: "13/16" },
    { title: "Movement & Play", kind: "class", seats: "10/16" },
    { title: "Movement & Play", kind: "class", seats: "12/16" },
    { title: "Art Atelier", kind: "class", seats: "6/8" },
  ],
  [
    { title: "Community Circle", kind: "class", seats: "22/30" },
    { title: "Community Circle", kind: "class", seats: "18/30" },
    { title: "Community Circle", kind: "class", seats: "24/30" },
    { title: "Community Circle", kind: "class", seats: "19/30" },
    { title: "Community Circle", kind: "class", seats: "21/30" },
  ],
];

const SEAT_STEPS = [6, 7, 8, 7] as const;

export function LandingWeek() {
  const [makerSeats, setMakerSeats] = useState(6);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    let step = 0;
    const id = window.setInterval(() => {
      step = (step + 1) % SEAT_STEPS.length;
      setMakerSeats(SEAT_STEPS[step]);
    }, 2200);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  const full = makerSeats >= 8;
  const filled = 29;
  const total = 30;

  return (
    <figure className="landing-device" aria-label="Student week on an iPad, with live seat counts">
      <div className="landing-device-bezel">
        <div className="landing-device-screen">
          <div className="landing-week-top">
            <div>
              <p className="landing-week-school">Horizon Learning Studio</p>
              <p className="landing-week-meta">
                Week of 2026-07-20 · open · <span>Live</span>
              </p>
            </div>
            <div className="landing-week-progress">
              <div className="landing-week-progress-label">
                <span>Filled</span>
                <span>
                  {filled}/{total}
                </span>
              </div>
              <div className="landing-week-bar" aria-hidden>
                <span style={{ width: `${(filled / total) * 100}%` }} />
              </div>
            </div>
          </div>

          <div className="landing-week-badges">
            <span className="is-ok">At least 1 core elective: 1/1</span>
            <span>Max 2 study hours today</span>
          </div>

          <div className="landing-week-board">
            <div className="landing-week-labels">
              <div className="landing-week-corner" />
              {BLOCKS.map((block) => (
                <div key={block.label} className="landing-week-block">
                  <strong>{block.label}</strong>
                  <span>{block.time}</span>
                </div>
              ))}
            </div>
            <div className="landing-week-scroll">
              <div className="landing-week-grid">
                {DAYS.map((day) => (
                  <div key={day} className="landing-week-day">
                    {day}
                  </div>
                ))}
                {BLOCKS.map((block, blockIndex) =>
                  WEEK[blockIndex].map((cell, dayIndex) => {
                    const choosing = cell === null;
                    const liveMaker =
                      blockIndex === 0 && dayIndex === 4 && cell !== null;
                    const seats = liveMaker ? `${makerSeats}/8` : cell?.seats;
                    const nearFull = liveMaker && makerSeats >= 7;

                    return (
                      <div
                        key={`${block.label}-${DAYS[dayIndex]}`}
                        className={[
                          "landing-week-cell",
                          cell?.kind === "study" ? "is-study" : "",
                          cell?.kind === "class" ? "is-class" : "",
                          choosing ? "is-choosing" : "",
                          liveMaker ? "is-live" : "",
                          nearFull && !full ? "is-warn" : "",
                          liveMaker && full ? "is-full" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {choosing ? (
                          <>
                            <span className="landing-week-choose">Choose…</span>
                            <span className="landing-week-open">1 open</span>
                          </>
                        ) : (
                          <>
                            <span className="landing-week-title">{cell.title}</span>
                            <span className="landing-week-seats">
                              {cell.kind === "study" ? "Study" : "Class"} · {seats}
                              {liveMaker && full ? " · Full" : ""}
                            </span>
                          </>
                        )}
                      </div>
                    );
                  }),
                )}
              </div>
            </div>
          </div>

          <div className="landing-picker" aria-hidden>
            <p className="landing-picker-kicker">Mon · Block 1</p>
            <p className="landing-picker-copy">
              Seats update live as classmates pick. Changing releases your
              previous seat.
            </p>
            <div className="landing-picker-option">
              <span>Quiet Study</span>
              <em>Study hour</em>
              <strong>5/20</strong>
            </div>
            <div className={`landing-picker-option ${full ? "is-full" : "is-hot"}`}>
              <span>Maker Lab</span>
              <em>Class</em>
              <strong>{full ? "Full · 8/8" : `${makerSeats}/8`}</strong>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="landing-device-caption">
        Ava&apos;s week · seats claim the moment a block is filled
        <span className="landing-device-swipe"> · swipe the week</span>
      </figcaption>
    </figure>
  );
}
