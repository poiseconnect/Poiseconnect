export const dynamic = "force-dynamic";

import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { teamData } from "../../lib/teamData";
import { ensureOpenConversation } from "../../lib/messaging/conversations";
import { loadPublishedCoachingCosts } from "../../lib/loadPublishedCoachingCosts";
import {
  attachHealthDataConsent,
  findActiveHealthDataConsent,
  recordServerEvidence,
  removeRequestAfterConsentLinkFailure,
} from "../../lib/healthDataConsent.js";
import {
  AGB_VERSION,
  PRIVACY_NOTICE_VERSION,
  SITUATION_CONSENT_VERSION,
  TOPIC_CONSENT_VERSION,
} from "../../lib/healthDataConsentShared.js";
import { MATCHING_TOPIC_LABELS } from "../../lib/matchingTopics.js";

function JSONResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function POST(req) {
  try {
    const body = await req.json();
    // Honeypot
if (body.website) {
  return Response.json(
    { error: "spam_detected" },
    { status: 400 }
  );
}

// Formular zu schnell ausgefüllt
if (
  body.formStartedAt &&
  Date.now() - Number(body.formStartedAt) < 8000
) {
  return Response.json(
    { error: "too_fast" },
    { status: 400 }
  );
}
    if (
  !body.email ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email).trim())
) {
  return Response.json(
    { error: "invalid_email" },
    { status: 400 }
  );
}

