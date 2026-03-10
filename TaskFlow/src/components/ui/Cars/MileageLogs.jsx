import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/shadcn_components/accordion";
import { Card } from "@/components/ui/shadcn_components/card";
import { useTranslation } from "react-i18next";

export default function MileageLogs({ mileageLogs }) {
  const { t } = useTranslation();

  return (
    <section className="mt-6">
      <Accordion type="single" collapsible>
        <AccordionItem value="logs">
          <AccordionTrigger className="text-base font-semibold tracking-tight">
             Mileage Logs
          </AccordionTrigger>

          <AccordionContent>
            {mileageLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground mt-4">
                {t("no_mileage_logs") || "No mileage logs found."}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {mileageLogs.map((log) => (
                  <Card
                    key={log.id}
                    className="p-4 rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-semibold text-base text-foreground">
                        {log.log_date}
                      </p>
                      <p className="text-sm font-medium text-primary">
                        {Number(log.mileage).toLocaleString()} km
                      </p>
                    </div>

                    {log.notes && (
                      <p className="text-sm text-muted-foreground mt-1 leading-snug">
                        {log.notes}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}
