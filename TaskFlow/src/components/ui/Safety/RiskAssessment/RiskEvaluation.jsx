import React from "react";
import { Input } from "../../shadcn_components/input";
import { Card, CardContent } from "../../shadcn_components/card";
import { useTranslation } from "react-i18next";

export default function RiskEvaluation({ riskFields }) {
  const { t, i18n } = useTranslation();

  const headers = [t("hazard"), t("severity"), t("likelihood"), t("risk_level")];

  return (
    <Card className="shadow-md rounded-xl border border-zinc-300 bg-zinc-50">
      <CardContent className="pt-8 px-10">
        <h2 className="text-2xl font-semibold mb-6 text-zinc-800 border-b border-zinc-300 pb-3">
          {t("risk_evaluation")}
        </h2>
        <div className="overflow-x-auto rounded-md border border-zinc-300 shadow-sm bg-white">
          <table className="min-w-full border-collapse">
            <thead className="bg-zinc-100">
              <tr>
                {headers.map((heading, idx) => (
                  <th
                    key={idx}
                    className="text-left px-4 py-3 text-sm font-semibold text-zinc-700 border-b border-zinc-300"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {riskFields.map((field, idx) => (
                <tr
                  key={field.id ?? idx}
                  className={idx % 2 === 0 ? "bg-white" : "bg-zinc-50"}
                >
                  <td className="px-4 py-3 border-b border-zinc-300">
                    <Input
                      value={
                        i18n.language === "ar" && field.hazard_ar
                          ? field.hazard_ar
                          : field.hazard
                      }
                      readOnly
                      className="bg-zinc-100 cursor-not-allowed text-zinc-600"
                    />
                  </td>
                  <td className="px-4 py-3 border-b border-zinc-300">
                    <Input
                      value={field.severity}
                      readOnly
                      className="bg-zinc-100 cursor-not-allowed text-zinc-600"
                    />
                  </td>
                  <td className="px-4 py-3 border-b border-zinc-300">
                    <Input
                      value={field.likelihood}
                      readOnly
                      className="bg-zinc-100 cursor-not-allowed text-zinc-600"
                    />
                  </td>
                  <td className="px-4 py-3 border-b border-zinc-300">
                    <Input
                      value={field.riskLevel}
                      readOnly
                      className="bg-zinc-100 cursor-not-allowed text-zinc-600"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
