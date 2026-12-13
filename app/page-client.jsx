"use client";

import ClientLinkRecovery from "./components/ClientLinkRecovery";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";

import StepIndicator from "./components/StepIndicator";
import TeamCarousel from "./components/TeamCarousel";
import { mergeFormTeamMembers } from "./lib/formTeamMembers";
import { SELF_PAYMENT_NOTICE } from "./lib/coachingCosts";
import { MATCHING_TOPICS } from "./lib/matchingTopics";
import { teamData } from "./lib/teamData";
import {
  DRAFT_RECOVERY_CONSENT_TEXT,
} from "./lib/draftRecovery";
import {
  AGB_VERSION,
  HEALTH_DATA_RECIPIENT_NOTICE_VERSION,
  PRIVACY_NOTICE_VERSION,
  SITUATION_CONSENT_SCOPE,
  SITUATION_CONSENT_TEXT,
  SITUATION_CONSENT_VERSION,
  TOPIC_CONSENT_SCOPE,
  TOPIC_CONSENT_TEXT,
  TOPIC_CONSENT_VERSION,
  healthDataRecipientNotice,
} from "./lib/healthDataConsentShared";
import {
  TIME_PREFERENCE_OPTIONS,
  clearCoachDependentFormFields,
  formatTimePreference,
  getProposalConstraintLabel,
  hasTimePreference,
  mayConflictWithPreference,
  resolveCoachSelectionResumeStep,
  resolveResumeStep,
  sanitizeTimePreference,
  shouldUseLoadedRequestResumeDecision,
} from "./lib/proposalTimePreference";


 
// -------------------------------------
// Helfer & Konfiguration
// -------------------------------------

const getTherapistInfo = (name) =>
  teamData.find((t) => t.name === name) || {};

// ---- RED-FLAGS ----
const RED_FLAGS = [
  "suizid",
  "selbstmord",
  "selbstverletzung",
  "ritzen",
  "magersucht",
  "anorexie",
  "bulim",
  "erbrechen",
  "binge",
  "essstörung",
  "essstoerung",
  "borderline",
  "svv",
];
const THEMEN = MATCHING_TOPICS;



const isRedFlag = (t) =>
  t && RED_FLAGS.some((x) => t.toLowerCase().includes(x));