const requestId = body.rid || body.anfrageId || null;
    


    const supabase = getSupabase();
    if (!supabase) {
      return JSONResponse({ error: "SUPABASE_NOT_CONFIGURED" }, 500);
    }

    if (requestId) {
      if (typeof body.booking_token !== "string" || !body.booking_token.trim()) {
        return JSONResponse({ error: "RECOVERY_REQUIRED" }, 401);
      }
      const { data: existing, error } = await supabase
        .from("anfragen")
        .select("id")
        .eq("id", requestId)
        .eq("booking_token", body.booking_token)
        .maybeSingle();
      if (error) return JSONResponse({ error: "REQUEST_LOAD_FAILED" }, 500);
      if (!existing) return JSONResponse({ error: "REQUEST_NOT_FOUND" }, 404);
    }

    // Vier getrennte Bestätigungen (migrationsfrei über die bestehende
    // Nachweistabelle): AGB- und Datenschutzhinweis-Bestätigung sind Pflicht
    // und werden serverseitig mit Version und Zeitpunkt nachgewiesen.
    if (body.agbAccepted !== true || body.agbVersion !== AGB_VERSION) {
      return JSONResponse({ error: "AGB_ACCEPTANCE_REQUIRED" }, 403);
    }
    if (
      body.privacyNoticeAcknowledged !== true ||
      body.privacyNoticeVersion !== PRIVACY_NOTICE_VERSION
    ) {
      return JSONResponse({ error: "PRIVACY_NOTICE_REQUIRED" }, 403);
    }

    // Themenauswahl: nur bekannte Schlüssel, nur mit aktiver Topics-Einwilligung.
    const selectedTopicKeys = Array.isArray(body.themen)
      ? body.themen.filter((key) => key in MATCHING_TOPIC_LABELS)
      : [];
    let topicConsent = null;
    if (selectedTopicKeys.length > 0) {
      topicConsent = await findActiveHealthDataConsent(
        supabase,
        body.topicConsentToken,
        {
          expectedVersion: TOPIC_CONSENT_VERSION,
          ...(requestId ? { requestId, allowUnlinked: true } : { requestId: null }),
        }
      );
      if (!topicConsent) {
        return JSONResponse({ error: "TOPIC_CONSENT_REQUIRED" }, 403);
      }
    }

    // Persönliche Situationsangaben: nur mit aktiver Situations-Einwilligung.
    const hasSituationData = Boolean(
      String(body.anliegen || "").trim() ||
        body.leidensdruck ||
        String(body.verlauf || "").trim() ||
        body.diagnose ||
        String(body.ziel || "").trim() ||
        body.check_suizid === true ||
        body.check_gesundheit === true ||
        String(body.terminwunsch_text || "").trim()
    );
    let situationConsent = null;
    if (hasSituationData) {
      situationConsent = await findActiveHealthDataConsent(
        supabase,
        body.situationConsentToken,
        {
          expectedVersion: SITUATION_CONSENT_VERSION,
          ...(requestId ? { requestId, allowUnlinked: true } : { requestId: null }),
        }
      );
      if (!situationConsent) {
        return JSONResponse({ error: "SITUATION_CONSENT_REQUIRED" }, 403);
      }
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    const therapistName =
      body.wunschtherapeut || body.therapist_from_url || null;

    if (!therapistName) {
      return JSONResponse({ error: "THERAPIST_MISSING" }, 400);
    }

    const assignedTherapistId = body.assigned_therapist_id || null;
    if (!assignedTherapistId) {
      return JSONResponse(
        { error: "ASSIGNED_THERAPIST_ID_MISSING" },
        400
      );
    }

    const selectedTherapist =
      teamData.find(
        (t) => String(t.id) === String(assignedTherapistId)
      ) ||
      teamData.find(
        (t) =>
          String(t.name).trim() === String(therapistName).trim()
      ) ||
      null;

    const calendarMode = String(
      selectedTherapist?.calendar_mode || "proposal"
    ).toLowerCase();

    const finalTherapistName =
      selectedTherapist?.name || therapistName || "dein Coach";

    const safeVorname = String(body.vorname || "").trim() || "du";

    const costs = await loadPublishedCoachingCosts({
      supabase,
      therapistId: assignedTherapistId,
      coachingType: body.coaching_typ,
    });
    if (costs.error) {
      console.error("INITIAL MAIL PRICING ERROR:", { code: costs.error });
      return JSONResponse({ error: costs.error }, 500);
    }
    const coachingCostsHtml = costs.html;

    const terminISO = body.terminISO || null;
    const startAt = terminISO ? new Date(terminISO) : null;
    const endAt = startAt
      ? new Date(startAt.getTime() + 60 * 60000)
      : null;

    // Anliegen zusammenbauen wie früher (Checkbox + Freitext);
    // nur mit Einwilligung übermittelte Themen als öffentliche Bezeichnungen.
    let anliegenText = "";
    if (topicConsent && selectedTopicKeys.length) {
      anliegenText += "Ausgewählte Themen:\n";
      selectedTopicKeys.forEach((key) => {
        anliegenText += `• ${MATCHING_TOPIC_LABELS[key]}\n`;
      });
    }
    if (body.anliegen?.trim()) {
      anliegenText +=
        (anliegenText ? "\n\n" : "") +
        "Freitext:\n" +
        body.anliegen.trim();
    }

    const payload = {
      vorname: body.vorname || null,
      nachname: body.nachname || null,
      email: body.email || null,
      telefon: body.telefon || null,

      strasse_hausnr: body.strasse_hausnr || null,
      plz_ort: body.plz_ort || null,
      geburtsdatum: body.geburtsdatum || null,
      beschaeftigungsgrad: body.beschaeftigungsgrad || null,

      leidensdruck: body.leidensdruck || null,
      verlauf: body.verlauf || null,
      ziel: body.ziel || null,
      diagnose: body.diagnose || null,

      anliegen: anliegenText || null,

      bevorzugte_zeit: terminISO,
      terminwunsch_text: body.terminwunsch_text || null,

      // Optionale grobe Zeitpräferenz vor der Coach-Auswahl (Version 1).
      // Fehlt sie (alte Anfragen), bleibt der bestehende Flow unverändert.
      structured_time_preference: Array.isArray(body.structured_time_preference)
        ? body.structured_time_preference
        : null,

     wunschtherapeut: finalTherapistName,
assigned_therapist_id: assignedTherapistId,

coaching_typ:
  body.coaching_typ === "paar" ? "paar" : "einzel",

check_datenschutz: Boolean(body.check_datenschutz),
      check_online_setting: Boolean(body.check_online_setting),
      check_suizid: Boolean(
        body.check_suizid ?? body.check_gesundheit
      ),

      status: "neu",
      match_state: body.match_state || "pending",
    };

    let finalRequestId = requestId;

    if (requestId) {
      const { data: updated, error: updateError } = await supabase
        .from("anfragen")
        .update({
          ...payload,
          admin_therapeuten: [],
        })
        .eq("id", requestId)
        .eq("booking_token", body.booking_token)
        .select("id")
        .maybeSingle();

      if (updateError) {
        console.error("UPDATE ERROR:", { code: updateError?.code || null });
        return JSONResponse({ error: "REQUEST_UPDATE_FAILED" }, 500);
      }
      if (!updated) return JSONResponse({ error: "REQUEST_NOT_FOUND" }, 404);
    } else {
      const { data: inserted, error: insertError } = await supabase
        .from("anfragen")
        .insert({
          ...payload,
          booking_token: crypto.randomUUID(),
        })
        .select("id")
        .single();

      if (insertError) {
        console.error("INSERT ERROR:", { code: insertError?.code || null });
        return JSONResponse({ error: "REQUEST_INSERT_FAILED" }, 500);
      }

      finalRequestId = inserted.id;
    }

    try {
      // Einwilligungen der Anfrage zuordnen (bei neuer Anfrage) und die
      // AGB-/Datenschutzhinweis-Bestätigung serverseitig nachweisen.
      for (const consentRow of [topicConsent, situationConsent]) {
        if (!consentRow) continue;
        const linked = await attachHealthDataConsent(
          supabase,
          consentRow,
          finalRequestId
        );
        if (!linked) {
          throw new Error("HEALTH_DATA_CONSENT_LINK_FAILED");
        }
      }
      await recordServerEvidence(supabase, {
        requestId: finalRequestId,
        textVersion: `agb-acceptance:${AGB_VERSION}`,
      });
      await recordServerEvidence(supabase, {
        requestId: finalRequestId,
        textVersion: `privacy-notice:${PRIVACY_NOTICE_VERSION}`,
      });
    } catch {
      console.error("HEALTH_DATA_CONSENT_LINK_FAILED");
      if (!requestId) {
        try {
          await removeRequestAfterConsentLinkFailure(supabase, finalRequestId);
        } catch {
          console.error("HEALTH_DATA_CONSENT_ROLLBACK_FAILED");
        }
      }
      return JSONResponse({ error: "CONSENT_UNAVAILABLE" }, 503);
    }

    await ensureOpenConversation({
      supabase,
      anfrageId: finalRequestId,
      therapistId: assignedTherapistId,
    });

    // Mail (optional – darf DB nicht killen)
    try {
const terminText = terminISO
  ? new Date(terminISO).toLocaleString("de-AT", {
      timeZone: "Europe/Vienna",
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
  : "noch offen";

      const bookingHtml = `
        <p>Hallo ${safeVorname},</p>

        <p>
          vielen Dank für dein Vertrauen – es bedeutet uns viel, dass du dich mit deinem Anliegen an uns wendest.
        </p>

        <p>
          Dein Erstgespräch mit <strong>${finalTherapistName}</strong> wurde erfolgreich angefragt.
        </p>

        <p>
          ${
            terminISO
              ? `Folgender Termin wurde für dich vorgemerkt:<br/><br/>
                 <strong>Coach:</strong> ${finalTherapistName}<br/>
                 <strong>Termin:</strong> ${terminText}`
              : `Dein Termin ist aktuell noch offen und wird intern geprüft.`
          }
        </p>

        <p>
          In diesem ersten Gespräch lernst du deine Begleitung in Ruhe kennen, kannst dein Anliegen besprechen
          und gemeinsam die nächsten Schritte für dich definieren.
          Natürlich ist auch Raum für alle Fragen, die dir wichtig sind.
        </p>

        ${coachingCostsHtml}

        <p>
          Wir prüfen deine Anfrage nun intern und melden uns in Kürze mit der finalen Bestätigung bei dir.
          <strong>In dieser Bestätigung erhältst du auch den Link für deinen Video-Call.</strong>
        </p>

        <p>
          Solltest du den Termin doch nicht wahrnehmen können, melde dich bitte kurz unter
          <a href="mailto:hallo@mypoise.de">hallo@mypoise.de</a>.
        </p>

        <p>
          Wir freuen uns sehr, dich ein Stück auf deinem Weg begleiten zu dürfen 🤍
        </p>

        <p>
          Herzliche Grüße<br/>
          Sebastian<br/>
          Poise
        </p>
      `;

      const proposalHtml = `
        <p>Hallo ${safeVorname},</p>

        <p>
          vielen Dank für dein Vertrauen – es bedeutet uns viel, dass du dich mit deinem Anliegen an uns wendest.
        </p>

        <p>
          Wir haben deine Anfrage erhalten und an <strong>${finalTherapistName}</strong> weitergeleitet.
        </p>

        <p>
          ${finalTherapistName} wird sich mit passenden Terminvorschlägen für ein kostenloses Erstgespräch bei dir melden.
        </p>

        <p>
          Sobald die Vorschläge für dich bereitstehen, erhältst du von uns eine weitere E-Mail
          mit dem Link zur Auswahl deines Wunschtermins.
        </p>

        ${coachingCostsHtml}

        <p>
          Wenn du in der Zwischenzeit Fragen hast, erreichst du uns jederzeit unter
          <a href="mailto:hallo@mypoise.de">hallo@mypoise.de</a>.
        </p>

        <p>
          Wir freuen uns sehr, dich ein Stück auf deinem Weg begleiten zu dürfen 🤍
        </p>

        <p>
          Herzliche Grüße<br/>
          Sebastian<br/>
          Poise
        </p>
      `;

      if (body.email) {
        await resend.emails.send({
          from: "Poise <noreply@mypoise.de>",
          to: body.email,
          subject: "Deine Anfrage bei Poise 🤍",
          html:
            calendarMode === "booking"
              ? bookingHtml
              : proposalHtml,
        });
      }
      // ------------------------------------------------
// Coach über neue Anfrage informieren
// ------------------------------------------------
let coachEmail = selectedTherapist?.email || null;

if (!coachEmail && assignedTherapistId) {
  const { data: coachData, error: coachError } = await supabase
    .from("team_members")
    .select("email, name")
    .eq("id", assignedTherapistId)
    .single();

  if (coachError) {
    console.warn("COACH LOAD FAILED");
  }

  coachEmail = coachData?.email || null;
}

if (coachEmail) {
  await resend.emails.send({
    from: "Poise <noreply@mypoise.de>",
    to: coachEmail,
    subject: "Neue Anfrage bei Poise 🤍",
    html: `
      <p>Hallo ${finalTherapistName},</p>

      <p>
        es ist eine neue Anfrage bei Poise eingegangen und dir zugeordnet.
      </p>

      <p>
        Bitte öffne dein Poise Dashboard und bearbeite die Anfrage möglichst zeitnah innerhalb 48h.
      </p>

      <p>
        Liebe Grüße<br/>
     Sebastian
      </p>
    `,
  });

  console.log("COACH MAIL SENT");
} else {
  console.warn("COACH EMAIL MISSING");
}
    } catch {
      console.warn("MAIL FAILED (but DB ok)");
    }

    return JSONResponse({ ok: true, id: finalRequestId });
    } catch (err) {
    console.error("SERVER ERROR");
    return JSONResponse(
      { error: "SERVER_ERROR", detail: "INTERNAL_ERROR" },
      500
    );
  }
}
