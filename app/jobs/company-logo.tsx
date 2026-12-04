import { useState } from "react";

import { companyInitials } from "./logos";

export function CompanyLogo({
  company,
  large = false,
  muted = false,
}: {
  company: { name: string; logoUrl: string | null };
  large?: boolean;
  muted?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { logoUrl } = company;
  const showLogo = logoUrl && failedUrl !== logoUrl;
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center overflow-hidden rounded-xl font-extrabold ${
        large ? "size-13 text-lg sm:size-16 sm:text-xl" : "size-11 text-sm"
      } ${showLogo ? "border border-[#E5E7EB] bg-white" : muted ? "bg-[#EEF2FF] text-[#1E40AF]" : "bg-[#C93226] text-white"}`}
    >
      {showLogo ? (
        <img
          alt=""
          src={logoUrl}
          width={large ? 64 : 44}
          height={large ? 64 : 44}
          loading="lazy"
          decoding="async"
          className="size-full object-contain"
          onError={() => setFailedUrl(logoUrl)}
        />
      ) : (
        companyInitials(company.name)
      )}
    </span>
  );
}
