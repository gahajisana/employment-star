// Skill dictionary, built from the requirements text of the seeded jobs (2026-12).
// One list feeds job skill extraction and the CV skill suggestions, so both sides
// use the same names. Aliases catch short forms and Indonesian wording.
export const SKILLS: { name: string; aliases?: string[] }[] = [
  // Data and software
  { name: "SQL", aliases: ["mysql"] },
  { name: "Excel", aliases: ["microsoft excel", "ms excel"] },
  { name: "Python" },
  { name: "Java" },
  { name: "Go", aliases: ["golang"] },
  { name: "Spring Boot" },
  { name: "REST API", aliases: ["rest apis", "restful apis", "restful api"] },
  { name: "Webhooks" },
  { name: "JavaScript", aliases: ["js", "java script"] },
  { name: "TypeScript" },
  { name: "React", aliases: ["react.js", "reactjs"] },
  { name: "React Native" },
  { name: "CSS", aliases: ["css3"] },
  { name: "Kotlin" },
  { name: "Swift" },
  { name: "Linux" },
  { name: "Docker" },
  { name: "Kubernetes" },
  { name: "Terraform" },
  { name: "Prometheus" },
  { name: "AWS", aliases: ["amazon web services"] },
  { name: "Azure" },
  { name: "Google Cloud", aliases: ["gcp"] },
  { name: "PyTorch" },
  { name: "XGBoost" },
  { name: "LightGBM" },
  { name: "OpenCV" },
  { name: "NLP", aliases: ["natural language processing"] },
  { name: "Hugging Face" },
  { name: "FFmpeg" },
  { name: "Power BI", aliases: ["powerbi"] },
  { name: "Tableau" },
  {
    name: "Data Analysis",
    aliases: ["analisis data", "data analytics"],
  },
  { name: "Data Science" },
  { name: "Software Testing", aliases: ["pengujian perangkat lunak"] },
  { name: "Network Security", aliases: ["keamanan jaringan"] },
  { name: "SIEM" },
  { name: "CCNA" },
  { name: "MTCNA" },
  { name: "CEH" },
  { name: "CompTIA Security+" },
  { name: "IP Routing" },
  // Engineering tools
  { name: "AutoCAD", aliases: ["auto cad"] },
  { name: "Civil 3D" },
  { name: "CAD/CAM" },
  { name: "SAP" },
  { name: "PLC" },
  { name: "SCADA" },
  { name: "GIS", aliases: ["arcgis", "qgis"] },
  { name: "Aspen HYSYS" },
  { name: "SAP2000" },
  { name: "ETABS" },
  { name: "Minescape" },
  { name: "Surpac" },
  { name: "Petrel" },
  { name: "PVsyst" },
  { name: "HPLC" },
  { name: "OTDR" },
  { name: "DWDM" },
  { name: "WMS", aliases: ["warehouse management system"] },
  {
    name: "Lean Manufacturing",
    aliases: ["lean", "tpm", "toyota production system"],
  },
  { name: "Project Scheduling", aliases: ["penjadwalan proyek"] },
  {
    name: "Financial Modeling",
    aliases: ["financial modelling", "valuation modeling", "dcf valuation"],
  },
  {
    name: "Credit Analysis",
    aliases: ["analisis kredit", "underwriting", "credit assessment"],
  },
  { name: "Audit" },
  { name: "Inventory Forecasting" },
  // Standards and licences
  { name: "ISO 9001" },
  { name: "ISO 22000" },
  { name: "ISO 27001" },
  { name: "IATF 16949" },
  { name: "GMP", aliases: ["cpob", "cgmp"] },
  { name: "HACCP" },
  { name: "STR" },
  { name: "STRA" },
  { name: "INA-CBGs" },
  { name: "AAJI" },
  { name: "WAPERD" },
  { name: "WPPE" },
  { name: "AK3 Umum", aliases: ["ak3"] },
  {
    name: "SIM A",
    aliases: ["driving license sim a", "driver's license sim a"],
  },
  { name: "SIM C" },
  { name: "Trade Finance" },
  // Languages
  { name: "English", aliases: ["bahasa inggris", "inggris"] },
  { name: "Mandarin", aliases: ["bahasa mandarin"] },
  { name: "Japanese", aliases: ["bahasa jepang", "jepang", "jlpt"] },
  // Work skills
  { name: "Communication", aliases: ["komunikasi", "communicative"] },
  { name: "Leadership", aliases: ["kepemimpinan"] },
  { name: "Negotiation", aliases: ["negosiasi"] },
  {
    name: "Analytical Skills",
    aliases: ["analytical", "analytical thinking", "analitis"],
  },
  {
    name: "Problem Solving",
    aliases: ["problem-solving", "pemecahan masalah"],
  },
  { name: "Presentation", aliases: ["presentasi"] },
  { name: "Project Coordination", aliases: ["koordinasi proyek"] },
  {
    name: "Detail-oriented",
    aliases: ["teliti", "accuracy", "precision"],
  },
  { name: "B2B Sales", aliases: ["b2b technology sales", "channel sales"] },
  {
    name: "Customer Service",
    aliases: ["client service", "layanan pelanggan"],
  },
  { name: "Technical Writing" },
  { name: "Storytelling" },
  { name: "Troubleshooting" },
  // Added after auditing every job's requirements (2026-12-14)
  { name: "R" },
  { name: "PHP" },
  { name: "Spark" },
  { name: "Hadoop" },
  { name: "BigQuery" },
  { name: "Data Visualization", aliases: ["bi visualization"] },
  { name: "Event-driven Architecture" },
  { name: "TensorRT" },
  { name: "CUDA" },
  { name: "Networking" },
  { name: "VMware" },
  { name: "CDN" },
  { name: "IoT", aliases: ["mqtt", "nb-iot"] },
  { name: "5G", aliases: ["4g"] },
  { name: "Figma" },
  { name: "Usability Testing" },
  { name: "Payment Gateway" },
  {
    name: "Digital Payments",
    aliases: ["digital payment", "payment regulations"],
  },
  { name: "Braze" },
  { name: "CleverTap" },
  { name: "CMS" },
  { name: "Product Management" },
  { name: "SPSS" },
  { name: "Market Research", aliases: ["market analysis"] },
  { name: "Quantitative Analysis", aliases: ["quantitative"] },
  { name: "Reporting" },
  { name: "Process Simulation" },
  { name: "Process Safety" },
  { name: "Thermodynamics" },
  { name: "Chemical Reaction Engineering" },
  { name: "Power Grid", aliases: ["grid integration"] },
  { name: "Vulcan" },
  { name: "Heavy Machinery", aliases: ["heavy mining machinery"] },
  { name: "Laboratory Skills", aliases: ["laboratory"] },
  { name: "Environmental Regulations" },
  { name: "Vibration Analysis" },
  { name: "SNI" },
  { name: "JIS" },
  { name: "ASTM" },
  { name: "ASME" },
  { name: "ISO 17025", aliases: ["iso iec 17025"] },
  { name: "IEC 61850" },
  { name: "GD&T" },
  { name: "PPAP" },
  { name: "CAE" },
  { name: "Engine Testing" },
  { name: "Automotive Quality Tools" },
  { name: "Electric Vehicles", aliases: ["ev safety", "electric mobility"] },
  { name: "Rubber Testing" },
  { name: "Remote Sensing" },
  { name: "Seismic Interpretation", aliases: ["seismic"] },
  { name: "MS Tower" },
  { name: "Cubicost" },
  { name: "UPS" },
  { name: "Chiller Systems", aliases: ["chiller"] },
  { name: "Road Construction" },
  { name: "Bina Marga" },
  { name: "Feed Formulation" },
  { name: "Tissue Culture" },
  { name: "Edible Oil Processing" },
  { name: "ISPO" },
  { name: "RSPO" },
  { name: "GRI" },
  { name: "GHG Protocol" },
  { name: "Safety Officer" },
  { name: "Cleanroom" },
  { name: "Aseptic Processing" },
  { name: "Pharmacovigilance" },
  { name: "CPOTB" },
  { name: "CPKB" },
  { name: "ASEAN Cosmetic Directive" },
  { name: "BPOM" },
  { name: "Halal (SJPH)", aliases: ["sjph"] },
  { name: "Food Safety" },
  { name: "Cold Chain" },
  { name: "Coffee Brewing", aliases: ["specialty coffee"] },
  { name: "Q-Grader" },
  { name: "Sensory Evaluation", aliases: ["sensory panels"] },
  { name: "Patient Care" },
  { name: "Customs", aliases: ["export-import customs", "kepabeanan", "ppjk"] },
  { name: "Aviation Safety Management", aliases: ["sms aviation"] },
  { name: "DGCA FOO License", aliases: ["flight operations officer"] },
  { name: "Driving License", aliases: ["driver's license"] },
  { name: "Islamic Banking" },
  { name: "Treasury" },
  { name: "Cash Management" },
  { name: "Commercial Lending" },
  { name: "UCP 600" },
  { name: "APU-PPT" },
  { name: "PAI" },
  { name: "AAAIK" },
  { name: "CFA" },
  { name: "Procurement" },
  { name: "Account Management" },
  { name: "Territory Management" },
  {
    name: "Relationship Management",
    aliases: ["client relationship", "institutional relationship"],
  },
  { name: "Stakeholder Management", aliases: ["stakeholder coordination"] },
  { name: "Consultative Selling" },
  { name: "Commercial Leasing" },
  { name: "Building Operations", aliases: ["township"] },
  {
    name: "Retail Operations",
    aliases: ["retail healthcare operations", "retail store"],
  },
  { name: "F&B Operations" },
  { name: "Event Operations" },
  { name: "E-commerce" },
  { name: "FMCG" },
  { name: "Branding" },
  { name: "Consumer Electronics" },
  { name: "Social Media", aliases: ["tiktok", "instagram"] },
  { name: "Copywriting", aliases: ["indonesian writing"] },
  { name: "Teaching", aliases: ["pedagogical"] },
  { name: "Coaching" },
  { name: "Site Survey", aliases: ["site surveys"] },
  { name: "Trend Analysis", aliases: ["trend-spotting"] },
  { name: "Interpersonal Skills", aliases: ["interpersonal"] },
  { name: "Creativity", aliases: ["creative"] },
  { name: "Data-driven" },
  { name: "Persuasion", aliases: ["persuasive"] },
  { name: "Target-oriented", aliases: ["target-driven"] },
  { name: "Empathy", aliases: ["empathetic"] },
  { name: "Integrity" },
  { name: "Customer-oriented", aliases: ["customer-friendly"] },
  // Added for jobs 351-500 (2026-12-15)
  {
    name: "CRM",
    aliases: ["crm segmentation", "crm analytics", "crm campaign analytics"],
  },
  { name: "Appium" },
  { name: "Selenium" },
  { name: "Postman" },
  { name: "API Testing" },
  { name: "ISO 20022", aliases: ["iso 20022 8583", "iso 8583"] },
  { name: "Financial Statement Analysis", aliases: ["financial statement"] },
  { name: "Cash Flow Analysis", aliases: ["cash-flow"] },
  { name: "Digital Banking" },
  { name: "Medical Terminology" },
  { name: "ICD-10", aliases: ["icd-9-cm"] },
  { name: "Capital Market Settlement" },
  { name: "Business Partnerships", aliases: ["banking partnerships"] },
  { name: "Omnichannel Retail", aliases: ["omnichannel"] },
  { name: "SEO" },
  { name: "News Writing", aliases: ["seo news writing"] },
  { name: "Google Ad Manager" },
  { name: "GA4", aliases: ["google analytics"] },
  { name: "Vendor Management" },
  { name: "Budgeting" },
  {
    name: "Customer Success",
    aliases: ["client retention", "saas onboarding"],
  },
  { name: "RF Planning", aliases: ["lte nr rf planning"] },
  { name: "Telecom Sales", aliases: ["b2b telecom sales"] },
  { name: "Funnel Analysis", aliases: ["digital funnel analysis"] },
  { name: "Permitting", aliases: ["regulatory permitting"] },
  { name: "CCNP" },
  { name: "JNCIP" },
  { name: "BGP" },
  { name: "MPLS" },
  { name: "Network Monitoring", aliases: ["nms monitoring"] },
  { name: "Data Center Power", aliases: ["data center power redundancy"] },
  { name: "Electrical Safety" },
  { name: "HVAC" },
  { name: "Building Management System", aliases: ["bms controls"] },
  { name: "Thermal Management" },
  { name: "Food Manufacturing", aliases: ["powder food manufacturing"] },
  { name: "Nutritional Formulation" },
  { name: "Stability Testing" },
  { name: "Account Acquisition" },
  { name: "Marketplace Management", aliases: ["shopee", "tokopedia"] },
  { name: "HL7/FHIR", aliases: ["hl7", "fhir"] },
  { name: "KARS/JCI Accreditation", aliases: ["kars", "jci"] },
  { name: "Sales Analysis", aliases: ["retail sales analysis"] },
  { name: "Fleet Management" },
  { name: "Port Operations" },
  { name: "Freight Forwarding" },
  { name: "Service Operations" },
  { name: "Data Acquisition" },
  { name: "Vehicle Testing" },
  { name: "ERP" },
  { name: "Kanban" },
  { name: "Construction Sales", aliases: ["construction material sales"] },
  { name: "Cost Estimation", aliases: ["estimation"] },
  { name: "Embedded C/C++", aliases: ["embedded c"] },
  { name: "RTOS" },
  { name: "PCB Debugging", aliases: ["pcb"] },
  { name: "Power Electronics", aliases: ["ev power electronics"] },
  { name: "CAN Bus" },
  { name: "Battery Management System", aliases: ["bms testing"] },
  { name: "Single-line Diagram" },
  { name: "Power Protection" },
  { name: "Energy Audit", aliases: ["energy auditor"] },
  { name: "Nodal Analysis" },
  { name: "Reservoir Simulation" },
  { name: "POP Mining Safety", aliases: ["pop mining"] },
  { name: "Nickel Processing", aliases: ["rkef", "hpal"] },
  { name: "Commodity Shipping", aliases: ["bulk commodity shipping"] },
  { name: "Sales Closing", aliases: ["closing skills"] },
  { name: "KPR", aliases: ["kpr bank"] },
  {
    name: "Infrastructure Maintenance",
    aliases: ["estate infrastructure maintenance"],
  },
  { name: "Contractor Management", aliases: ["contractor qa"] },
  // Added after checking that no named tool or standard is skipped (2026-12-17)
  { name: "Next.js", aliases: ["nextjs"] },
  { name: "Node.js", aliases: ["nodejs"] },
  { name: "Core Web Vitals", aliases: ["web vitals"] },
  { name: "WebSockets", aliases: ["websocket"] },
  { name: "C++" },
  { name: "PostgreSQL", aliases: ["postgres"] },
  { name: "Oracle" },
  { name: "SQLite" },
  { name: "NoSQL" },
  { name: "Redis" },
  { name: "Kafka" },
  { name: "Distributed Systems" },
  { name: "Jetpack Compose" },
  { name: "UIKit" },
  { name: "SwiftUI" },
  { name: "Unit Testing" },
  { name: "OpenAPI" },
  { name: "OAuth2", aliases: ["oauth"] },
  { name: "LLM" },
  { name: "A/B Testing", aliases: ["a/b experimentation"] },
  { name: "Fraud Monitoring" },
  { name: "Risk Assessment" },
  { name: "AML/CFT", aliases: ["aml"] },
  { name: "WMI" },
  { name: "Public Speaking" },
  { name: "Content Creation", aliases: ["digital content creation"] },
  { name: "GPON" },
  { name: "Preventive Maintenance" },
  { name: "OEE" },
  { name: "Modbus" },
  { name: "Profinet" },
  { name: "CBTC" },
  { name: "Robotics", aliases: ["industrial robotics"] },
  { name: "CAD" },
  { name: "SketchUp" },
  { name: "APQP" },
  { name: "Kaizen" },
  { name: "Demand Forecasting" },
  { name: "Cement Chemistry" },
  { name: "ESG Reporting" },
  { name: "NEBOSH" },
  { name: "PTK 007" },
  { name: "FSSC 22000" },
  { name: "BLS/ACLS", aliases: ["bls", "acls"] },
  { name: "Clinical Pharmacy" },
  { name: "Patient Counseling" },
  { name: "Good Clinical Practice", aliases: ["gcp certification"] },
  { name: "Research and Development", aliases: ["r&d"] },
];

