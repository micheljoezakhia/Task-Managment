import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/shadcn_components/accordion";
import { Card } from "@/components/ui/shadcn_components/card";
import { useTranslation } from "react-i18next";

export default function MaintenanceLogs({ maintenanceLogs }) {
  const { t } = useTranslation();

  return (
    <section className="mt-6">
      <Accordion type="single" collapsible>
        <AccordionItem value="maintenance">
          <AccordionTrigger className="text-base font-semibold tracking-tight">
          Maintenance Logs
          </AccordionTrigger>

          <AccordionContent>
            {maintenanceLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground mt-4">
                {t("no_maintenance_records") || "No maintenance records found."}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {maintenanceLogs.map((log) => (
                  <Card
                    key={log.id}
                    className="p-4 rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-semibold text-base text-foreground">
                        {log.maintenance_date}
                      </p>
                      <p className="text-sm font-medium text-primary">
                        {log.category_name} ×{log.quantity}
                      </p>
                    </div>

                    <p className="text-sm mt-1 text-foreground">
                      <span className="font-medium text-muted-foreground">Paid:</span>{" "}
                      ${Number(log.amount_paid).toFixed(2)}
                    </p>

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