// ---- Format ----
const formatDate = (d) =>
  d.toLocaleDateString("de-AT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });


const formatTime = (d) =>
  d.toLocaleTimeString("de-AT", {
    hour: "2-digit",
    minute: "2-digit",
  });
// ✅ Slot-Länge für Erstgespräch (30 Minuten)
const SLOT_MINUTES = 30;
// ----------------------
// ----------------------
// ICS PARSER
// ----------------------
function parseICSDate(line) {
  if (!line) return null;

  // akzeptiert:
  // DTSTART:20260305T100000
  // DTSTART;TZID=Europe/Vienna:20260305T100000
  const match = line.match(/:(\d{8}T\d{6})/);
  if (!match) return null;

  const raw = match[1];

  const iso =
    raw.slice(0, 4) + "-" +
    raw.slice(4, 6) + "-" +
    raw.slice(6, 8) + "T" +
    raw.slice(9, 11) + ":" +
    raw.slice(11, 13) + ":" +
    raw.slice(13, 15);

  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ----------------------
// ICS → Slots
// ----------------------
async function loadIcsSlots(icsUrl, daysAhead = null) {
  const decodedUrl = decodeURIComponent(icsUrl);

  const res = await fetch(
    `/api/ics?url=${encodeURIComponent(decodedUrl)}`,
    { cache: "no-store" }
  );

  if (!res.ok) {
    throw new Error("ICS proxy failed (" + res.status + ")");
  }

  const text = await res.text();

  const now = new Date();
  now.setSeconds(0, 0);

  const until = daysAhead
    ? new Date(now.getTime() + daysAhead * 86400000)
    : null;

  const events = text.split(/BEGIN:VEVENT/i).slice(1);
  const slots = [];

  for (const ev of events) {
    const lines = ev.split(/\r?\n/);

    const startLine = lines.find((l) => l.startsWith("DTSTART"));
    const endLine = lines.find((l) => l.startsWith("DTEND"));

    if (!startLine || !endLine) continue;
const start = parseICSDate(startLine);
const end = parseICSDate(endLine);

if (!start || !end) {
  continue;
}

if (start >= end) {
  console.warn("⛔ START >= END", {
    rawStart: startLine,
    rawEnd: endLine,
    start,
    end,
  });
  continue;
}

    // 🔑 WICHTIG: Startpunkt nach vorne schieben
    let t = start < now ? new Date(now) : new Date(start);

    while (t < end) {
      const tEnd = new Date(t.getTime() + SLOT_MINUTES * 60000);

      if (tEnd > end) break;

      slots.push({ start: new Date(t) });
      t = new Date(t.getTime() + SLOT_MINUTES * 60000);
    }
  }

  return slots.sort((a, b) => a.start - b.start);
}
// ----------------------
// CHECK: Therapeut hat freie Slots?
// ----------------------
async function therapistHasFreeSlots(therapist) {
  if (!therapist?.ics) return false;

  try {
    const slots = await loadIcsSlots(therapist.ics, 21);
    return slots.length > 0;
  } catch (e) {
    console.error("ICS error for", therapist?.name, e);
    return false;
  }
}
// --------------------------------------------------
// MATCHING – Checkboxen + Freitext
// --------------------------------------------------
function matchTeam(themen, text, team) {
  return [...team]
    .map((m) => {
      let score = 0;

      // 1️⃣ Checkboxen = starkes Signal
      themen.forEach((t) => {
        if (m.tags?.includes(t)) score += 5;
      });

      // 2️⃣ Freitext = schwaches Zusatzsignal
      if (text) {
        const words = text.toLowerCase().split(/\W+/);
        words.forEach((w) => {
          if (m.tags?.some((t) => t.includes(w))) {
            score += 1;
          }
        });
      }

      return { ...m, _score: score };
    })
    .filter((m) => m._score > 0)
    .sort((a, b) => b._score - a._score);
}
// --------------------------------------------------
// TOGGLE THEMA (Checkbox-Handling)
// --------------------------------------------------
function toggleThema(key, setForm) {
  setForm((prev) => {
    const exists = prev.themen.includes(key);

    return {
      ...prev,
      themen: exists
        ? prev.themen.filter((t) => t !== key)
        : [...prev.themen, key],
    };
  });
}

// --------------------------------------------------
// PAGE COMPONENT
// --------------------------------------------------
export default function PageClient() {
  const today = new Date();
  const searchParams = useSearchParams();
  const resumeMode = searchParams.get("resume");
  const therapistFromUrl = searchParams.get("therapist") || "";

  const [teamMembers, setTeamMembers] = useState(teamData);

  const therapistIdFromUrl =
    teamMembers.find(
      (t) => String(t.name).trim() === String(therapistFromUrl).trim()
    )?.id || null;

  console.log(
    "BROWSER TEAMDATA",
    teamMembers.map((t) => ({
      name: t.name,
      id: t.id,
      calendar_mode: t.calendar_mode,
      email: t.email,
    }))
  );
// ✅ Admin-Flow, wenn:
// - resume=admin (dein Admin-Link)
// - resume=5 oder resume=8 (deine bestehenden Buttons/Links)
// - ODER wenn die DB admin_therapeuten liefert (Sicherheits-Fallback)


const anfrageId =
  searchParams.get("anfrageId") || searchParams.get("rid");
const tokenFromUrl = searchParams.get("token") || "";
const legacyEmailResume = !anfrageId && Boolean(resumeMode && searchParams.get("email"));
const [recoveryNeeded, setRecoveryNeeded] = useState(
  !tokenFromUrl && Boolean(anfrageId || legacyEmailResume)
);
const [loadingExisting, setLoadingExisting] = useState(Boolean(anfrageId && tokenFromUrl));
const recoveryPurpose = ["5", "8", "admin"].includes(resumeMode)
  ? "coach-selection" : ["10", "confirmed"].includes(resumeMode) ? "appointment" : "draft";

  const [step, setStep] = useState(0);
  const [subStep9, setSubStep9] = useState(0);
  const [welcomeCompleted, setWelcomeCompleted] = useState(false);
  const totalSteps = 14;
  
const [draftRequestId, setDraftRequestId] = useState(null);
const requestFinalizedRef = useRef(false);
const [bookingToken, setBookingToken] = useState(null);
const [savingDraft, setSavingDraft] = useState(false);
const [submitting, setSubmitting] = useState(false);
const [topicConsentToken, setTopicConsentToken] = useState("");
const [situationConsentToken, setSituationConsentToken] = useState("");
const [topicConsentGranted, setTopicConsentGranted] = useState(false);
const [situationConsentGranted, setSituationConsentGranted] = useState(false);
const [directSelectionMode, setDirectSelectionMode] = useState(false);
const [consentGateComplete, setConsentGateComplete] = useState(false);
const [healthDataConsentBusy, setHealthDataConsentBusy] = useState(false);
const [healthDataConsentError, setHealthDataConsentError] = useState("");
const displayStep = !welcomeCompleted ? 0 : !consentGateComplete ? 1 : step + 2;
 const [formStartedAt] = useState(Date.now());
// 🔑 WICHTIG: dieser State hat gefehlt
const [assignedTherapistId, setAssignedTherapistId] = useState(
  therapistIdFromUrl || null
);

const [form, setForm] = useState({
  admin_therapeuten: [],
  themen: [],
  anliegen: "",
  leidensdruck: "",
  verlauf: "",
  diagnose: "",
  ziel: "",
  wunschtherapeut: "",

  coaching_typ: "einzel",

  structured_time_preference: [],

  vorname: "",
  nachname: "",
  email: "",
  telefon: "",
  adresse: "",
  plz_ort: "",
  strasse_hausnr: "",
  geburtsdatum: "",
  beschaeftigungsgrad: "",
  check_datenschutz: false,
  check_agb: false,
  check_online_setting: false,
  check_gesundheit: false,
  draft_recovery_consent: false,
  website: "",
  terminISO: "",
  terminDisplay: "",
  assigned_therapist_id: null,
});

const selectedTherapist = useMemo(() => {
  const effectiveTherapistId =
    assignedTherapistId ||
    form.assigned_therapist_id ||
    therapistIdFromUrl ||
    null;

  let therapist = null;

  // 1. Zuerst eindeutig über die ID suchen
  if (effectiveTherapistId) {
    therapist =
      teamMembers.find(
        (member) =>
          String(member.id) === String(effectiveTherapistId)
      ) || null;
  }

  // 2. Falls keine ID gefunden wurde: über den ausgewählten Namen suchen
  if (!therapist && form.wunschtherapeut) {
    therapist =
      teamMembers.find(
        (member) =>
          String(member.name || "").trim().toLowerCase() ===
          String(form.wunschtherapeut || "").trim().toLowerCase()
      ) || null;
  }

  // 3. Falls Coach direkt über die URL ausgewählt wurde
  if (!therapist && therapistFromUrl) {
    therapist =
      teamMembers.find(
        (member) =>
          String(member.name || "").trim().toLowerCase() ===
          String(therapistFromUrl || "").trim().toLowerCase()
      ) || null;
  }

  console.log("💶 SELECTED THERAPIST CHECK", {
    assignedTherapistId,
    formAssignedTherapistId: form.assigned_therapist_id,
    therapistIdFromUrl,
    therapistFromUrl,
    formWunschtherapeut: form.wunschtherapeut,
    effectiveTherapistId,
    foundTherapistId: therapist?.id,
    foundTherapistName: therapist?.name,
    foundPreisStd: therapist?.preis_std,
    foundPreisErmaessigt: therapist?.preis_ermaessigt,
    foundCalendarMode: therapist?.calendar_mode,
  });

  return therapist;
}, [
  assignedTherapistId,
  form.assigned_therapist_id,
  form.wunschtherapeut,
  therapistIdFromUrl,
  therapistFromUrl,
  teamMembers,
]);

const calendarMode = useMemo(() => {
  return selectedTherapist?.calendar_mode || "proposal";
}, [selectedTherapist]);

const isAdminResume =
  resumeMode === "admin" ||
  resumeMode === "5" ||
  resumeMode === "8" ||
  (Array.isArray(form.admin_therapeuten) &&
    form.admin_therapeuten.length > 0);

// Validierungs-Fehler für Step "Kontaktdaten"
const [errors, setErrors] = useState({});

const [loadingMatchingScores, setLoadingMatchingScores] = useState(false);
const [availableTherapists, setAvailableTherapists] = useState([]);
const [loadingAvailability, setLoadingAvailability] = useState(false);

// STEP 10 – Termine
const [slots, setSlots] = useState([]);
const [loadingSlots, setLoadingSlots] = useState(false);
const [slotsError, setSlotsError] = useState("");
const [selectedDay, setSelectedDay] = useState(null);
const [blockedOldTerminISO, setBlockedOldTerminISO] = useState("");
  const [bookingWindowDays, setBookingWindowDays] = useState(21);
const [dbMatchingScores, setDbMatchingScores] = useState({});
useEffect(() => {
  let isMounted = true;

  async function loadFormTeamMembers() {
    try {
      const res = await fetch("/api/form-team-members", {
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok || !Array.isArray(json.members)) {
        return;
      }

      if (isMounted) {
        setTeamMembers(mergeFormTeamMembers(teamData, json.members));
      }
    } catch (error) {
      console.error("FORM TEAM MEMBERS LOAD ERROR:", error);
    }
  }

  loadFormTeamMembers();

  return () => {
    isMounted = false;
  };
}, []);
  // -------------------------------------
  // Matching – Team-Sortierung nach Tags
  // -------------------------------------
  // Volljährigkeit
  const isAdult = (d) => {
    const birth = new Date(d);
    const age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    return age > 18 || (age === 18 && m >= 0);
  };

  const next = () => setStep((current) =>
    current === 0 && !situationConsentGranted ? 5 : current + 1
  );
  const back = () => {
    if (step === 5 && !situationConsentGranted) {
      if (topicConsentGranted && !directSelectionMode) setStep(0);
      else setConsentGateComplete(false);
      return;
    }
    setStep((current) => current - 1);
  };

  // Coachwechsel: nur coachabhängige Felder zurücksetzen, restliche
  // Formulardaten (Anliegen, Kontaktdaten, frühe Zeitpräferenz) bleiben erhalten.
  function goBackToCoachSelection() {
    setAssignedTherapistId(null);
    setForm((prev) => clearCoachDependentFormFields(prev));
    setSelectedDay(null);
    setSlots([]);
    setStep(8);
  }
  // -------------------------------------
// -------------------------------------
// MATCHING – Checkboxen + Freitext
// -------------------------------------

const matchedTeam = useMemo(() => {
  let baseTeam = [...teamMembers];

  if (form.coaching_typ === "paar") {
    baseTeam = baseTeam.filter(
      (m) => m.paarcoaching === true
    );
  }

  return baseTeam
    .map((m) => {
      let themeScore = 0;

      const dbScores = dbMatchingScores[String(m.id)] || {};
      const fallbackScores = m.scores || {};

      form.themen.forEach((t) => {
        const basisScore = dbScores[t] ?? fallbackScores[t] ?? 0;
        themeScore += Number(basisScore) || 0;
      });

      return {
        ...m,
        _themeScore: themeScore,
        _score: themeScore,
      };
    })
    .sort((a, b) => b._score - a._score);
}, [
  form.themen,
  form.coaching_typ,
  dbMatchingScores,
  teamMembers,
]);


  // -------------------------------------
// -------------------------------------
const step8Members = useMemo(() => {
  if (loadingMatchingScores) {
    return [];
  }

  let base = matchedTeam;

  // 🛂 Admin-Filter (wie bisher)
  if (
    isAdminResume &&
    Array.isArray(form.admin_therapeuten) &&
    form.admin_therapeuten.length > 0
  ) {
    const adminList = form.admin_therapeuten
      .map((v) => String(v).trim())
      .filter(Boolean);

    base = base.filter((m) => {
      return (
        adminList.includes(String(m.id).trim()) ||
        adminList.includes(String(m.name).trim())
      );
    });
  }

  // 🚫 Excluded
  if (
    Array.isArray(form.excluded_therapeuten) &&
    form.excluded_therapeuten.length > 0
  ) {
    base = base.filter(
      (m) => !form.excluded_therapeuten.includes(m.name)
    );
  }

  const adminCoachIds = Array.isArray(form.admin_therapeuten)
    ? form.admin_therapeuten.map((value) => String(value).trim())
    : [];
  const filtered = base.filter((member) => {
    if (member.available_for_intake === true) return true;
    return isAdminResume && adminCoachIds.some((value) =>
      value === String(member.id).trim() || value === String(member.name).trim());
  });

  return filtered.sort((a, b) => (b._score ?? 0) - (a._score ?? 0));
}, [
  matchedTeam,
  form.admin_therapeuten,
  form.excluded_therapeuten,
  isAdminResume,
]);






  // ----------------------------
// Validierung Step "Kontaktdaten"
// ----------------------------
function validateClientData(form) {
  const newErrors = {};

  if (!form.vorname?.trim()) {
    newErrors.vorname = "Bitte Vornamen eingeben.";
  }

  if (!form.nachname?.trim()) {
    newErrors.nachname = "Bitte Nachnamen eingeben.";
  }

  if (!form.email?.trim()) {
    newErrors.email = "Bitte E-Mail eingeben.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    newErrors.email = "Bitte eine gültige E-Mail-Adresse eingeben.";
  }

  if (!form.telefon?.trim()) {
    newErrors.telefon = "Bitte Telefonnummer eingeben.";
  }

  // ✅ Adresse besteht aus 2 Feldern
  if (!form.strasse_hausnr?.trim() || !form.plz_ort?.trim()) {
    newErrors.adresse = "Bitte Adresse eingeben.";
  }

  if (!form.geburtsdatum?.trim()) {
    newErrors.geburtsdatum = "Bitte Geburtsdatum eingeben.";
  }

  setErrors(newErrors);
  return Object.keys(newErrors).length === 0;
}

// -------------------------------------
// -------------------------------------
// LOAD EXISTING REQUEST + RESUME LOGIC (🔥 ZENTRAL)
// -------------------------------------
useEffect(() => {
  if (!anfrageId) return;

  const params = new URLSearchParams(window.location.search);
  const resume = params.get("resume");
  const tokenFromUrl = searchParams.get("token") || params.get("token") || "";
  if (!tokenFromUrl) {
    setRecoveryNeeded(true);
    return;
  }

  let isMounted = true;

  async function loadExistingRequest() {
    try {
      const tokenQuery = tokenFromUrl
        ? `&token=${encodeURIComponent(tokenFromUrl)}`
        : "";
      const res = await fetch(
        `/api/public-request?id=${encodeURIComponent(anfrageId)}${tokenQuery}`,
        { cache: "no-store" }
      );

      const json = await res.json();

      if (!res.ok) {
        if (isMounted) {
          setRecoveryNeeded(true);
          setLoadingExisting(false);
        }
        return;
      }

      const data = json.request;
      if (!data || !isMounted) return;

      setLoadingExisting(false);

      const rawOld =
        data?.terminISO ||
        data?.termin_iso ||
        data?.terminISO_erstgespraech ||
        data?.bevorzugte_zeit ||
        "";

      let oldIso = "";
      if (rawOld) {
        const d = new Date(rawOld);
        oldIso = Number.isNaN(d.getTime())
          ? String(rawOld)
          : d.toISOString();
      }

      setBlockedOldTerminISO(oldIso);

      let adminTherapeuten = data.admin_therapeuten;
      if (typeof adminTherapeuten === "string") {
        try {
          adminTherapeuten = JSON.parse(adminTherapeuten);
        } catch {
          adminTherapeuten = [];
        }
      }
      if (!Array.isArray(adminTherapeuten)) adminTherapeuten = [];

      // Alte Anfragen besitzen dieses Feld evtl. nicht -> null/fehlt = kein Fehler.
      let structuredTimePreference = data.structured_time_preference;
      if (typeof structuredTimePreference === "string") {
        try {
          structuredTimePreference = JSON.parse(structuredTimePreference);
        } catch {
          structuredTimePreference = [];
        }
      }
      structuredTimePreference = sanitizeTimePreference(structuredTimePreference);

setForm((prev) => ({
  ...prev,
  ...data,
  assigned_therapist_id: data.assigned_therapist_id || null,
  admin_therapeuten: adminTherapeuten,
  structured_time_preference: structuredTimePreference,
}));

setDraftRequestId(data.id || null);
setBookingToken(tokenFromUrl);

const fallbackTherapistId =
  data.assigned_therapist_id ||
  therapistIdFromUrl ||
  teamMembers.find(
    (t) => String(t.name).trim() === String(data.wunschtherapeut || "").trim()
  )?.id ||
  null;

setAssignedTherapistId(fallbackTherapistId);

      const coachSelectionStep = resolveCoachSelectionResumeStep({
        resume,
        hasAnfrageId: Boolean(data?.id || anfrageId),
        timePreference: structuredTimePreference,
      });

      if (coachSelectionStep !== null) {
        setSelectedDay(null);
        setForm((prev) => ({
          ...prev,
          terminISO: "",
          terminDisplay: "",
        }));
        setStep(coachSelectionStep);
        return;
      }

      const n = parseInt(resume, 10);

      if (!Number.isNaN(n)) {
        if (n === 10) {
          setStep(10);
          setSelectedDay(null);
          setForm((prev) => ({
            ...prev,
            terminISO: "",
            terminDisplay: "",
          }));
          return;
        }

        setStep(n);
      }
    } catch (err) {
      if (isMounted) {
        setRecoveryNeeded(true);
        setLoadingExisting(false);
      }
    }
  }

  loadExistingRequest();

  return () => {
    isMounted = false;
  };
}, [anfrageId, therapistFromUrl, therapistIdFromUrl]);
 // -------------------------------------
// Resume-Flow (NUR STEP STEUERN, KEINE DATEN ÄNDERN)
// -------------------------------------
useEffect(() => {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);
  const resume = params.get("resume");
  if (!resume) return;

  const n = parseInt(resume, 10);

  // Bei Coach-Selection-Resumes mit vorhandener Anfrage bleibt die
  // Entscheidung vollständig in der Request-Lade-Logik; der generische
  // Fallback darf die bereits geladene Entscheidung nicht überschreiben.
  if (shouldUseLoadedRequestResumeDecision({ resume, hasAnfrageId: Boolean(anfrageId) })) {
    return;
  }

  const targetStep = resolveResumeStep({
    resume,
    hasAnfrageId: Boolean(anfrageId),
    timePreference: null,
  });

  if (targetStep === null) return;

  setSelectedDay(null);
  setStep(targetStep);
}, [anfrageId, resumeMode]);

  // -------------------------------------
// -------------------------------------
// STEP 8 – Verfügbarkeit der Therapeut:innen laden
// -------------------------------------
// -------------------------------------
// -------------------------------------
// AVAILABILITY – EINMAL BEIM PAGE LOAD
// -------------------------------------
useEffect(() => {
  let isMounted = true;

  async function loadAvailability() {
    setLoadingAvailability(true);

    try {
      const result = [];

      const res = await fetch("/api/public-availability", {
        cache: "no-store",
      });

      const json = await res.json();

      if (!res.ok) {
        console.error("PUBLIC AVAILABILITY ERROR:", json);
        if (isMounted) setAvailableTherapists([]);
        return;
      }

      const members = json.members || [];
      const bookingSettings = json.bookingSettings || [];
      const matchingScoresMap = {};

members.forEach((m) => {
  matchingScoresMap[String(m.id)] = m.matching_scores || {};
});

if (isMounted) {
  setDbMatchingScores(matchingScoresMap);
}

      console.log("SUPABASE MEMBERS", members);
      console.log("SUPABASE BOOKING SETTINGS", bookingSettings);

      const membersMap = new Map(
        members.map((m) => [String(m.id), m])
      );

      const bookingMap = new Map(
        bookingSettings.map((b) => [
          String(b.therapist_id),
          !!b.booking_enabled,
        ])
      );

for (const therapist of teamMembers) {
 if (!therapist.id) continue;

        const dbMember = membersMap.get(String(therapist.id)) || null;

        console.log("CHECK THERAPIST", {
          name: therapist.name,
          id: therapist.id,
          dbMember,
          calendar_mode: therapist.calendar_mode,
          booking_enabled: bookingMap.get(String(therapist.id)),
        });

        const intakeAllowed =
          dbMember == null
            ? true
            : dbMember.active === false
            ? false
            : !!dbMember.available_for_intake;

        if (!intakeAllowed) {
          console.log("⛔ NOT AVAILABLE:", therapist.name);
          continue;
        }

        let hasAvailability = false;
        const mode = String(therapist.calendar_mode || "").toLowerCase();

        if (mode === "proposal") {
          hasAvailability = true;
        }

        if (mode === "booking") {
          hasAvailability = bookingMap.has(String(therapist.id))
            ? !!bookingMap.get(String(therapist.id))
            : true;
        }

        if (mode === "ics") {
          hasAvailability = true;
        }

        if (hasAvailability) {
          result.push(String(therapist.id));
        }
      }

      console.log("FINAL AVAILABLE IDS", result);
      console.log(
        "FINAL AVAILABLE NAMES",
        teamMembers
  .filter((t) => result.includes(String(t.id)))
          .map((t) => t.name)
      );

      if (isMounted) {
        setAvailableTherapists(result);
      }
    } catch (e) {
      console.error("Availability error", e);
      if (isMounted) setAvailableTherapists([]);
    } finally {
      if (isMounted) setLoadingAvailability(false);
    }
  }

  loadAvailability();

  return () => {
    isMounted = false;
  };
}, [teamMembers]);
 // STEP 10 – ICS + Supabase (blocked_slots)
// -------------------------------------
useEffect(() => {
  if (step !== 10) return;
  if (calendarMode !== "booking") return;
  if (!bookingToken) return;

  let isMounted = true;

  async function loadBookingSlots() {
    setLoadingSlots(true);
    setSlotsError("");

    try {
const from = new Date().toISOString();

const res = await fetch(
  `/api/booking/free-slots?token=${encodeURIComponent(
    bookingToken
  )}&from=${encodeURIComponent(from)}`,
  { cache: "no-store" }
);

const json = await res.json();

if (json.booking_window_days) {
  setBookingWindowDays(Number(json.booking_window_days));
}

      if (!res.ok) {
console.error("FREE SLOTS ERROR FULL:", JSON.stringify(json, null, 2));        if (isMounted) {
          setSlots([]);
          setSlotsError("Kalender konnte nicht geladen werden.");
        }
        return;
      }

      const flatSlots = [];

      for (const dayGroup of json.slots || []) {
        for (const slot of dayGroup.slots || []) {
          flatSlots.push({
            start: new Date(slot.start),
            end: new Date(slot.end),
            googleEventId: slot.googleEventId,
          });
        }
      }

      if (blockedOldTerminISO) {
        const filtered = flatSlots.filter(
          (s) => s.start.toISOString() !== blockedOldTerminISO
        );
        if (isMounted) setSlots(filtered);
      } else {
        if (isMounted) setSlots(flatSlots);
      }
    } catch (err) {
      console.error("BOOKING SLOT LOAD ERROR:", err);
      if (isMounted) {
        setSlots([]);
        setSlotsError("Kalender konnte nicht geladen werden.");
      }
    } finally {
      if (isMounted) setLoadingSlots(false);
    }
  }

  loadBookingSlots();

  return () => {
    isMounted = false;
  };
}, [step, calendarMode, bookingToken, blockedOldTerminISO]);



  // Slots nach Tagen gruppieren
  
 const groupedSlots = useMemo(() => {
  const map = new Map();

  for (const s of slots) {
    const key = s.start.toISOString().slice(0, 10); // YYYY-MM-DD
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(s);
  }

  return Array.from(map.entries()); // [ [day, slots[]], ... ]
}, [slots]);
  // 🔹 Slots nach MONAT → TAG gruppieren
const slotsByMonth = useMemo(() => {
  const map = new Map();

  groupedSlots.forEach(([dayKey, daySlots]) => {
    const date = daySlots[0].start;
    const monthKey = date.toLocaleDateString("de-AT", {
      month: "long",
      year: "numeric",
    });

    if (!map.has(monthKey)) map.set(monthKey, []);
    map.get(monthKey).push([dayKey, daySlots]);
  });

  return Array.from(map.entries());
}, [groupedSlots]);

async function approveHealthRecipient(selectedMember, consentToken, {
  requestId = draftRequestId || anfrageId || null,
  token = bookingToken || tokenFromUrl || null,
  version = form.care_version,
  confirm = true,
} = {}) {
  if (!selectedMember?.id || !selectedMember?.name) {
    throw new Error("RECIPIENT_IDENTITY_UNAVAILABLE");
  }
  if (confirm && !window.confirm(healthDataRecipientNotice(selectedMember.name))) return false;
  const response = await fetch("/api/intake-consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "authorize-recipient", requestId, booking_token: token,
      consentToken, coachId: selectedMember.id, expectedCareVersion: version,
      accepted: true, noticeVersion: HEALTH_DATA_RECIPIENT_NOTICE_VERSION,
    }),
  });
  if (!response.ok) throw new Error("RECIPIENT_CONSENT_UNAVAILABLE");
  return true;
}

