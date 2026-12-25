// Application status writes and the messages they leave, shared by both apps
// so the seeker's message centre always has a trace.
import { eq } from "drizzle-orm";

import type { AppDb } from "../index.server";
import {
  applications,
  jobs,
  messages,
  type ApplicationRecord,
  type MessageRecord,
} from "../schema";
import type { ApplicationStatus, InterviewPayload } from "../types";

export function progressMessage(
  application: Pick<ApplicationRecord, "id" | "userId" | "status">,
  jobTitle: string,
  reason?: string,
  id: string = crypto.randomUUID(),
): MessageRecord {
  return {
    id,
    userId: application.userId,
    applicationId: application.id,
    type: "application_progress",
    // Glossary keys, not prose: the UI renders them in the active language.
    title: "applicationStatusUpdate",
    body: "yourApplicationToJobIsNowStatus",
    // Var names match the glossary template: "...to {job} is now {status}."
    payload: {
      status: application.status,
      job: jobTitle,
      ...(reason && { reason }),
    },
    readAt: null,
    createdAt: new Date(),
  };
}

/** Status transitions become application_progress messages (F24). */
export async function writeApplicationProgressMessage(
  db: AppDb,
  application: ApplicationRecord,
): Promise<MessageRecord> {
  const [job] = await db
    .select({ title: jobs.titleId })
    .from(jobs)
    .where(eq(jobs.id, application.jobId))
    .limit(1);
  const record = progressMessage(application, job?.title ?? "");
  await db.insert(messages).values(record);
  return record;
}

export function interviewMessage(
  application: Pick<ApplicationRecord, "id" | "userId">,
  payload: InterviewPayload,
  id: string = crypto.randomUUID(),
): MessageRecord {
  return {
    id,
    userId: application.userId,
    applicationId: application.id,
    type: "interview",
    title: "interviewInvitation",
    body: "youAreInvitedToAnInterview",
    payload,
    readAt: null,
    createdAt: new Date(),
  };
}

/** Interview invitation with time/format/state payload (F25). */
export async function writeInterviewMessage(
  db: AppDb,
  application: ApplicationRecord,
  payload: InterviewPayload,
): Promise<MessageRecord> {
  const record = interviewMessage(application, payload);
  await db.insert(messages).values(record);
  return record;
}

/**
 * The only way an application status changes. Writes an
 * application_progress message so the message centre always has a trace.
 */
export async function updateApplicationStatus(
  db: AppDb,
  applicationId: string,
  status: ApplicationStatus,
): Promise<ApplicationRecord | null> {
  const now = new Date();
  const [row] = await db
    .update(applications)
    .set({ status, updatedAt: now })
    .where(eq(applications.id, applicationId))
    .returning();
  if (!row) return null;
  await writeApplicationProgressMessage(db, row);
  return row;
}