/** Dictionary skills that almost any job could ask for. */
export const GENERAL_SKILLS = new Set([
  "English",
  "Communication",
  "Leadership",
  "Negotiation",
  "Analytical Skills",
  "Problem Solving",
  "Presentation",
  "Detail-oriented",
  "Interpersonal Skills",
  "Creativity",
  "Data-driven",
  "Persuasion",
  "Target-oriented",
  "Empathy",
  "Integrity",
  "Customer-oriented",
  "Public Speaking",
  "Reporting",
  "Driving License",
  "SIM A",
  "SIM C",
]);

export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export const words = (s: string) =>
  norm(s)
    .split(/[^\p{L}\p{N}+#]+/u)
    .filter(Boolean);

/** True when `part`'s words appear as a contiguous whole-word run in `whole`. */
export function containsWords(whole: string[], part: string[]) {
  if (!part.length || part.length > whole.length) return false;
  return whole.some((_, i) => part.every((w, j) => whole[i + j] === w));
}

const TERMS = SKILLS.map((s) => ({
  name: s.name,
  forms: [s.name, ...(s.aliases ?? [])].map(words),
}));

const NAME_BY_FORM = new Map(
  TERMS.flatMap((t) => t.forms.map((f) => [f.join(" "), norm(t.name)])),
);
const dictionaryName = (name: string) =>
  NAME_BY_FORM.get(words(name).join(" "));

/** The dictionary name for a typed skill, lower-cased; unknown skills come back normalised. */
export const canonicalSkill = (name: string) =>
  dictionaryName(name) ?? norm(name);

/** Whether a skill name, or one of its aliases, is in the dictionary. */
export const isKnownSkill = (name: string) =>
  dictionaryName(name) !== undefined;

/** "Advanced Excel" covers "Excel". "React" does not cover "React Native": both are known skills. */
export const skillCovered = (cv: string[], wanted: string) => {
  const w = words(canonicalSkill(wanted));
  return cv.some((s) => {
    const c = words(canonicalSkill(s));
    return (
      containsWords(c, w) ||
      (containsWords(w, c) && !(isKnownSkill(s) && isKnownSkill(wanted)))
    );
  });
};

const DEGREE = /degree|bachelor|diploma|sarjana|\b(s1|d3|d4)\b/i;

const WORD = /[\p{L}\p{N}+#]+/gu;
const AND = /\b(?:and|dan|serta)\b/i;
const OR = /\/|\b(?:or|atau)\b/i;
const COMMA = /^\s*,/;
const COMMA_OR = /^\s*,\s*(?:or|atau)\b/i;

type Hit = { name: string; start: number; end: number };

/** The longest dictionary skill at each word, so "React Native" is never also "React". */
function findSkills(text: string): Hit[] {
  const tokens = [...text.matchAll(WORD)].map((m) => ({
    word: m[0].toLowerCase(),
    start: m.index,
    end: m.index + m[0].length,
  }));
  const hits: Hit[] = [];
  for (let i = 0; i < tokens.length;) {
    let name = "";
    let length = 0;
    for (const term of TERMS)
      for (const form of term.forms)
        if (
          form.length > length &&
          form.every((w, j) => tokens[i + j]?.word === w)
        ) {
          name = term.name;
          length = form.length;
        }
    if (length) {
      const { start } = tokens[i];
      hits.push({ name, start, end: tokens[i + length - 1].end });
    }
    i += length || 1;
  }
  return hits;
}

/**
 * Skills a job asks for. Each entry is one requirement: a list of skills of which
 * any one is enough ("JavaScript/TypeScript", "Java, Go, or Spring Boot").
 */
export function extractSkills(requirements: string): string[][] {
  const groups: string[][] = [];
  const groupOf = new Map<string, string[]>();
  for (const part of requirements.split(/[;\n]/)) {
    // shortcut: in a clause that names a degree, only the part after "with" counts
    // (majors are not skills); fine for one-line seed requirements, revisit for long ones.
    const text = DEGREE.test(part)
      ? part
          .split(/\b(?:with|dengan)\b/i)
          .slice(1)
          .join(" ")
      : part;
    const hits = findSkills(text);
    // after[i]: the text between skill i and the next one, or the end.
    const after = hits.map((h, i) => text.slice(h.end, hits[i + 1]?.start));
    // True when the comma list that goes on after skill i ends in ", or".
    const inOrList = (i: number): boolean =>
      i < hits.length &&
      !AND.test(after[i]) &&
      (COMMA_OR.test(after[i]) ||
        (COMMA.test(after[i]) && (OR.test(after[i]) || inOrList(i + 1))));
    hits.forEach(({ name }, i) => {
      const between = i ? after[i - 1] : "";
      const either =
        i > 0 &&
        !AND.test(between) &&
        (OR.test(between) || (COMMA.test(between) && inOrList(i)));
      if (groupOf.has(name)) return;
      const group = (either && groupOf.get(hits[i - 1].name)) || [];
      if (!group.length) groups.push(group);
      group.push(name);
      groupOf.set(name, group);
    });
  }
  return groups;
}