async function createOrUpdateDraft(selectedMember) {
  if (requestFinalizedRef.current) return false;
  if (recoveryNeeded || loadingExisting) return false;

  setSavingDraft(true);

  try {
    const requestId = draftRequestId || anfrageId || null;
    if (requestId) {
      const currentResponse = await fetch(
        `/api/public-request?id=${encodeURIComponent(requestId)}&token=${encodeURIComponent(bookingToken || "")}`,
        { cache: "no-store" }
      );
      const current = await currentResponse.json();
      if (!currentResponse.ok || !current.request) {
        throw new Error("REQUEST_RELOAD_FAILED");
      }
      setForm((prev) => ({ ...prev, care_version: current.request.care_version }));
      if (current.request.status !== "draft") {
        setAssignedTherapistId(current.request.assigned_therapist_id);
        return true;
      }
    }
    const res = await fetch("/api/create-request-draft", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
body: JSON.stringify({
  anfrageId: draftRequestId || anfrageId || null,
  booking_token: bookingToken || null,

 coaching_typ: form.coaching_typ,
 
  vorname: form.vorname,
  nachname: form.nachname,
  email: form.email,
  telefon: form.telefon,
  strasse_hausnr: form.strasse_hausnr,
  plz_ort: form.plz_ort,
  geburtsdatum: form.geburtsdatum,
  beschaeftigungsgrad: form.beschaeftigungsgrad,

  structured_time_preference: form.structured_time_preference || [],

  draft_recovery_consent: form.draft_recovery_consent === true,
  draft_current_step: step,

  wunschtherapeut: selectedMember.name,
  assigned_therapist_id: selectedMember.id,
}),
    });

    const json = await res.json();

    if (!res.ok) {
      console.error("DRAFT SAVE ERROR:", json);
      alert("Fehler beim Vorbereiten der Anfrage");
      return false;
    }

setDraftRequestId(json.id);
setBookingToken(json.booking_token);
setForm((prev) => ({ ...prev, care_version: json.care_version }));
setAssignedTherapistId(
  json.assigned_therapist_id || selectedMember.id
);

    return true;
  } catch (err) {
    console.error("DRAFT SAVE FAILED:", err);
    alert("Fehler beim Vorbereiten der Anfrage");
    return false;
  } finally {
    setSavingDraft(false);
  }
}
  // -------------------------------------
  // Formular absenden
  // -------------------------------------
