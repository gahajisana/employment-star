// Skill dictionary, built from the requirements text of the seeded jobs (2026-12).
// One list feeds job skill extraction and the CV skill suggestions, so both sides
// use the same names. Aliases catch short forms and Indonesian wording.
export const SKILLS: { name: string; aliases?: string[] }[] = [
  // Data and software
  { name: "SQL" },
  { name: "Excel", aliases: ["microsoft excel", "ms excel"] },
  { name: "Python" },
  { name: "Java" },
  { name: "Go", aliases: ["golang"] },
  { name: "Spring Boot" },
  { name: "REST API", aliases: ["rest apis", "restful apis", "restful api"] },
  { name: "Webhooks" },
  { name: "JavaScript", aliases: ["js"] },
  { name: "TypeScript" },
  { name: "React", aliases: ["react.js", "reactjs"] },
  { name: "React Native" },
  { name: "CSS" },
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
  { name: "Power BI" },
  { name: "Tableau" },
  {
    name: "Data Analysis",
    aliases: ["analisis data", "data analytics", "sql analytics"],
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
  { name: "AutoCAD" },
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
    aliases: ["financial modelling", "valuation modeling"],
  },
  { name: "Credit Analysis", aliases: ["analisis kredit", "underwriting"] },
  { name: "Audit" },
  { name: "Inventory Forecasting" },
  // Standards and licences
  { name: "ISO 9001" },
  { name: "ISO 22000" },
  { name: "ISO 27001" },
  { name: "IATF 16949" },
  { name: "GMP", aliases: ["cpob", "cgmp"] },
  { name: "HACCP" },
  { name: "STR", aliases: ["stra"] },
  { name: "INA-CBGs" },
  { name: "AAJI" },
  { name: "WAPERD" },
  { name: "WPPE" },
  { name: "AK3 Umum", aliases: ["ak3"] },
  { name: "SIM A" },
  { name: "SIM C" },
  { name: "Trade Finance" },
  // Languages
  { name: "English", aliases: ["bahasa inggris"] },
  { name: "Mandarin", aliases: ["bahasa mandarin"] },
  { name: "Japanese", aliases: ["bahasa jepang", "jlpt"] },
  // Work skills
  { name: "Communication", aliases: ["komunikasi", "communicative"] },
  { name: "Leadership", aliases: ["kepemimpinan"] },
  { name: "Negotiation", aliases: ["negosiasi"] },
  { name: "Analytical Skills", aliases: ["analytical", "analitis"] },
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
  { name: "Data Visualization" },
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
  { name: "Sensory Evaluation" },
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
];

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

/** The dictionary name for a typed skill, lower-cased; unknown skills come back normalised. */
export function canonicalSkill(name: string) {
  const typed = words(name).join(" ");
  const hit = TERMS.find((t) => t.forms.some((f) => f.join(" ") === typed));
  return norm(hit ? hit.name : name);
}

const DEGREE = /degree|bachelor|diploma|sarjana|\b(s1|d3|d4)\b/i;

/** Dictionary skills named in a job's requirements text. */
export function extractSkills(requirements: string): string[] {
  // shortcut: in a clause that names a degree, only the part after "with" counts
  // (majors are not skills); fine for one-line seed requirements, revisit for long ones.
  const text = requirements
    .split(/[;\n]/)
    .map((p) =>
      DEGREE.test(p)
        ? p
            .split(/\b(?:with|dengan)\b/i)
            .slice(1)
            .join(" ")
        : p,
    )
    .flatMap(words);
  const hits = TERMS.filter((t) => t.forms.some((f) => containsWords(text, f)));
  // shortcut: drops a hit inside a longer hit ("React" in "React Native"), even when
  // the text also names it alone; fine for seed requirements, upgrade to span matching if not.
  return hits
    .filter(
      (t) =>
        !hits.some(
          (o) =>
            o !== t &&
            o.forms.some((f) => t.forms.some((g) => containsWords(f, g))),
        ),
    )
    .map((t) => t.name);
}
