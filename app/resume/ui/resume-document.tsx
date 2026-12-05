// Read-only CV as an employer sees it. Also used to show old versions.
import { useLang, useT } from "../../i18n";
import { SECTION_IDS, type ResumeContent, type SectionId } from "../types";

/** Only http(s) URLs become links; anything else (e.g. javascript:) is plain text. */
function SafeLink({ url }: { url: string }) {
  return /^https?:\/\//i.test(url) ? (
    <a href={url} className="text-sm">
      {url}
    </a>
  ) : (
    <span className="text-sm">{url}</span>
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
  const meta = "m-0 text-sm text-[#6B7280]";
  const text = "m-0 whitespace-pre-line text-sm";

  const body: Record<SectionId, React.ReactNode> = {
    basicInformation: null, // shown in the header block
    education: content.education.entries.map((e, i) => (
      <div key={i} className={entry}>
        <strong>{e.institution}</strong>
        <p className={meta}>
          {t(e.degree)}, {e.major}
          {e.gpa != null && ` · ${t("gpa")} ${e.gpa}`}
        </p>
        <p className={meta}>{range(e.start, e.end)}</p>
      </div>
    )),
    workHistory: content.workHistory.entries.map((e, i) => (
      <div key={i} className={entry}>
        <strong>{e.position}</strong>
        <p className={meta}>
          {e.company} · {range(e.start, e.end)}
        </p>
        {e.description && <p className={text}>{e.description}</p>}
      </div>
    )),
    internshipExperience: content.internshipExperience.entries.map((e, i) => (
      <div key={i} className={entry}>
        <strong>{e.position}</strong>
        <p className={meta}>
          {e.company} · {range(e.start, e.end)}
        </p>
        {e.description && <p className={text}>{e.description}</p>}
      </div>
    )),
    projectExperience: content.projectExperience.entries.map((e, i) => (
      <div key={i} className={entry}>
        <strong>{e.name}</strong>
        <p className={meta}>
          {e.role} · {range(e.start, e.end)}
        </p>
        {e.description && <p className={text}>{e.description}</p>}
        {e.link && <SafeLink url={e.link} />}
      </div>
    )),
    professionalSkills: content.professionalSkills.entries.map((e, i) => (
      <p key={i} className={`${entry} m-0`}>
        {e.name} <span className={meta}>({t(e.level)})</span>
      </p>
    )),
    languageProficiency: content.languageProficiency.entries.map((e, i) => (
      <p key={i} className={`${entry} m-0`}>
        {e.language} <span className={meta}>({t(e.level)})</span>
      </p>
    )),
    certificates: content.certificates.entries.map((e, i) => (
      <div key={i} className={entry}>
        <strong>{e.name}</strong>
        <p className={meta}>
          {e.issuer} · {month(e.issueDate)}
        </p>
      </div>
    )),
    selfEvaluation: content.selfEvaluation?.text ? (
      <p className={text}>{content.selfEvaluation.text}</p>
    ) : null,
    honoursAndAwards: content.honoursAndAwards.entries.map((e, i) => (
      <div key={i} className={entry}>
        <strong>{e.title}</strong>
        <p className={meta}>
          {e.issuer} · {month(e.date)}
        </p>
      </div>
    )),
    careerPlan: content.careerPlan ? (
      <div className={entry}>
        <strong>{content.careerPlan.targetRole}</strong>
        <p className={text}>{content.careerPlan.text}</p>
      </div>
    ) : null,
  };

  const shown = SECTION_IDS.filter((id) => {
    if (id === "basicInformation") return false;
    const b = body[id];
    return Array.isArray(b) ? b.length > 0 : b != null;
  });

  return (
    <article
      data-resume-document
      className="flex flex-col gap-6 rounded-[14px] border border-solid border-[#DDE3EA] bg-white p-8 text-[#1F2937] shadow-sm"
    >
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-2xl font-extrabold">
          {basic?.fullName || email}
        </h1>
        <p className={meta}>
          {[basic?.whatsapp, basic && `${basic.city}, ${basic.province}`, email]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {basic?.linkedinUrl && <SafeLink url={basic.linkedinUrl} />}
      </div>
      {shown.map((id) => (
        <section
          key={id}
          className={`flex flex-col gap-3 ${id === highlight ? "-mx-3 bg-[#EEF1F6] px-3 py-2 outline-1 outline-[#1E3A8A] outline-dashed" : ""}`}
        >
          <h2 className="m-0 border-0 border-b border-solid border-[#DDE3EA] pb-1 text-[15px] font-bold">
            {t(id)}
          </h2>
          {body[id]}
        </section>
      ))}
    </article>
  );
}