const send = async () => {
  if (submitting) return;
  if (!form.check_agb || !form.check_datenschutz) {
    alert("Bitte bestätige die AGB und die Kenntnisnahme der Datenschutzerklärung.");
    return;
  }
  if (form.themen.length > 0 && !topicConsentToken) {
    alert("Für die Themenorientierung ist eine eigene Einwilligung erforderlich.");
    return;
  }
  const hasSituationData = Boolean(
    form.anliegen?.trim() || form.leidensdruck || form.verlauf?.trim() ||
    form.diagnose || form.ziel?.trim() || form.check_gesundheit ||
    form.preferred_times?.trim()
  );
  if (hasSituationData && !situationConsentToken) {
    alert("Für persönliche Angaben ist eine eigene Einwilligung erforderlich.");
    return;
  }
  setSubmitting(true);

  if (!assignedTherapistId) {
    alert("Bitte wähle eine Therapeutin oder einen Therapeuten aus.");
    setSubmitting(false);
    return;
  }

  try {
    const recipient = selectedTherapist || teamMembers.find((member) =>
      String(member.id) === String(assignedTherapistId)
    );
    const recipientConsents = [
      form.themen.length > 0 ? topicConsentToken : null,
      hasSituationData ? situationConsentToken : null,
    ].filter(Boolean);
    if (recipientConsents.length > 0) {
      if (!window.confirm(healthDataRecipientNotice(recipient?.name))) {
        setSubmitting(false);
        return;
      }
      for (const consentToken of recipientConsents) {
        const authorized = await approveHealthRecipient(recipient, consentToken, {
          requestId: draftRequestId || anfrageId || null,
          token: bookingToken || tokenFromUrl || null,
          version: form.care_version,
          confirm: false,
        });
        if (!authorized) throw new Error("RECIPIENT_CONSENT_UNAVAILABLE");
      }
    }
    // 1) Bei booking: echten Termin zuerst buchen
    if (calendarMode === "booking") {
if (!bookingToken || !form.terminISO) {
  alert("Bitte wähle zuerst einen Termin.");
  setSubmitting(false);
  return;
}

      const bookingRes = await fetch("/api/booking/book", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token: bookingToken,
          start: form.terminISO,
          durationMin: 30,
          bookingType: "erstgespraech",
          expectedCareVersion: form.care_version,
        }),
      });

      const bookingData = await bookingRes.json().catch(() => null);

      if (!bookingRes.ok) {
        if (bookingData?.error?.startsWith("PUBLISHED_COACH_PRICE")) {
          alert("Technischer Fehler: Die veröffentlichten Sitzungspreise konnten nicht bestätigt werden. Bitte kontaktiere uns unter hallo@mypoise.de.");
          setSubmitting(false);
          return;
        }
if (bookingData?.error === "slot_taken") {
  alert("Dieser Termin wurde gerade vergeben.");
  setStep(10);
  setSubmitting(false);
  return;
}

        console.error("BOOKING ERROR:", bookingData);
        alert("Der Termin konnte nicht gebucht werden.");
        return;
      }
    }

    // 2) Danach Anfrage final speichern
    const res = await fetch("/api/form-submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
body: JSON.stringify({
  ...form,
  topicConsentToken: form.themen.length > 0 ? topicConsentToken : null,
  situationConsentToken: hasSituationData ? situationConsentToken : null,
  agbAccepted: form.check_agb === true,
  agbVersion: AGB_VERSION,
  privacyNoticeAcknowledged: form.check_datenschutz === true,
  privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
  formStartedAt,
  anfrageId: draftRequestId || anfrageId || null,
  booking_token: bookingToken || null,
        assigned_therapist_id: assignedTherapistId,
        therapist_from_url: form.wunschtherapeut,
        terminwunsch_text: form.preferred_times || null,
      }),
    });

    const data = await res.json().catch(() => null);

if (!res.ok) {
  if (data?.error?.startsWith("PUBLISHED_COACH_PRICE")) {
    alert("Technischer Fehler: Die veröffentlichten Sitzungspreise konnten nicht bestätigt werden. Bitte kontaktiere uns unter hallo@mypoise.de.");
    setSubmitting(false);
    return;
  }
  alert("Fehler – Anfrage konnte nicht gesendet werden.");
  setSubmitting(false);
  return;
}

