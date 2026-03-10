import React from "react";
import { Controller } from "react-hook-form";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "../../shadcn_components/select";
import { Input } from "../../shadcn_components/input";
import { Card, CardContent } from "../../shadcn_components/card";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";

export default function GeneralInfo({ projects, control, register, task, templates }) {
  const { userId, username } = useAuth(); // logged-in user
  const { t } = useTranslation();

  const getTemplateName = (templateId) => {
    const template = templates.find((t) => String(t.id) === String(templateId));
    return template ? template.name : t("select_type_of_work");
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden px-2 sm:px-0">
      <Card className="shadow-md rounded-xl border border-zinc-300 bg-zinc-50 w-full max-w-full overflow-hidden">
        <CardContent className="p-2 sm:p-6 md:p-8 lg:p-10 xl:p-12 w-full max-w-full overflow-hidden">
          <h2 className="text-lg sm:text-xl md:text-2xl font-semibold text-zinc-800 border-b border-zinc-300 pb-2 sm:pb-3 mb-6 break-words">
            {t("general_information")}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6 w-full max-w-full">

            {/* Project Select */}
            <div className="w-full max-w-full min-w-0">
              <label className="block text-xs sm:text-sm font-medium text-zinc-700 mb-1 break-words">
                {t("project")}
              </label>
              <Controller
                name="project_id"
                control={control}
                rules={{ required: true }}
                defaultValue={task?.project_id ? String(task.project_id) : ""}
                render={({ field }) => (
                  <Select
                    value={field.value || ""}
                    onValueChange={field.onChange}
                    disabled={!!task}
                  >
                    <SelectTrigger className="w-full h-10 rounded-md border border-zinc-300 focus-within:ring-1 focus-within:ring-zinc-500 transition bg-white text-sm px-2 overflow-hidden">
                      <span className="text-black font-medium truncate max-w-full block">
                        {projects.find((p) => String(p.id) === String(field.value))
                          ?.name || t("unknown_project")}
                      </span>
                    </SelectTrigger>
                    <SelectContent className="rounded-md shadow-sm border border-zinc-300 bg-white max-h-60 overflow-auto w-full">
                      {projects.length ? (
                        projects.map((p) => (
                          <SelectItem
                            key={p.id}
                            value={String(p.id)}
                            className="text-zinc-700 text-sm truncate"
                          >
                            {p.name}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem
                          key="no-projects"
                          disabled
                          className="text-zinc-400 text-sm"
                        >
                          {t("no_projects_available")}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Location Input */}
            <div className="w-full max-w-full min-w-0">
              <label className="block text-xs sm:text-sm font-medium text-zinc-700 mb-1 break-words">
                {t("location")}
              </label>
              <Input
                placeholder={t("location")}
                {...register("location", { required: true })}
                className="w-full h-10 rounded-md border border-zinc-300 px-2 text-sm placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-500 transition bg-white text-zinc-900"
              />
            </div>

            <Controller
  name="date"
  control={control}
  rules={{ required: t("date_required") }}
  defaultValue={task?.date ? new Date(task.date).toISOString().split("T")[0] : ""}
  render={({ field }) => (
    <Input
      type="date"
      {...field}
      className="w-full h-10 rounded-md border border-zinc-300 px-2 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-500 transition bg-white text-zinc-900"
    />
  )}
/>


            {/* Auto-Populated User */}
            <div className="w-full max-w-full min-w-0">
              <label className="block text-xs sm:text-sm font-medium text-zinc-700 mb-1 break-words">
                {t("prepared_by")}
              </label>
              <Input
                value={username || `${t("user")} #${userId}`}
                readOnly
                className="w-full h-10 rounded-md border border-zinc-300 px-2 text-sm bg-gray-100 text-zinc-900 cursor-not-allowed"
              />
            </div>

            {/* Type of Work Select */}
            <div className="w-full max-w-full min-w-0">
              <label className="block text-xs sm:text-sm font-medium text-zinc-700 mb-1 break-words">
                {t("work_type")}
              </label>
              <Controller
                name="type_of_work"
                control={control}
                rules={{ required: true }}
                defaultValue={task?.template_id ? String(task.template_id) : ""}
                render={({ field }) => (
                  <Select
                    value={field.value || ""}
                    onValueChange={field.onChange}
                    disabled={!!task}
                  >
                    <SelectTrigger className="w-full h-10 rounded-md border border-zinc-300 focus-within:ring-1 focus-within:ring-zinc-500 transition bg-white text-sm px-2 overflow-hidden">
                      <span className="text-black font-medium truncate max-w-full block">
                        {getTemplateName(field.value)}
                      </span>
                    </SelectTrigger>
                    <SelectContent className="rounded-md shadow-sm border border-zinc-300 bg-white max-h-60 overflow-auto w-full">
                      {templates.length ? (
                        templates.map((t) => (
                          <SelectItem
                            key={t.id}
                            value={String(t.id)}
                            className="text-zinc-700 text-sm truncate"
                          >
                            {t.name}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem
                          key="no-templates"
                          disabled
                          className="text-zinc-400 text-sm"
                        >
                          {t("no_types_of_work_available")}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
