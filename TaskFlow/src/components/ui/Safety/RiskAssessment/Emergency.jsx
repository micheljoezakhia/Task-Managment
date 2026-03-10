import React from "react";
import { Card, CardContent } from "../../shadcn_components/card";
import { useTranslation } from "react-i18next";

export default function EmergencyPreparedness() {
  const { t } = useTranslation();

  const emergencyContacts = [
    { label: t("first_aid"), number: "140" },
    { label: t("fire_brigade"), number: "125" }
  ];

  return (
    <div className="w-full max-w-full overflow-x-hidden px-2 sm:px-0">
      <Card className="shadow-md rounded-xl border border-zinc-300 bg-zinc-50 w-full max-w-full overflow-hidden">
        <CardContent className="p-2 sm:p-6 md:p-8 lg:p-10 w-full max-w-full overflow-hidden">
          <h2 className="text-lg sm:text-xl md:text-2xl font-semibold text-zinc-800 border-b border-zinc-300 pb-2 sm:pb-3 mb-2 sm:mb-3 break-words">
            {t("emergency_preparedness")}
          </h2>
          
          <div className="space-y-2 sm:space-y-3 w-full max-w-full">
            {emergencyContacts.map((contact, index) => (
              <div 
                key={index}
                className="flex flex-col xs:flex-row xs:items-center xs:justify-between gap-1 xs:gap-2 p-2 sm:p-3 rounded-lg bg-white/50 border border-zinc-200 w-full max-w-full min-w-0"
              >
                <span className="text-xs sm:text-sm md:text-base font-medium text-zinc-700 break-words flex-1 min-w-0">
                  {contact.label}:
                </span>
                <span className="text-sm sm:text-lg md:text-xl font-bold text-zinc-900 break-words xs:text-right">
                  {contact.number}
                </span>
              </div>
            ))}
          </div>
          
          <div className="mt-3 sm:mt-4 p-2 sm:p-3 rounded-lg bg-red-50 border border-red-200 w-full max-w-full">
            <p className="text-xs sm:text-sm text-red-700 font-medium break-words leading-tight sm:leading-normal">
              {t("emergency_call_notice")}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
