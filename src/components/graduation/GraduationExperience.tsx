/**
 * @name GraduationExperience.tsx
 * @description Main interactive client island orchestrating the Boarding Pass -> Active Tear & Takeoff ->
 *              Unlocked 2022-2026 Sinuous Flight Journey -> Calendar & HUTECH Map -> Final RSVP.
 *              Uses per-session idempotent UUIDs so double-clicks never duplicate rows and
 *              different people (even with the same name or sharing a device) never overwrite each other.
 */

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BoardingPassHero } from "./BoardingPassHero";
import { FlightJourneyTimeline } from "./FlightJourneyTimeline";
import { EventLogisticsSection } from "./EventLogisticsSection";
import { FinalRsvpForm, type FinalRsvpStatus } from "./FinalRsvpForm";
import { PassengerDepartureBoard } from "./PassengerDepartureBoard";
import { PhotoLightbox } from "./PhotoLightbox";
import { GRADUATION_EVENT, type GraduationPhoto } from "../../data/graduation";

const STORAGE_KEY = "tri-graduation-guest-v2";

interface StoredGuestSession {
  id: string;
  fullName: string;
  invitedKey: string;
  confirmedStatus?: FinalRsvpStatus | null;
}

function createClientUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeKey(str?: string | null): string {
  return (str || "").trim().toLowerCase();
}

interface Props {
  invitedName?: string | null;
}

export const GraduationExperience: React.FC<Props> = ({ invitedName }) => {
  const invitedKey = normalizeKey(invitedName);
  const [guestId, setGuestId] = useState<string>(() => createClientUuid());
  const [fullName, setFullName] = useState<string>(invitedName || "");
  const [confirmedStatus, setConfirmedStatus] = useState<FinalRsvpStatus | null>(null);
  // Always start untorn so the guest actively tears the ticket before flying into the journey
  const [isTorn, setIsTorn] = useState<boolean>(false);
  const [journeyUnlocked, setJourneyUnlocked] = useState<boolean>(false);
  const [wallRefreshTrigger, setWallRefreshTrigger] = useState<number>(0);
  const [selectedPhoto, setSelectedPhoto] = useState<GraduationPhoto | null>(null);

  // Restore saved guest session ONLY if it matches the current ?to= invitee (prevents overwriting Person A when Person B opens ?to=B on same device)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved: StoredGuestSession = JSON.parse(raw);
      if (!saved?.id) return;

      const sameInvitee =
        !invitedKey ||
        saved.invitedKey === invitedKey ||
        normalizeKey(saved.fullName).includes(invitedKey);

      if (sameInvitee) {
        setGuestId(saved.id);
        if (!invitedName && saved.fullName) {
          setFullName(saved.fullName);
        }
        if (saved.confirmedStatus) {
          setConfirmedStatus(saved.confirmedStatus);
        }
      } else {
        // Different ?to= invitee on the same device -> allocate a fresh UUID so we never overwrite previous person
        setGuestId(createClientUuid());
        setConfirmedStatus(null);
      }
    } catch {
      // Ignore storage errors
    }
  }, [invitedKey, invitedName]);

  // Journey sections below are conditionally mounted only after journeyUnlocked === true,
  // so mobile users can still scroll within the Boarding Pass Hero to reach the passenger stub & soft keyboard.

  const persistGuest = (
    id: string,
    name: string,
    status: FinalRsvpStatus | null
  ) => {
    try {
      const payload: StoredGuestSession = {
        id,
        fullName: name,
        invitedKey,
        confirmedStatus: status,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  };

  const handleDraftSaved = (guest: { id: string; full_name: string }) => {
    setGuestId(guest.id);
    setFullName(guest.full_name);
    setIsTorn(true);
    persistGuest(guest.id, guest.full_name, confirmedStatus);
  };

  const handleLaunchFlight = () => {
    setJourneyUnlocked(true);
    window.setTimeout(() => {
      const target = document.getElementById("journey-start");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 780);
  };

  const handleConfirmed = (guest: {
    id: string;
    full_name: string;
    status: FinalRsvpStatus;
  }) => {
    setGuestId(guest.id);
    setFullName(guest.full_name);
    setConfirmedStatus(guest.status);
    persistGuest(guest.id, guest.full_name, guest.status);
    setWallRefreshTrigger((n) => n + 1);
  };

  // Allows registering another person on the same device without overwriting the first person's record
  const handleRegisterAnother = () => {
    const freshId = createClientUuid();
    setGuestId(freshId);
    setFullName("");
    setConfirmedStatus(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <main className="min-h-screen min-h-[100dvh] bg-[#FAF4E8] text-[#14274E]">
      <BoardingPassHero
        fullName={fullName}
        onFullNameChange={setFullName}
        invitedName={invitedName}
        guestId={guestId}
        isTorn={isTorn}
        onDraftSaved={handleDraftSaved}
        onLaunchFlight={handleLaunchFlight}
        onSelectPhoto={setSelectedPhoto}
      />

      <AnimatePresence>
        {journeyUnlocked && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
          >
            <FlightJourneyTimeline onSelectPhoto={setSelectedPhoto} />

            <EventLogisticsSection />

            <FinalRsvpForm
              guestId={guestId}
              fullName={fullName}
              invitedName={invitedName}
              initialConfirmedStatus={confirmedStatus}
              onFullNameChange={setFullName}
              onConfirmed={handleConfirmed}
              onRegisterAnother={handleRegisterAnother}
            />

            <PassengerDepartureBoard refreshTrigger={wallRefreshTrigger} />

            <footer className="py-8 px-4 text-center border-t border-[#14274E]/10 text-xs font-mono-ticket text-[#14274E]/55">
              FLIGHT {GRADUATION_EVENT.flightNo} · {GRADUATION_EVENT.hostName} · UNI → WORLD (2022–2027)
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      <PhotoLightbox photo={selectedPhoto} onClose={() => setSelectedPhoto(null)} />
    </main>
  );
};
