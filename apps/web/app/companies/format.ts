import { LOCALES, localizedCatalogText, translate, type Lang } from "../i18n";

export function formatCompanyCount(count: number, lang: Lang) {
  return translate(lang, count === 1 ? "countCompany" : "countCompanies", {
    count: new Intl.NumberFormat(LOCALES[lang]).format(count),
  });
}

export function formatListingCount(count: number, lang: Lang) {
  return translate(lang, count === 1 ? "countJobListing" : "countJobListings", {
    count: new Intl.NumberFormat(LOCALES[lang]).format(count),
  });
}

export function formatCompanySize(size: string, lang: Lang) {
  const range = /^(\d+)(?:([+])|[-–](\d+))?$/.exec(size.trim());
  if (!range) return size;
  const [, min, plus, max] = range;
  const number = new Intl.NumberFormat(LOCALES[lang]);
  const count = number.format(Number(min));
  return translate(lang, "countEmployees", {
    count: max
      ? `${count}–${number.format(Number(max))}`
      : count + (plus ?? ""),
  });
}

export { localizedCatalogText };