requestFinalizedRef.current = true;

alert("Danke – deine Anfrage wurde erfolgreich gesendet 🤍");
} catch (err) {
  console.error("Client Fehler:", err);
  alert("Unerwarteter Fehler – bitte später erneut versuchen.");
  setSubmitting(false);
}
};

async function grantScopedConsent(scope) {
  if (healthDataConsentBusy) return;
  setHealthDataConsentBusy(true);
  setHealthDataConsentError("");

  try {
    const isTopic = scope === TOPIC_CONSENT_SCOPE;
    const version = isTopic ? TOPIC_CONSENT_VERSION : SITUATION_CONSENT_VERSION;
    const requestId = draftRequestId || anfrageId || null;
    const bookingTokenForRequest = bookingToken || tokenFromUrl || null;
    const grantResponse = await fetch("/api/intake-consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "grant",
        scope,
        version,
        accepted: true,
        requestId,
        booking_token: bookingTokenForRequest,
      }),
    });
    const grantData = await grantResponse.json();
    if (!grantResponse.ok || !grantData.consentToken) {
      throw new Error("CONSENT_GRANT_FAILED");
    }

    if (requestId) {
      const requestResponse = await fetch(
        `/api/public-request?id=${encodeURIComponent(requestId)}&token=${encodeURIComponent(bookingTokenForRequest || "")}`,
        {
          cache: "no-store",
          headers: isTopic
            ? { "x-topic-consent": grantData.consentToken }
            : { "x-situation-consent": grantData.consentToken },
        }
      );
      const requestData = await requestResponse.json();
      if (!requestResponse.ok || !requestData.request) {
        await fetch("/api/intake-consent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "revoke",
            requestId,
            booking_token: bookingTokenForRequest,
            consentToken: grantData.consentToken,
          }),
        });
        throw new Error("CONSENT_DATA_LOAD_FAILED");
      }

      const data = requestData.request;
      setForm((prev) => ({
        ...prev,
        care_version: data.care_version,
        ...(isTopic ? {
          themen: Array.isArray(data.themen) ? data.themen : [],
        } : {
          anliegen: data.anliegen || "",
          leidensdruck: data.leidensdruck || "",
          verlauf: data.verlauf || "",
          diagnose: data.diagnose || "",
          ziel: data.ziel || "",
          check_gesundheit: Boolean(data.check_suizid),
          preferred_times: data.terminwunsch_text || "",
        }),
      }));
    }

    if (isTopic) {
      setTopicConsentToken(grantData.consentToken);
      setTopicConsentGranted(true);
    } else {
      setSituationConsentToken(grantData.consentToken);
      setSituationConsentGranted(true);
    }
  } catch {
    setHealthDataConsentError(
      "Die Einwilligung konnte nicht sicher gespeichert werden. Bitte versuche es erneut."
    );
  } finally {
    setHealthDataConsentBusy(false);
  }
}

