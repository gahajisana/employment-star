import { Button } from "antd";
import { useRevalidator } from "react-router";

import { useT, type MessageKey } from "../i18n";

export function JobsLoadError({ message }: { message: MessageKey }) {
  const t = useT();
  const { state, revalidate } = useRevalidator();
  return (
    <main className="mx-auto max-w-[1240px] px-5 py-7 sm:py-9">
      <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-sm">
        <h1 role="alert" className="mt-0 text-xl font-extrabold">
          {t(message)}
        </h1>
        <Button onClick={() => void revalidate()} loading={state === "loading"}>
          {t("retry")}
        </Button>
      </div>
    </main>
  );
}
