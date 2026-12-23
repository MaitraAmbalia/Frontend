"use client";
import React, { useRef } from "react";
import styles from "./AboutSection.module.scss";

const highlights = [
  { value: "48", label: "HOURS", position: styles.hours },
  { value: "150+", label: "UNIVERSITIES", position: styles.universities },
  { value: "2000+", label: "HACKERS", position: styles.hackers },
  { value: "20", label: "STATES", position: styles.states },
  { value: "500K+", label: "PRIZE POOL", position: styles.prizePool },
  { value: "13", label: "TRACKS AND SPONSORS", position: styles.tracks },
];

export default function AboutSection() {
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section ref={sectionRef} className={styles.aboutSection}>
      {/* FIRST HALF: Intro */}
      <div className={styles.imageWrapper}>
        <div className={styles.bgImageContainer}>
          <div className={styles.signViewport}>
            <div className={styles.signArtwork}>
              <img
                src="/about.svg"
                alt=""
                className={styles.aboutImage}
              />
              <div className={styles.textBox}>
                <p className={styles.p1}>
                  Join us for an exciting 48-hour hackathon where innovation meets
                  creativity. Build groundbreaking solutions, connect with fellow
                  developers, and compete for amazing prizes.
                </p>
                <p className={styles.p2}>Organized by CSI and COE-DS</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECOND HALF: Stats / Spaceship */}
      <div className={styles.statsWrapper}>
        {/* Historical Edition Highlights Heading */}
        <div className={styles.highlightsHeader}>
          <h3 className={styles.highlightsTitle}>
            HACKaMINeD 1.0 — 2026 HIGHLIGHTS
          </h3>
        </div>

        {/* Central Screen */}
        <div className={styles.centralScreen}>
          <img src="/mainbanner.png" alt="" className={styles.screenBg} />
          <img
            src="/Hackamined Logo.svg"
            alt="HackaMined"
            className={styles.screenLogo}
          />
        </div>

        {highlights.map(({ value, label, position }) => (
          <div key={label} className={`${styles.statCard} ${position}`}>
            <img src="/banner.svg" alt="" className={styles.cardBg} />
            <div className={styles.statContent}>
              <div className={styles.statValue}>{value}</div>
              <div className={styles.statLabel}>{label}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
