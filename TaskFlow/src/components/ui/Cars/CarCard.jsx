import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { Link } from "react-router-dom";
import { Settings, Hash, Car as CarIcon, Truck, Bus, CarFront } from "lucide-react";
import { useTranslation } from "react-i18next";

function normalizeType(val) {
  return String(val ?? "")
    .trim()
    .toUpperCase()
    .replace(/_/g, "-")
    .replace(/\s+/g, " ");
}

const TYPE_LABEL = {
  SMALL: "Small",
  "FIVE-SEATER": "5-Seater",
  "5-SEATER": "5-Seater",
  VAN: "Van",
  TRUCK: "Truck",
};

const TYPE_BADGE_CLASS = {
  SMALL: "bg-slate-100 text-slate-700",
  "FIVE-SEATER": "bg-slate-100 text-slate-700",
  "5-SEATER": "bg-slate-100 text-slate-700",
  VAN: "bg-slate-100 text-slate-700",
  TRUCK: "bg-slate-100 text-slate-700",
  DEFAULT: "bg-slate-100 text-slate-600",
};

function getVehicleConfig(type) {
  switch (type) {
    case "SMALL":
      return { icon: CarIcon, typeKey: "SMALL" };
    case "FIVE-SEATER":
    case "5-SEATER":
      return { icon: CarFront, typeKey: "FIVE-SEATER" };
    case "VAN":
      return { icon: Bus, typeKey: "VAN" };
    case "TRUCK":
      return { icon: Truck, typeKey: "TRUCK" };
    default:
      return { icon: CarIcon, typeKey: "DEFAULT" };
  }
}

export default function CarCard({ car, onBook }) {
  const { t } = useTranslation();
  const rawType = car.vehicle_type_norm || normalizeType(car.vehicle_type);
  const { icon: VehicleIcon, typeKey } = getVehicleConfig(rawType);
  const badgeClass = TYPE_BADGE_CLASS[typeKey] || TYPE_BADGE_CLASS.DEFAULT;
  const typeLabel = TYPE_LABEL[rawType] || "Vehicle";

  const handleBookClick = () => onBook(car);

  return (
    <Card className="h-full w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition will-change-transform hover:shadow-md">
      {/* Header */}
      <CardHeader className="px-4 pt-4 pb-2 sm:px-5 sm:pt-5 sm:pb-3">
        {/* Stack on mobile, row on md+ */}
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:gap-4">
          {/* Icon */}
          <div className="flex-shrink-0 rounded-md border border-slate-200 p-2">
            <VehicleIcon className="h-5 w-5 text-slate-700 md:h-6 md:w-6" />
          </div>

          {/* Title + mobile badge */}
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2">
              <CardTitle className="text-sm font-semibold leading-6 text-slate-900 line-clamp-2 sm:text-base">
                {car.name}
              </CardTitle>

              {/* Desktop badge (to the right of title) */}
              <span className={`ml-auto hidden items-center rounded-full px-2 py-0.5 text-xs font-medium md:inline-flex ${badgeClass}`}>
                {typeLabel}
              </span>

              {/* Settings (desktop only for less clutter on mobile) */}
              <Link
                to={`/cars/${car.id}`}
                className="ml-1 hidden text-slate-400 transition-colors hover:text-slate-700 md:inline-block"
                title="Vehicle details"
              >
                <Settings size={18} strokeWidth={1.5} />
              </Link>
            </div>

            {/* Mobile badge below title */}
            <div className="mt-2 md:hidden">
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badgeClass}`}>
                {typeLabel}
              </span>
              <Link
                to={`/cars/${car.id}`}
                className="ml-2 align-middle text-slate-400 transition-colors hover:text-slate-700"
                title="Vehicle details"
              >
                <Settings size={16} strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </CardHeader>

      {/* Body */}
      <CardContent className="px-4 pb-4 sm:px-5 sm:pb-5">
        {/* On desktop, let the button sit to the right; on mobile, stack */}
        <div className="grid gap-3 md:grid-cols-[1fr,auto] md:items-end">
          {/* Specs */}
          <div className="rounded-xl border border-slate-200">
            {/* Make rows denser on small screens */}
            <SpecRow
              icon={<Hash className="h-4 w-4 text-slate-500" />}
              label="Plate No."
              value={car.number || "—"}
            />
            {/* Add more rows later without breaking layout */}
          </div>

          {/* CTA */}
          <Button
            onClick={handleBookClick}
            className="h-11 w-full rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-800 md:h-10 md:min-w-[160px]"
          >
            {t("book_this_car")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SpecRow({ icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="flex items-center gap-2 text-[13px] text-slate-600 sm:text-sm">
        {icon}
        <span>{label}</span>
      </div>
      <div className="truncate text-[13px] font-medium text-slate-900 sm:text-sm">
        {value}
      </div>
    </div>
  );
}
