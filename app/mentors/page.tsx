import React from "react";
import { redirect } from "next/navigation";
import MentorsSection from "@/components/sections/MentorsSection/MentorsSection";
import { MENTORS_SECTION_ENABLED } from "@/lib/config/mentors";

export const metadata = {
  title: "Mentors | HACKAMINED 2.0 — 2027",
  description: "Meet the expert mentors who will guide you at HackaMined 2.0 — 2027.",
};

export default function MentorsPage() {
  if (!MENTORS_SECTION_ENABLED) {
    redirect("/");
  }

  return (
    <main>
      <div style={{ paddingTop: "80px" }}>
        <MentorsSection />
      </div>
    </main>
  );
}
