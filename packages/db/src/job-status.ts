import { sql } from "drizzle-orm";

import { jobs } from "./schema";
import type { JobStatus } from "./types";

/**
 * What seekers see: an open job counts as closed once its deadline has passed.
 * The deadline day itself still counts, in Jakarta time.
 */
export const publicJobStatus = sql<JobStatus | null>`case when ${jobs.status} = 'open' and ${jobs.deadline} < date('now', '+7 hours') then 'closed' else ${jobs.status} end`;
