import React from "react";
import { useTranslation } from "react-i18next";

export default function ControlMeasures({ controlFields = [] }) {
  const { t } = useTranslation();
  const { i18n } = useTranslation();

  return (
    <section className="bg-zinc-50 rounded-lg shadow-md border border-zinc-300 p-6">
      <h2 className="text-2xl font-semibold mb-6 text-zinc-800 border-b border-zinc-300 pb-3 rounded-t-lg">
        {t("control_measures")}
      </h2>

      {/* Scroll wrapper for mobile */}
      <div className="overflow-x-auto rounded-md">
        <table className="min-w-full border-collapse text-sm rounded-md">
          <thead className="bg-zinc-100 text-zinc-700 font-semibold">
            <tr>
              <th className="text-left px-4 py-3 border border-zinc-300 first:rounded-tl-md last:rounded-tr-md">
                {t("hazard")}
              </th>
              <th className="text-left px-4 py-3 border border-zinc-300 first:rounded-tl-md last:rounded-tr-md">
                {t("additional_controls_required")}
              </th>
            </tr>
          </thead>
          <tbody>
            {controlFields.length === 0 ? (
              <tr>
                <td
                  colSpan={2}
                  className="text-center text-zinc-400 py-6 italic select-none"
                >
                  {t("no_control_measures_added")}
                </td>
              </tr>
            ) : (
          controlFields.map((field, index) => (
            <tr
              key={field.id ?? index}
              className={index % 2 === 0 ? "bg-white" : "bg-zinc-50"}
            >
              <td className="border border-zinc-300 px-4 py-3 align-top break-words">
                {i18n.language === "ar" && field.hazard_ar
                  ? field.hazard_ar
                  : field.hazard || "-"}
              </td>
              <td
                className="border border-zinc-300 px-4 py-3 align-top text-zinc-700 break-words whitespace-pre-wrap"
                style={{ whiteSpace: "pre-wrap" }}
              >
                {i18n.language === "ar" && field.additionalControls_ar
                  ? field.additionalControls_ar
                  : field.additionalControls || "-"}
              </td>
            </tr>
            ))

            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
