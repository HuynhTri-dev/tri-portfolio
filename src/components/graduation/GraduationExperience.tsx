/**
 * @name GraduationExperience.tsx
 * @description Main interactive client island orchestrating the Boarding Pass -> Tear & Flight ->
 *              2022-2026 Journey -> Calendar & HUTECH Map -> Final RSVP (draft -> go).
 */

import React, { useEffect, useState } from "react";
import { BoardingPassHero } from "./BoardingPassHero";
import { FlightJourneyTimeline } from "./FlightJourneyTimeline";
import { EventLogisticsSection } from "./EventLogisticsSection";
import { FinalRsvpForm } from "./FinalRsvpForm";
import { GRADUATION_EVENT } from "../../data/graduation";

const STORAGE_KEY = "tri-graduation-guest-v1";

interface Props {
  invitedName?: string | null;
}

export const GraduationExperience: React.FC<Props> = ({ invitedName }) => {
  const [guestId, setGuestId] = useState<string | null>(null);
  const [fullName, setFullName] = useState<string>(invitedName || "");
  const [isTorn, setIsTorn] = useState<boolean>(false);

  // Restore saved guestId / name if the same visitor returns
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.id) setGuestId(saved.id);
        if (!invitedName && saved?.fullName) setFullName(saved.fullName);
        if (saved?.isTorn) setIsTorn(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [invitedName]);

  const persistGuest = (id: string, name: string, torn: boolean) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ id, fullName: name, isTorn: torn })
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleDraftSaved = (guest: { id: string; full_name: string }) => {
    setGuestId(guest.id);
    setFullName(guest.full_name);
    setIsTorn(true);
    persistGuest(guest.id, guest.full_name, true);
  };

  const handleLaunchFlight = () => {
    // Allow ticket tear & plane takeoff animation to play visibly before smooth scrolling
    window.setTimeout(() => {
      const target = document.getElementById("journey-start");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 680);
  };

  const handleConfirmed = (guest: { id: string; full_name: string }) => {
    setGuestId(guest.id);
    setFullName(guest.full_name);
    persistGuest(guest.id, guest.full_name, true);
  };

  return (
    <main className="min-h-screen bg-[#FAF4E8] text-[#14274E]">
      <BoardingPassHero
        fullName={fullName}
        onFullNameChange={setFullName}
        invitedName={invitedName}
        guestId={guestId}
        isTorn={isTorn}
        onDraftSaved={handleDraftSaved}
        onLaunchFlight={handleLaunchFlight}
      />

      <FlightJourneyTimeline />

      <EventLogisticsSection />

      <FinalRsvpForm
        guestId={guestId}
        fullName={fullName}
        invitedName={invitedName}
        onFullNameChange={setFullName}
        onConfirmed={handleConfirmed}
      />

      <footer className="py-8 px-4 text-center border-t border-[#14274E]/10 text-xs font-mono-ticket text-[#14274E]/55">
        FLIGHT {GRADUATION_EVENT.flightNo} · {GRADUATION_EVENT.hostName} · UNI → WORLD (2022–2027)
      </footer>
    </main>
  );
};
