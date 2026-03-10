import React, { useEffect, useState } from "react";
import { Car } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/shadcn_components/card";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TodayCarBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
    const { t } = useTranslation();
  
  useEffect(() => {
    fetch(`${BASE_URL}/get_car_bookings_today.php`)
      .then((res) => res.json())
      .then((data) => {
        setBookings(data);
        setLoading(false);
      })
      .catch(() => {
        setBookings([]);
        setLoading(false);
      });
  }, []);

  if (loading) return <p>Loading today's car bookings...</p>;

return (
  <Card className="mt-6">
    <CardHeader className="flex items-center gap-2">
      <Car className="w-5 h-5 text-black" />
      <CardTitle>{t("today_cars_title")}</CardTitle>
    </CardHeader>
    <CardContent>
      {bookings.length === 0 ? (
        <p>{t("today_cars_no_bookings")}</p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {bookings.map((booking) => (
            <li key={booking.id} className="py-2">
              <div className="flex justify-between">
                <span className="font-semibold">{booking.car_name}</span>
                <span className="text-gray-600 text-sm">
                  {new Date(booking.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <div className="text-sm text-gray-500">
                {t("today_cars_booked_by")} {booking.username} | {t("today_cars_status")}: {booking.status} <br />
                {t("today_cars_from")} {new Date(booking.start_date).toLocaleDateString()} {t("today_cars_to")} {new Date(booking.end_date).toLocaleDateString()}
              </div>
            </li>
          ))}
        </ul>
      )}
    </CardContent>
  </Card>
);
}
