export const NEW_COMPANY_VALUE = "__new__";

/** shortcut: fixed quota and price until the membership page sets them. */
export const STARTING_QUOTA = 10;
export const PUBLISH_COST = 1;

/**
 * shortcut: applicant résumés open only on the local dev server, because employer
 * login has no OTP yet and previews use the production database. Remove this flag
 * once employer login verifies the email.
 */
export const APPLICANTS_ENABLED = import.meta.env.DEV;
