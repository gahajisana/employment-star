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
      className={`grid shrink-0 place-items-center overflow-hidden rounded-xl font-semibold ${
        large ? "size-13 text-lg sm:size-16 sm:text-xl" : "size-12 text-base"
      } ${showLogo || !muted ? "border border-solid border-[#EEF0F3] bg-white" : "bg-[#EEF2FF]"} ${showLogo ? "" : "text-brand"}`}
    >
      {showLogo ? (
        <img
          alt=""
          src={logoUrl}
          width={large ? 64 : 48}
          height={large ? 64 : 48}
          loading="lazy"
          decoding="async"
          className="size-full object-contain"
          onError={() => setFailedUrl(logoUrl)}
          // An image that failed before hydration fires no onError: check on mount.
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0) setFailedUrl(logoUrl);
          }}
        />
      ) : (
        companyInitials(company.name)
      )}
    </span>
  );
}