async function revokeScopedConsent(scope) {
  const consentToken = scope === TOPIC_CONSENT_SCOPE
    ? topicConsentToken : situationConsentToken;
  if (healthDataConsentBusy || !consentToken) return;
  setHealthDataConsentBusy(true);
  setHealthDataConsentError("");

  try {
    const requestId = draftRequestId || anfrageId || null;
    const response = await fetch("/api/intake-consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "revoke",
        requestId,
        booking_token: bookingToken || tokenFromUrl || null,
        consentToken,
        scope,
      }),
    });
    if (!response.ok) throw new Error("CONSENT_REVOKE_FAILED");

    if (scope === TOPIC_CONSENT_SCOPE) {
      setTopicConsentToken("");
      setTopicConsentGranted(false);
      setDirectSelectionMode(true);
      setForm((prev) => ({ ...prev, themen: [] }));
    } else {
      setSituationConsentToken("");
      setSituationConsentGranted(false);
      setForm((prev) => ({
        ...prev, anliegen: "", leidensdruck: "", verlauf: "",
        diagnose: "", ziel: "", check_gesundheit: false, preferred_times: "",
      }));
    }
    setConsentGateComplete(false);
  } catch {
    setHealthDataConsentError(
      "Der Widerruf konnte nicht bestätigt werden. Bitte versuche es erneut oder kontaktiere Poise."
    );
  } finally {
    setHealthDataConsentBusy(false);
  }
}



  // -------------------------------------
  // Render
  // -------------------------------------

  if (recoveryNeeded) {
    return <ClientLinkRecovery requestId={anfrageId || undefined} purpose={recoveryPurpose} />;
  }
  if (loadingExisting) return <p role="status">Anfrage wird geladen …</p>;

  return (
    <div className="form-wrapper">
      <div className="intake-logo">
        <Image
          src="/IMG_7599.png"
          width={148}
          height={161}
          alt="Poise Logo"
          priority
        />
      </div>
      <div className="intake-progress">
        <StepIndicator step={displayStep} total={totalSteps} />
        <div
          className="intake-progress-track"
          role="progressbar"
          aria-label="Fortschritt im Anfrageformular"
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={displayStep + 1}
          aria-valuetext={`Schritt ${displayStep + 1} von ${totalSteps}`}
        >
          <div style={{ width: `${Math.round(((displayStep + 1) / totalSteps) * 100)}%` }} />
        </div>
        <p className="intake-progress-label">Schritt {displayStep + 1} von {totalSteps}</p>
      </div>
      {!welcomeCompleted ? (
        <section className="intake-welcome" aria-labelledby="welcome-heading">
          <h1 id="welcome-heading">Willkommen bei Poise</h1>
          <div className="intake-welcome-copy">
            <p>Schön, dass du da bist.</p>
            <p>
              Manchmal ist es gar nicht so einfach, den ersten Schritt zu machen.
              Wir möchten dir helfen, eine Begleitung zu finden, die zu dir und
              deinem Anliegen passt.
            </p>
            <p>
              Dafür stellen wir dir auf den nächsten Seiten einige Fragen zu deiner
              aktuellen Situation, deinen Wünschen und deinen Bedürfnissen.
            </p>
            <p>
              Nimm dir dafür in Ruhe Zeit. Es gibt keine richtigen oder falschen
              Antworten.
            </p>
          </div>
          <p className="intake-welcome-duration">Dauer: ungefähr 5–10 Minuten</p>
          <button
            type="button"
            className="intake-start-button"
            onClick={() => setWelcomeCompleted(true)}
          >
            Fragebogen starten
          </button>
          <p className="intake-welcome-note">
            Im nächsten Schritt erklären wir dir, wie wir deine Angaben vertraulich
            verarbeiten.
          </p>
        </section>
      ) : (
        <>
     <input
  type="text"
  name="website"
  value={form.website}
  onChange={(e) =>
    setForm({
      ...form,
      website: e.target.value,
    })
  }
  style={{
    position: "absolute",
    left: "-9999px",
    opacity: 0,
    pointerEvents: "none",
  }}
  autoComplete="off"
  tabIndex={-1}
/>
      {!consentGateComplete ? (
        <section aria-labelledby="intake-consent-heading">
          <h1 id="intake-consent-heading">Deine Auswahl und Angaben</h1>
          <p>
            Die Themenauswahl und persönliche Angaben sind freiwillig. Du kannst
            auch ohne Themen direkt eine Fachperson auswählen.
          </p>
          <p>
            <a href="https://mypoise.de/privacy-policy/" target="_blank" rel="noopener noreferrer">
              Datenschutzerklärung
            </a>
          </p>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={topicConsentGranted}
              disabled={healthDataConsentBusy}
              onChange={(event) => event.target.checked
                ? grantScopedConsent(TOPIC_CONSENT_SCOPE)
                : revokeScopedConsent(TOPIC_CONSENT_SCOPE)}
            />
            {TOPIC_CONSENT_TEXT}
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={situationConsentGranted}
              disabled={healthDataConsentBusy}
              onChange={(event) => event.target.checked
                ? grantScopedConsent(SITUATION_CONSENT_SCOPE)
                : revokeScopedConsent(SITUATION_CONSENT_SCOPE)}
            />
            {SITUATION_CONSENT_TEXT}
          </label>
          {healthDataConsentBusy && <p role="status">Einwilligung wird sicher gespeichert …</p>}
          {healthDataConsentError && <p role="alert">{healthDataConsentError}</p>}
          <div className="footer-buttons">
            <button type="button" onClick={() => setWelcomeCompleted(false)}>
              Zurück
            </button>
            <button
              type="button"
              disabled={!topicConsentGranted || healthDataConsentBusy}
              onClick={() => {
                setDirectSelectionMode(false);
                setStep(0);
                setConsentGateComplete(true);
              }}
            >
              Themen auswählen
            </button>
            <button
              type="button"
              disabled={healthDataConsentBusy}
              onClick={() => {
                setDirectSelectionMode(true);
                setForm((prev) => ({ ...prev, themen: [] }));
                setStep(situationConsentGranted ? 1 : 5);
                setConsentGateComplete(true);
              }}
            >
              Ohne Themen direkt auswählen
            </button>
          </div>
        </section>
      ) : (
        <>
      <div style={{ marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => setConsentGateComplete(false)}
          disabled={healthDataConsentBusy}
        >
          Einwilligungen ändern
        </button>
        {healthDataConsentError && <p role="alert">{healthDataConsentError}</p>}
      </div>
{step === 0 && topicConsentGranted && !directSelectionMode && (
  <div className="step-container">
    <h2>Was ist dein aktuelles Anliegen?</h2>
    <p style={{ opacity: 0.7 }}>
      Wähle freiwillig Themen für die thematische Orientierung oder fahre ohne
      Themen fort.
    </p>

    <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
      {THEMEN.map((t) => {
        const active = form.themen.includes(t.key);

        return (
          <button
            key={t.key}
            type="button"
            onClick={() =>
              setForm({
                ...form,
                themen: active
                  ? form.themen.filter((x) => x !== t.key)
                  : [...form.themen, t.key],
              })
            }
            style={{
              textAlign: "left",
              padding: "14px 16px",
              borderRadius: 16,
              border: active
                ? "2px solid #A27C77"
                : "1px solid #ddd",
             background: active ? "#F3E9E7" : "#fff",
color: "#000", // ✅ FIX: Text IMMER schwarz
            }}
          >
            <strong>{t.label}</strong>
            <div style={{ fontSize: 14, opacity: 0.7, marginTop: 4 }}>
              {t.description}
            </div>
          </button>
        );
      })}
    </div>

    <div className="footer-buttons">
      <button onClick={next}>
        Weiter
      </button>
    </div>
  </div>
)}


      {/* STEP 1 – freiwillige persönliche Angaben */}
      {step === 1 && (
        <div className="step-container">
          <h2>Wie erlebst du deine aktuelle Situation? (optional)</h2>
          <select
            value={form.leidensdruck}
            onChange={(e) =>
              setForm({ ...form, leidensdruck: e.target.value })
            }
          >
            <option value="">Keine Angabe</option>
            <option>niedrig</option>
            <option>mittel</option>
            <option>hoch</option>
            <option>sehr hoch</option>
          </select>
          <div className="footer-buttons">
            <button onClick={back}>Zurück</button>
            <button onClick={next}>
              Weiter
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 – Verlauf */}
      {step === 2 && (
        <div className="step-container">
          <h2>Wie lange beschäftigt dich dein Anliegen schon?</h2>
          <textarea
            value={form.verlauf}
            onChange={(e) =>
              setForm({ ...form, verlauf: e.target.value })
            }
          />
          <div className="footer-buttons">
            <button onClick={back}>Zurück</button>
            <button onClick={next}>
              Weiter
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 – optionale Diagnoseangabe */}
      {step === 3 && (
        <div className="step-container">
          <h2>Möchtest du eine Diagnose angeben? (optional)</h2>
          <select
            value={form.diagnose}
            onChange={(e) =>
              setForm({ ...form, diagnose: e.target.value })
            }
          >
            <option value="">Keine Angabe</option>
            <option>Ja</option>
            <option>Nein</option>
          </select>
          <div className="footer-buttons">
            <button onClick={back}>Zurück</button>
            <button onClick={next}>
              Weiter
            </button>
          </div>
        </div>
      )}

      {/* STEP 4 – Ziel */}
{step === 4 && (
  <div className="step-container">
    <h2>Möchtest du noch etwas zu deiner Situation oder deinem Ziel mitteilen? (optional)</h2>

    <textarea
      value={form.anliegen}
      onChange={(event) => setForm({ ...form, anliegen: event.target.value })}
      placeholder="Deine Angaben sind freiwillig."
      style={{ width: "100%", minHeight: 100 }}
    />

    <textarea
      value={form.ziel}
      onChange={(e) =>
        setForm({ ...form, ziel: e.target.value })
      }
      placeholder="Zum Beispiel: mehr innere Ruhe, besser mit Stress umgehen, Klarheit gewinnen …"
    />

    <div className="footer-buttons">
      <button onClick={back}>Zurück</button>
      <button onClick={next}>
        Weiter
      </button>
    </div>
  </div>
)}


      {/* STEP 5 – Kontaktdaten */}
      {step === 5 && (
        <div className="step-container">
          <h2>Kontaktdaten</h2>
<div style={{ marginBottom: 24 }}>
  <p style={{ fontWeight: 600, marginBottom: 12 }}>
    Für wen suchst du Unterstützung?
  </p>

  <div style={{ display: "grid", gap: 12 }}>
    <button
      type="button"
      onClick={() =>
        setForm({
          ...form,
          coaching_typ: "einzel",
        })
      }
      style={{
        textAlign: "left",
        padding: "14px 16px",
        borderRadius: 16,
        border:
          form.coaching_typ === "einzel"
            ? "2px solid #A27C77"
            : "1px solid #ddd",
        background:
          form.coaching_typ === "einzel"
            ? "#F3E9E7"
            : "#fff",
        color: "#000",
        cursor: "pointer",
      }}
    >
      <strong>Ich suche Unterstützung für mich</strong>
    </button>

    <button
      type="button"
      onClick={() =>
        setForm({
          ...form,
          coaching_typ: "paar",
        })
      }
      style={{
        textAlign: "left",
        padding: "14px 16px",
        borderRadius: 16,
        border:
          form.coaching_typ === "paar"
            ? "2px solid #A27C77"
            : "1px solid #ddd",
        background:
          form.coaching_typ === "paar"
            ? "#F3E9E7"
            : "#fff",
        color: "#000",
        cursor: "pointer",
      }}
    >
      <strong>Wir suchen Unterstützung als Paar</strong>

      <div
        style={{
          fontSize: 14,
          color: "#666",
          marginTop: 4,
        }}
      >
        Paarcoaching
      </div>
    </button>
  </div>
</div>
          <input
            placeholder="Vorname"
            value={form.vorname}
            onChange={(e) =>
              setForm({ ...form, vorname: e.target.value })
            }
            style={
              errors.vorname
                ? { borderColor: "#d33", borderWidth: 2 }
                : {}
            }
          />
          {errors.vorname && (
            <p style={{ color: "#d33", fontSize: 14 }}>{errors.vorname}</p>
          )}

          <input
            placeholder="Nachname"
            value={form.nachname}
            onChange={(e) =>
              setForm({ ...form, nachname: e.target.value })
            }
            style={
              errors.nachname
                ? { borderColor: "#d33", borderWidth: 2 }
                : {}
            }
          />
          {errors.nachname && (
            <p style={{ color: "#d33", fontSize: 14 }}>{errors.nachname}</p>
          )}

          <input
            placeholder="E-Mail"
            type="email"
            value={form.email}
            onChange={(e) =>
              setForm({ ...form, email: e.target.value })
            }
            style={
              errors.email
                ? { borderColor: "#d33", borderWidth: 2 }
                : {}
            }
          />
          {errors.email && (
            <p style={{ color: "#d33", fontSize: 14 }}>{errors.email}</p>
          )}

          <input
            placeholder="Telefonnummer"
            type="tel"
            value={form.telefon}
            onChange={(e) =>
              setForm({ ...form, telefon: e.target.value })
            }
            style={
              errors.telefon
                ? { borderColor: "#d33", borderWidth: 2 }
                : {}
            }
          />
          {errors.telefon && (
            <p style={{ color: "#d33", fontSize: 14 }}>{errors.telefon}</p>
          )}

         <input
  placeholder="Straße & Hausnummer"
  value={form.strasse_hausnr}
  onChange={(e) =>
    setForm({ ...form, strasse_hausnr: e.target.value })
  }
/>

<input
  placeholder="PLZ & Ort"
  value={form.plz_ort}
  onChange={(e) =>
    setForm({ ...form, plz_ort: e.target.value })
  }
/>

          {errors.adresse && (
            <p style={{ color: "#d33", fontSize: 14 }}>{errors.adresse}</p>
          )}

          <input
            type="date"
            value={form.geburtsdatum}
            onChange={(e) =>
              setForm({ ...form, geburtsdatum: e.target.value })
            }
            style={
              errors.geburtsdatum
                ? { borderColor: "#d33", borderWidth: 2 }
                : {}
            }
          />
          {errors.geburtsdatum && (
            <p style={{ color: "#d33", fontSize: 14 }}>
              {errors.geburtsdatum}
            </p>
          )}

          <div className="footer-buttons">
            <button onClick={back}>Zurück</button>
           <button
  onClick={() => {
    if (!validateClientData(form)) return;

    if (form.coaching_typ === "paar") {
      setForm((prev) => ({
        ...prev,
        beschaeftigungsgrad: "",
      }));

      setStep(7);
      return;
    }

    next();
  }}
>
  Weiter
</button>
          </div>
        </div>
      )}
{/* STEP 6 – Beschäftigungsgrad */}
{step === 6 && (
  <div className="step-container">
    <h2>Beschäftigungsgrad</h2>

    <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
      {/* Berufstätig */}
      <button
        type="button"
        onClick={() =>
          setForm({
            ...form,
            beschaeftigungsgrad: "berufstaetig",
          })
        }
        style={{
          textAlign: "left",
          padding: "14px 16px",
          borderRadius: 16,
          border:
            form.beschaeftigungsgrad === "berufstaetig"
              ? "2px solid #A27C77"
              : "1px solid #ddd",
          background:
            form.beschaeftigungsgrad === "berufstaetig"
              ? "#F3E9E7"
              : "#fff",
          color: "#000", // ✅ WICHTIG: Textfarbe erzwingen
          cursor: "pointer",
        }}
      >
        <strong>Berufstätig</strong>
      </button>

      {/* In Ausbildung */}
      <button
        type="button"
        onClick={() =>
          setForm({
            ...form,
            beschaeftigungsgrad: "ausbildung",
          })
        }
        style={{
          textAlign: "left",
          padding: "14px 16px",
          borderRadius: 16,
          border:
            form.beschaeftigungsgrad === "ausbildung"
              ? "2px solid #A27C77"
              : "1px solid #ddd",
          background:
            form.beschaeftigungsgrad === "ausbildung"
              ? "#F3E9E7"
              : "#fff",
          color: "#000", // ✅ auch hier
          cursor: "pointer",
        }}
      >
        <strong>In Ausbildung</strong>
        <div style={{ fontSize: 14, color: "#666", marginTop: 4 }}>
          beziehe kein Einkommen
        </div>
      </button>
    </div>

    <div className="footer-buttons">
      <button onClick={back}>Zurück</button>
      <button disabled={!form.beschaeftigungsgrad} onClick={next}>
        Weiter
      </button>
    </div>
  </div>
)}


      {/* STEP 7 – Hinweise / Datenschutz */}
      {step === 7 && (
        <div className="step-container">
          <h2>Wichtige Hinweise</h2>

          {/* Frühe, grobe Zeitpräferenz – optional, vor der Coach-Auswahl */}
          <div style={{ marginBottom: 20 }}>
            <h3 style={{ marginBottom: 8 }}>
              Wann kommen Termine für dich grundsätzlich infrage?
            </h3>
            <p style={{ fontSize: 14, color: "#666", marginTop: 0 }}>
              Das hilft uns einzuschätzen, welche Coaches zeitlich gut zu dir
              passen. Konkrete Terminmöglichkeiten kannst du später angeben.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {TIME_PREFERENCE_OPTIONS.map((option) => {
                const selected = (
                  form.structured_time_preference || []
                ).includes(option.key);

                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => {
                      setForm((prev) => {
                        const current = prev.structured_time_preference || [];
                        const next = current.includes(option.key)
                          ? current.filter((k) => k !== option.key)
                          : [...current, option.key];

                        return { ...prev, structured_time_preference: next };
                      });
                    }}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 999,
                      border: selected
                        ? "2px solid #A27C77"
                        : "1px solid #ddd",
                      background: selected ? "#F3E9E7" : "#fff",
                      color: "#000",
                      cursor: "pointer",
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.check_datenschutz}
              onChange={() =>
                setForm({
                  ...form,
                  check_datenschutz: !form.check_datenschutz,
                })
              }
            />
<span>
  Ich bestätige, dass ich die{" "}
  <a
    href="https://mypoise.de/privacy-policy/"
    target="_blank"
    rel="noopener noreferrer"
    onClick={(e) => e.stopPropagation()}
    style={{
      color: "#111",
      textDecoration: "underline",
      fontWeight: 600,
    }}
  >
    Datenschutzerklärung zur Kenntnis genommen habe
  </a>
  .
</span>
          </label>

          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.check_agb}
              onChange={() => setForm({ ...form, check_agb: !form.check_agb })}
            />
            Ich akzeptiere die{" "}
            <a href="https://mypoise.de/agb/" target="_blank" rel="noopener noreferrer">
              AGB
            </a>.
          </label>

          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.check_online_setting}
              onChange={() =>
                setForm({
                  ...form,
                  check_online_setting:
                    !form.check_online_setting,
                })
              }
            />
            Ich habe Kamera & Mikrofon und sorge für ruhige
            Umgebung.
          </label>

          {situationConsentGranted && <label className="checkbox">
            <input
              type="checkbox"
              checked={form.check_gesundheit}
              onChange={() =>
                setForm({
                  ...form,
                  check_gesundheit: !form.check_gesundheit,
                })
              }
            />
            Ich habe keine akuten Suizidgedanken /
            akute Selbstgefährdung.
          </label>}
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={form.draft_recovery_consent}
                      onChange={() =>
                        setForm({
                          ...form,
                          draft_recovery_consent: !form.draft_recovery_consent,
                        })
                      }
                    />
                    {DRAFT_RECOVERY_CONSENT_TEXT}
                  </label>
          <div className="footer-buttons">
<button
  onClick={() => {
    if (form.coaching_typ === "paar") {
      setStep(5);
      return;
    }

    back();
  }}
>
  Zurück
</button>            <button
              disabled={
                !form.check_datenschutz ||
                !form.check_agb ||
                !form.check_online_setting ||
                (situationConsentGranted && !form.check_gesundheit)
              }
              onClick={next}
            >
              Weiter
            </button>
          </div>
        </div>
      )}

{step === 8 && (
  <div className="step-container">
    {step8Members.length === 0 ? (
      <>
        <h2>Aktuell keine Fachpersonen verfügbar</h2>
        <p>
          Im Moment nimmt niemand aus unserem Team neue Klient:innen an.
          Bitte kontaktiere uns direkt oder versuche es später erneut.
        </p>
        <div className="footer-buttons">
          <button onClick={back}>Zurück</button>
        </div>
      </>
    ) : (
      <>
        <h2>
          {isAdminResume
            ? "Diese Therapeut:innen wurden für dich ausgewählt"
            : "Wer könnte gut zu dir passen?"}
        </h2>

        <p style={{ marginBottom: 24 }}>
          Die Liste zeigt Fachpersonen, die aktuell neue Klient:innen annehmen.
          Verfügbare Termine werden nach deiner Auswahl geprüft.
        </p>
<TeamCarousel
  members={step8Members.map((m) => {
    const isProposal = String(m.calendar_mode || "").toLowerCase() === "proposal";

    return {
      ...m,
      proposalConstraintLabel: isProposal
        ? getProposalConstraintLabel({
            earliestTime: m.proposal_earliest_time,
            latestTime: m.proposal_latest_time,
          })
        : null,
      proposalConstraintConflict: isProposal
        ? mayConflictWithPreference({
            calendarMode: m.calendar_mode,
            earliestTime: m.proposal_earliest_time,
            latestTime: m.proposal_latest_time,
            timePreference: form.structured_time_preference,
          })
        : false,
    };
  })}
  onSelect={async (member) => {
    if (requestFinalizedRef.current) return;
    if (savingDraft) return;

    setAssignedTherapistId(member.id);

    const ok = await createOrUpdateDraft(member);
    if (!ok) return;

    setSelectedDay(null);
    setSlots([]);

    setForm((prev) => ({
      ...prev,
      wunschtherapeut: member.name,
      assigned_therapist_id: member.id,
      terminISO: "",
      terminDisplay: "",
    }));

    next();
  }}
/>

        <div className="footer-buttons">
          <button onClick={back}>Zurück</button>
        </div>
      </>
    )}
  </div>
)}




      {/* STEP 9 – Story / Infos zum Ablauf */}
{step === 9 &&
  (() => {
    const t = selectedTherapist || {};

    const slides = [
            {
              title: "Schön, dass du da bist 🤍",
              text: `Danke für dein Vertrauen.

Du hast **${t.name || "deine Begleitung"}** ausgewählt — eine sehr gute Wahl.

Wir führen dich jetzt ganz kurz durch den Ablauf,
bevor du deinen Termin auswählst.`,
            },
            {
              title: "Wie startet der Prozess?",
              text: `Ihr beginnt mit einem **kostenlosen Erstgespräch (30 Min)** im Video-Call.

Ihr lernt euch kennen, besprecht das Anliegen
und klärt organisatorische Fragen.

Danach entscheiden beide frei, ob ihr weiter zusammenarbeitet.`,
            },
            {
  title: "Wie geht es danach weiter?",
  text: `Wenn ihr weitermacht:

• Sitzungen à **${
    form.coaching_typ === "paar"
      ? t.paarcoaching_dauer_min ?? "–"
      : 60
  } Minuten**
• Online per Video-Call
• Ca. 8–10 Sitzungen im Durchschnitt
• Offenes Tempo & Anpassung jederzeit möglich`,
},
          {
  title: `Kosten bei ${t.name || "deiner Begleitung"}`,
  text:
    form.coaching_typ === "paar"
      ? `Paarcoaching: ${t.paarcoaching_preis ?? "–"} € / ${
          t.paarcoaching_dauer_min ?? "–"
        } Min

Das Erstgespräch (30 Min. Video-Call) ist kostenlos. Weitere Sitzungen sind kostenpflichtige Selbstzahlerleistungen.
${SELF_PAYMENT_NOTICE}`
      : `Standardtarif: ${t.preis_std ?? "–"} € / 60 Min
Ermäßigt (Studierende / Azubi): ${
          t.preis_ermaessigt ?? "–"
        } € / 60 Min

Das Erstgespräch (30 Min. Video-Call) ist kostenlos. Weitere Sitzungen sind kostenpflichtige Selbstzahlerleistungen.
${SELF_PAYMENT_NOTICE}`,
},
          ];

          const isLast = subStep9 === slides.length - 1;

          return (
            <div className="step-container">
              <h2>{slides[subStep9].title}</h2>

              <p
                style={{
                  whiteSpace: "pre-line",
                  lineHeight: 1.55,
                }}
              >
                {slides[subStep9].text}
              </p>

              <div className="footer-buttons">
                {subStep9 > 0 ? (
                  <button
                    onClick={() => setSubStep9((v) => v - 1)}
                  >
                    Zurück
                  </button>
                ) : (
                  <button onClick={back}>Zurück</button>
                )}

                {!isLast ? (
                  <button
                    onClick={() => setSubStep9((v) => v + 1)}
                  >
                    Weiter
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setSubStep9(0);
                      next();
                    }}
                  >
                    Weiter zur Terminwahl
                  </button>
                )}
              </div>
            </div>
          );
        })()}

     {/* STEP 10 – Terminwahl */}
{step === 10 && (
  <div className="step-container">
    <h2>Erstgespräch – Termin wählen</h2>

    {/* ================================================= */}
    {/* =============== PROPOSAL MODE =================== */}
    {/* ================================================= */}
    {calendarMode === "proposal" && (
      <>
        {(() => {
          const preferenceText = formatTimePreference(
            form.structured_time_preference
          );
          const constraintLabel = getProposalConstraintLabel({
            earliestTime: selectedTherapist?.proposal_earliest_time,
            latestTime: selectedTherapist?.proposal_latest_time,
          });

          const mayConflict = mayConflictWithPreference({
            calendarMode,
            earliestTime: selectedTherapist?.proposal_earliest_time,
            latestTime: selectedTherapist?.proposal_latest_time,
            timePreference: form.structured_time_preference,
          });

          if (!preferenceText && !constraintLabel) return null;

          return (
            <div
              style={{
                marginBottom: 16,
                padding: "10px 12px",
                borderRadius: 10,
                background: mayConflict ? "#FFF4E6" : "#F3E9E7",
                fontSize: 14,
              }}
            >
              {preferenceText && (
                <div style={{ marginBottom: 8 }}>
                  {preferenceText === "zeitlich flexibel bist"
                    ? "Du hast angegeben, dass du zeitlich flexibel bist."
                    : `Du hast angegeben, dass Termine für dich grundsätzlich ${preferenceText} infrage kommen.`}
                </div>
              )}
              {mayConflict && (
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  Zeitlich möglicherweise nicht passend
                </div>
              )}
              {constraintLabel && <div>
                {selectedTherapist?.name || "Diese Begleitung"} bietet{" "}
                {constraintLabel.charAt(0).toLowerCase() + constraintLabel.slice(1)}.
                {!mayConflict && " Bitte berücksichtige das bei deinen Vorschlägen."}
              </div>}

              <button
                type="button"
                onClick={goBackToCoachSelection}
                style={{
                  marginTop: 10,
                  background: "transparent",
                  border: "none",
                  color: "#A27C77",
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Passt das zeitlich nicht? ← Anderen Coach auswählen
              </button>
            </div>
          );
        })()}

        <h3>Welche Tage oder konkreten Zeiten passen dir besonders gut?</h3>

        <textarea
          placeholder="z.B. Montag Nachmittag, Dienstag Vormittag…"
          value={form.preferred_times || ""}
          onChange={(e) =>
            setForm({ ...form, preferred_times: e.target.value })
          }
          style={{
            marginTop: 12,
            width: "100%",
            minHeight: 120,
          }}
        />

        <div className="footer-buttons" style={{ marginTop: 16 }}>
          <button onClick={back}>Zurück</button>
          <button disabled={!form.preferred_times} onClick={next}>
            Weiter zur Zusammenfassung
          </button>
        </div>
      </>
    )}

    {/* ================================================= */}
    {/* ================== booking MODE ===================== */}
    {/* ================================================= */}
    {calendarMode === "booking" && (
      <>
        {loadingSlots && <p>Kalender wird geladen…</p>}
        {slotsError && <p style={{ color: "red" }}>{slotsError}</p>}

        {!loadingSlots && !slotsError && groupedSlots.length === 0 && (
          <p>Keine freien Termine verfügbar.</p>
        )}

        {/* 📅 DATUM */}
        {!loadingSlots && groupedSlots.length > 0 && (
          <>
            <h3>Datum auswählen</h3>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {groupedSlots.map(([day, list]) => (
                <button
                  key={day}
                  onClick={() => {
                    setSelectedDay(day);
                    setForm({ ...form, terminISO: "", terminDisplay: "" });
                  }}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 12,
                    border:
                      selectedDay === day ? "2px solid #A27C77" : "1px solid #ddd",
                    background: selectedDay === day ? "#F3E9E7" : "#fff",
                  }}
                >
                  {formatDate(list[0].start)}
                </button>
              ))}
            </div>
          </>
        )}

        {/* ⏰ UHRZEIT */}
        {selectedDay && (
          <>
            <h3 style={{ marginTop: 16 }}>Uhrzeit auswählen</h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 10,
                marginTop: 8,
              }}
            >
              {(groupedSlots.find(([day]) => day === selectedDay)?.[1] ?? []).map((s) => (
                <button
                  key={s.start.toISOString()}
                  onClick={() =>
                    setForm({
                      ...form,
                      terminISO: s.start.toISOString(),
                      terminDisplay: `${formatDate(s.start)} ${formatTime(s.start)}`,
                    })
                  }
                  style={{
                    padding: "10px 0",
                    borderRadius: 999,
                    border:
                      form.terminISO === s.start.toISOString()
                        ? "2px solid #A27C77"
                        : "1px solid #ddd",
                    background:
                      form.terminISO === s.start.toISOString()
                        ? "#F3E9E7"
                        : "#fff",
                  }}
                >
                  {formatTime(s.start)}
                </button>
              ))}
            </div>
          </>
        )}

        {form.terminISO && (
          <p style={{ marginTop: 12 }}>
            Gewählt: <strong>{form.terminDisplay}</strong>
          </p>
        )}

        <div className="footer-buttons" style={{ marginTop: 16 }}>
          <button onClick={back}>Zurück</button>
          <button disabled={!form.terminISO} onClick={next}>
            Weiter zur Zusammenfassung
          </button>
        </div>
      </>
    )}
  </div>
)}

{/* STEP 11 – Zusammenfassung */}
{step === 11 && (
  <div className="step-container">
    <h2>Zusammenfassung</h2>

    <div style={{ fontSize: 14, lineHeight: 1.6 }}>
      <p><strong>Name:</strong> {form.vorname} {form.nachname}</p>
      <p><strong>E-Mail:</strong> {form.email}</p>
      <p><strong>Telefon:</strong> {form.telefon}</p>
<p><strong>Adresse:</strong> {form.strasse_hausnr}, {form.plz_ort}</p>
      <p><strong>Geburtsdatum:</strong> {form.geburtsdatum}</p>
      {form.themen.length > 0 && <p><strong>Ausgewählte Themen:</strong> {form.themen.join(", ")}</p>}
      {situationConsentGranted && <>
        <hr style={{ margin: "12px 0" }} />
        <p><strong>Anliegen:</strong> {form.anliegen || "—"}</p>
        <p><strong>Belastung:</strong> {form.leidensdruck || "—"}</p>
        <p><strong>Verlauf:</strong> {form.verlauf || "—"}</p>
        <p><strong>Diagnose:</strong> {form.diagnose || "—"}</p>
        <p><strong>Ziel:</strong> {form.ziel || "—"}</p>
      </>}
      <p><strong>Beschäftigungsgrad:</strong> {form.beschaeftigungsgrad}</p>
      <hr style={{ margin: "12px 0" }} />
      <p><strong>Wunschtherapeut:in:</strong> {form.wunschtherapeut || "—"}</p>
      {/* Termin / Wunschzeiten */}
{calendarMode === "booking" && (
  <p>
    <strong>Erstgespräch-Termin:</strong>{" "}
    {form.terminDisplay || "—"}
  </p>
)}

{calendarMode === "proposal" && (
  <p>
    <strong>Gewünschte Zeiten:</strong><br />
    {form.preferred_times || "—"}
  </p>
)}
    </div>

    <div className="footer-buttons" style={{ marginTop: 16 }}>
      <button onClick={back}>Zurück</button>
<button
  onClick={send}
  disabled={submitting}
  style={{
    opacity: submitting ? 0.6 : 1,
    cursor: submitting ? "not-allowed" : "pointer",
  }}
>
  {submitting ? "Wird gesendet…" : "Anfrage senden"}
</button>    </div>
  </div>
)}

        </>
      )}
        </>
      )}
    </div>
  );
}
