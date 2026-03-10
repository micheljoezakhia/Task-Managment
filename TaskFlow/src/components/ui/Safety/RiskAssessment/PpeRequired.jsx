import React from "react";
import { Input } from "../../shadcn_components/input";
import { Card, CardContent } from "../../shadcn_components/card";
import { useTranslation } from "react-i18next";

export default function PPERequired({ register }) {
  const { t } = useTranslation();

  const ppeOptions = [
    t("helmet_with_chin_strap"),
    t("safety_shoes"),
    t("gloves"),
    t("harness"),
    t("eye_protection"),
    t("insulated_gloves"),
    t("face_shield"),
    t("arc_rated_gloves"),
    t("fire_resistant_gloves"),
    t("hi_visibility_vest"),
    t("respirator"),
    t("cut_resistant_gloves"),
  ];

  return (
    <div className="w-full max-w-full overflow-x-hidden px-2 sm:px-0">
      <Card className="shadow-md rounded-xl border border-zinc-300 bg-zinc-50 w-full max-w-full overflow-hidden">
        <CardContent className="p-2 sm:p-6 md:p-8 lg:p-10 w-full max-w-full overflow-hidden">
          <h2 className="text-lg sm:text-xl md:text-2xl font-semibold text-zinc-800 border-b border-zinc-300 pb-2 sm:pb-3 mb-3 sm:mb-5 break-words">
            {t("ppe_required")}
          </h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3 md:gap-4 w-full max-w-full mb-3 sm:mb-4">
            {ppeOptions.map((ppe) => (
              <label
                key={ppe}
                className="flex items-start sm:items-center gap-2 sm:gap-3 cursor-pointer text-zinc-700 hover:text-zinc-900 transition w-full max-w-full min-w-0 p-1 sm:p-0"
              >
                <input
                  type="checkbox"
                  value={ppe}
                  {...register("ppeRequired")}
                  className="accent-zinc-600 rounded border-zinc-400 focus:ring-zinc-500 mt-0.5 sm:mt-0 flex-shrink-0 w-4 h-4"
                />
                <span className="text-xs sm:text-sm md:text-base break-words leading-tight sm:leading-normal flex-1 min-w-0">
                  {ppe}
                </span>
              </label>
            ))}
          </div>
          
          <div className="w-full max-w-full min-w-0 overflow-hidden">
            <label className="block text-xs sm:text-sm md:text-base text-zinc-700 font-medium mb-1 sm:mb-2 break-words">
              {t("other_ppe")}
            </label>
            <Input
              {...register("ppeOther")}
              placeholder={t("specify_other_ppe")}
              className="w-full max-w-full min-w-0 h-8 sm:h-10 rounded-md border border-zinc-300 px-2 sm:px-3 py-1 sm:py-2 text-xs sm:text-sm md:text-base placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-500 transition bg-white text-zinc-900"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
