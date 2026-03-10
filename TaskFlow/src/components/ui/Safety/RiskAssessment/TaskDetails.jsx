import React from "react";
import { Button } from "../../shadcn_components/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "../../shadcn_components/select";
import { Card, CardContent } from "../../shadcn_components/card";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TaskDetails({
  fields,
  append,
  remove,
  control,
  watch,
  hazardsList,
  activitiesList,
}) {
  const { i18n } = useTranslation();
  const { t } = useTranslation();

  return (
    <Card className="shadow-md rounded-xl border border-zinc-300 bg-zinc-50">
      <CardContent className="pt-8 px-10">
        <h2 className="text-2xl font-semibold mb-6 text-zinc-800 border-b border-zinc-300 pb-3">
          {t("task_details")}
        </h2>
        <div className="overflow-x-auto rounded-md border border-zinc-300 shadow-sm bg-white">
          <table className="min-w-full border-collapse table-auto">
            <colgroup>
              <col style={{ width: "8%" }} />
              <col style={{ width: "20%" }} />
              <col style={{ width: "20%" }} />
              <col style={{ width: "40%" }} /> 
              <col style={{ width: "12%" }} />
            </colgroup>
            <thead className="bg-zinc-100">
              <tr>
                {[
                  t("step_no"),
                  t("activity_task"),
                  t("hazards"),
                  t("existing_controls"),
                  t("actions"),
                ].map((heading) => (
                  <th
                    key={heading}
                    className="text-left px-4 py-3 text-sm font-semibold text-zinc-700 border-b border-zinc-300"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fields.map((field, index) => {
                const selectedActivityId = watch(`taskDetails.${index}.activity`);
                const filteredHazards = hazardsList.filter(
                  (h) => h.activityId === Number(selectedActivityId)
                );

                const selectedHazardId = watch(`taskDetails.${index}.hazards`);
                const selectedHazard = hazardsList.find(
                  (haz) => String(haz.id) === String(selectedHazardId)
                );
                const controlMeasures = selectedHazard?.controlMeasures || "";

                return (
                  <tr
                    key={field.id}
                    className={
                      index % 2 === 0
                        ? "bg-white"
                        : "bg-zinc-50 hover:bg-zinc-100 transition"
                    }
                    style={{ verticalAlign: "top" }}
                  >
                    {/* Step No. */}
                    <td className="px-4 py-3 border-b border-zinc-300 text-center text-zinc-600 bg-zinc-100 select-none font-mono font-semibold">
                      {field.stepNo.replace("Step ", "")}
                    </td>

                    {/* Activity Dropdown */}
                    <td className="px-4 py-3 border-b border-zinc-300">
                      <Controller
                        name={`taskDetails.${index}.activity`}
                        control={control}
                        rules={{ required: true }}
                        defaultValue={field.activity || ""}
                        render={({ field: { value, onChange } }) => (
                          <Select value={value} onValueChange={onChange}>
                            <SelectTrigger className="rounded-md border border-zinc-300 focus-within:ring-2 focus-within:ring-zinc-500 transition bg-white">
                              <SelectValue placeholder={t("select_activity")} />
                            </SelectTrigger>
                            <SelectContent className="rounded-md shadow-sm border border-zinc-300 bg-white max-h-60 overflow-auto">
                              {activitiesList.length > 0 ? (
                                activitiesList.map((activity) => (
                                  <SelectItem
                                    key={activity.id}
                                    value={String(activity.id)}
                                    className="text-zinc-700"
                                  >
                                    {i18n.language === "ar" && activity.name_ar ? activity.name_ar : activity.name}

                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem disabled className="text-zinc-400">
                                  {t("no_activities")}
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </td>

                    {/* Hazards Dropdown */}
                    <td className="px-4 py-3 border-b border-zinc-300">
                      <Controller
                        name={`taskDetails.${index}.hazards`}
                        control={control}
                        rules={{ required: true }}
                        defaultValue={field.hazards || ""}
                        render={({ field: { value, onChange } }) => (
                          <Select value={value} onValueChange={onChange}>
                            <SelectTrigger className="rounded-md border border-zinc-300 focus-within:ring-2 focus-within:ring-zinc-500 transition bg-white">
                              <SelectValue placeholder={t("select_hazard")} />
                            </SelectTrigger>
                            <SelectContent className="rounded-md shadow-sm border border-zinc-300 bg-white max-h-60 overflow-auto">
                              {filteredHazards.length > 0 ? (
                                filteredHazards.map((hazard) => (
                                  <SelectItem
                                    key={hazard.id}
                                    value={String(hazard.id)}
                                    className="text-zinc-700"
                                  >
                                   {i18n.language === "ar" && hazard.name_ar ? hazard.name_ar : hazard.name}
                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem disabled className="text-zinc-400">
                                  {t("no_hazards")}
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </td>

                    {/* Existing Controls */}
                    <td className="px-4 py-3 border-b border-zinc-300">
  <textarea
    value={
      i18n.language === "ar" && selectedHazard?.controlMeasures_ar
        ? selectedHazard.controlMeasures_ar
        : selectedHazard?.controlMeasures || ""
    }
    readOnly
    className="resize-none w-full min-h-[5rem] max-h-40 p-2 rounded-md border border-zinc-300 bg-zinc-100 text-zinc-700 cursor-not-allowed text-sm leading-snug overflow-auto"
  />
</td>


                    {/* Actions */}
                    <td className="px-4 py-3 border-b border-zinc-300 text-center">
                      <Button
                        variant="destructive"
                        size="sm"
                        type="button"
                        onClick={() => remove(index)}
                        className="bg-zinc-700 hover:bg-zinc-800 focus-visible:ring-zinc-600"
                      >
                        {t("remove")}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add Step Button */}
        <div className="mt-6 flex justify-end">
          <Button
            type="button"
            onClick={() =>
              append({
                stepNo: ` ${fields.length + 1}`,
                activity: "",
                hazards: "",
              })
            }
            className="bg-zinc-700 hover:bg-zinc-800 focus-visible:ring-zinc-600"
          >
            {t("add_step")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
