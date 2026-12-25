// Read-only CV as an employer sees it. Also used to show old versions.
import { useLang, useT, type MessageKey } from "../../i18n";
import type { ResumeContent, SectionId } from "../types";

/** ATS reading order: summary first, then experience, then the rest. */
const DOCUMENT_ORDER: SectionId[] = [
  "selfEvaluation",
  "workHistory",
  "internshipExperience",
  "projectExperience",
  "education",
  "professionalSkills",
  "languageProficiency",
  "certificates",
  "honoursAndAwards",
  "careerPlan",
];

/** Only http(s) URLs become links; anything else (e.g. javascript:) is plain text. */
function SafeLink({ url }: { url: string }) {
  return /^https?:\/\//i.test(url) ? (
    <a href={url} className="text-[#1E3A8A]">
      {url}
    </a>
  ) : (
    <span>{url}</span>
  );
}

export function ResumeDocument({
  content,
  email,
  highlight,
}: {
  content: ResumeContent;
  email: string | null;
  /** Section being edited: outlined in the CV editor's side preview. */
  highlight?: SectionId;
}) {
  const t = useT();
  const lang = useLang();
  const fmt = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    month: "short",
    year: "numeric",
  });
  const month = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    return Number.isInteger(y) && m >= 1 && m <= 12
      ? fmt.format(new Date(y, m - 1, 1))
      : ym;
  };
  const range = (start: string, end: string | null) =>
    `${month(start)} – ${end ? month(end) : t("present")}`;

  const basic = content.basicInformation;
  const entry = "break-inside-avoid flex flex-col gap-0.5";
  const meta = "m-0 text-[#4B5563]";
  const text = "m-0 whitespace-pre-line";

  /** Title on the left, dates on the right: the layout ATS parsers expect. */
  const head = (title: string, when: string) => (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <strong className="font-semibold text-[#111827]">{title}</strong>
      <span className="text-[#4B5563] tabular-nums">{when}</span>
    </div>
  );
  /** Several lines become bullets; a single line stays a paragraph. */
  const description = (value: string) => {
    const lines = value
      .split("\n")
      .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim())
      .filter(Boolean);
    if (lines.length < 2) return value && <p className={text}>{value}</p>;
    return (
      <ul className="m-0 mt-1 flex flex-col gap-0.5 pl-5">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    );
  };
  const inline = (items: { key: string; label: string; level: MessageKey }[]) =>
    items.length > 0 && (
      <p className="m-0 flex flex-wrap gap-x-1">
        {items.map((e, i) => (
          <span key={e.key} className="break-inside-avoid">
            <span>{e.label}</span>{" "}
            <span className="text-[#4B5563]">({t(e.level)})</span>
            {i < items.length - 1 && <span aria-hidden>,</span>}
          </span>
        ))}
      </p>
    );

  const body: Record<SectionId, React.ReactNode> = {
    basicInformation: null, // shown in the header block
    education: content.education.entries.map((e, i) => (
      <div key={i} className={entry}>
        {head(e.institution, range(e.start, e.end))}
        <p className={meta}>
          {t(e.degree)}, {e.major}
          {e.gpa != null && ` · ${t("gpa")} ${e.gpa}`}
        </p>
      </div>
    )),
    workHistory: content.workHistory.entries.map((e, i) => (
      <div key={i} className={entry}>
        {head(e.position, range(e.start, e.end))}
        <p className={`${meta} italic`}>{e.company}</p>
        {e.description && description(e.description)}
      </div>
    )),
    internshipExperience: content.internshipExperience.entries.map((e, i) => (
      <div key={i} className={entry}>
        {head(e.position, range(e.start, e.end))}
        <p className={`${meta} italic`}>{e.company}</p>
        {e.description && description(e.description)}
      </div>
    )),
    projectExperience: content.projectExperience.entries.map((e, i) => (
      <div key={i} className={entry}>
        {head(e.name, range(e.start, e.end))}
        <p className={`${meta} italic`}>{e.role}</p>
        {e.description && description(e.description)}
        {e.link && <SafeLink url={e.link} />}
      </div>
    )),
    professionalSkills: inline(
      content.professionalSkills.entries.map((e, i) => ({
        key: String(i),
        label: e.name,
        level: e.level,
      })),
    ),
    languageProficiency: inline(
      content.languageProficiency.entries.map((e, i) => ({
        key: String(i),
        label: e.language,
        level: e.level,
      })),
    ),
    certificates: content.certificates.entries.map((e, i) => (
      <div key={i} className={entry}>
        {head(
          e.name,
          e.expiryDate ? range(e.issueDate, e.expiryDate) : month(e.issueDate),
        )}
        <p className={meta}>{e.issuer}</p>
      </div>
    )),
    selfEvaluation: content.selfEvaluation?.text ? (
      <p className={text}>{content.selfEvaluation.text}</p>
    ) : null,
    honoursAndAwards: content.honoursAndAwards.entries.map((e, i) => (
      <div key={i} className={entry}>
        {head(e.title, month(e.date))}
        <p className={meta}>{e.issuer}</p>
      </div>
    )),
    careerPlan: content.careerPlan ? (
      <div className={entry}>
        <strong className="font-semibold text-[#111827]">
          {content.careerPlan.targetRole}
        </strong>
        <p className={text}>{content.careerPlan.text}</p>
      </div>
    ) : null,
  };

  const shown = DOCUMENT_ORDER.filter((id) => {
    const b = body[id];
    return Array.isArray(b) ? b.length > 0 : b != null && b !== false;
  });
  const contact = [
    basic && `${basic.city}, ${basic.province}`,
    basic?.whatsapp,
    email,
  ].filter(Boolean);

  return (
    <article
      data-resume-document
      className="flex flex-col gap-5 rounded-2xl border border-solid border-[#DDE3EA] bg-white px-10 py-10 text-[13.5px] leading-relaxed text-[#1F2937] shadow-sm sm:px-12"
    >
      {/* A div, not <header>: print CSS hides every <header> (the site bar). */}
      <div className="flex flex-col gap-1.5 border-0 border-b-2 border-solid border-[#111827] pb-4">
        <h1 className="m-0 text-[28px] leading-tight font-bold tracking-[-0.01em] text-[#111827]">
          {basic?.fullName || email}
        </h1>
        <p className="m-0 flex flex-wrap gap-x-2 text-[#374151]">
          {contact.map((c, i) => (
            <span key={i}>
              {i > 0 && (
                <span aria-hidden className="mr-2 text-[#9CA3AF]">
                  |
                </span>
              )}
              {c}
            </span>
          ))}
        </p>
        {basic?.linkedinUrl && <SafeLink url={basic.linkedinUrl} />}
      </div>
      {shown.map((id) => (
        <section
          key={id}
          className={`flex flex-col gap-2.5 ${id === highlight ? "-mx-3 bg-[#EEF1F6] px-3 py-2 outline-1 outline-[#1E3A8A] outline-dashed" : ""}`}
        >
          <h2 className="m-0 border-0 border-b border-solid border-[#D1D5DB] pb-1 text-[12.5px] font-bold tracking-[0.08em] text-[#111827] uppercase">
            {t(id === "selfEvaluation" ? "summary" : id)}
          </h2>
          {body[id]}
        </section>
      ))}
    </article>
  );
}
