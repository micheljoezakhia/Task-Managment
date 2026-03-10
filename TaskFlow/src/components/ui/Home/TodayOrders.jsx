import React, { useEffect, useState, useContext } from "react";
import { ShoppingCart } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/shadcn_components/card";
import { AuthContext } from "@/hooks/AuthContext";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TodayOrders() {
  const { t } = useTranslation();
  const { isAdmin, username } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  // Filters
  const [filterProduct, setFilterProduct] = useState("");
  const [filterUsername, setFilterUsername] = useState("");
  const [filterProject, setFilterProject] = useState("");

  useEffect(() => {
    if (isAdmin === null) return; // wait for auth context to initialize

    setLoading(true);
    const params = new URLSearchParams({
      isAdmin: isAdmin ? "1" : "0",
      username: username || "",
    });

    fetch(`${BASE_URL}/get_orders_today.php?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        setOrders(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => {
        setOrders([]);
        setLoading(false);
      });
  }, [isAdmin, username]);

  // Filter orders locally
  const filteredOrders = orders.filter((order) =>
    order.product_name.toLowerCase().includes(filterProduct.toLowerCase()) &&
    order.username.toLowerCase().includes(filterUsername.toLowerCase()) &&
    order.project_name.toLowerCase().includes(filterProject.toLowerCase())
  );

  const displayedOrders = expanded ? filteredOrders : filteredOrders.slice(0, 5);

  if (loading) return <p>Loading today's orders...</p>;

  return (
  <Card className="mt-6">
    <CardHeader className="flex items-center gap-2">
      <ShoppingCart className="w-5 h-5 text-black" />
      <CardTitle>{t("today_orders_title")}</CardTitle>
    </CardHeader>
    <CardContent>
      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-4">
        <input
          type="text"
          placeholder={t("today_orders_filter_product")}
          className="border border-gray-300 rounded-md px-3 py-2 flex-grow max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
          value={filterProduct}
          onChange={(e) => setFilterProduct(e.target.value)}
        />
        <input
          type="text"
          placeholder={t("today_orders_filter_username")}
          className="border border-gray-300 rounded-md px-3 py-2 flex-grow max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
          value={filterUsername}
          onChange={(e) => setFilterUsername(e.target.value)}
        />
        <input
          type="text"
          placeholder={t("today_orders_filter_project")}
          className="border border-gray-300 rounded-md px-3 py-2 flex-grow max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
          value={filterProject}
          onChange={(e) => setFilterProject(e.target.value)}
        />
      </div>

      {filteredOrders.length === 0 ? (
        <p>{t("today_orders_no_match")}</p>
      ) : (
        <>
          <ul className="divide-y divide-gray-200">
            {displayedOrders.map((order) => (
              <li key={order.id} className="py-2">
                <div className="flex justify-between">
                  <span className="font-semibold">
                    {order.product_name} x{order.quantity}
                  </span>
                  <span className="text-sm text-gray-500">{order.order_time}</span>
                </div>
                <div className="text-sm text-gray-600">
                  {t("today_orders_placed_by")} {order.username} {t("today_orders_for_project")} {order.project_name}
                </div>
              </li>
            ))}
          </ul>
          {filteredOrders.length > 5 && (
            <button
              className="mt-2 text-sm text-blue-600 hover:underline"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? t("today_orders_show_less") : t("today_orders_show_more")}
            </button>
          )}
        </>
      )}
    </CardContent>
  </Card>
);
}
