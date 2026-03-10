import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { 
  Package, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Briefcase, 
  Truck, 
  Wrench,
  AlertCircle,
  TrendingUp,
  Activity
} from "lucide-react";
import ProjectOrderAnalytics from "./ProjectOrderAnalytics"; // 🔹 Import the new component

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const STATUS_COLORS = {
  "Pending": "#f59e0b",
  "Completed": "#10b981",
  "Cancelled": "#ef4444",
};

const TYPE_COLORS = {
  "Project": "#3b82f6",
  "Distribution": "#8b5cf6",
  "After Sales": "#ec4899",
};

const AGING_COLORS = {
  "≥ 7 days": "#fbbf24",
  "≥ 14 days": "#f97316",
  "≥ 30 days": "#dc2626",
};

export default function OrdersAnalytics({ filters, setFilters }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!filters?.scope) return;
    if ((filters.scope === 'user' || filters.scope === 'team') && !filters.scopeId) return;

    setLoading(true);

    const params = new URLSearchParams({ scope: filters.scope });
    if (filters.from) params.append("from", filters.from);
    if (filters.to) params.append("to", filters.to);
    if (filters.teamId) params.append("team_id", filters.teamId);
    if (filters.scopeId !== null && filters.scopeId !== undefined) params.append("scope_id", filters.scopeId);

      fetch(
        `${BASE_URL}/statistics/inventory/stats_inventory_orders.php?${params.toString()}`
      )
      .then(res => res.json())
      .then(json => {
        if (json.success) {
          setData(json.data);
        } else {
          console.error("Orders analytics error:", json.error);
          setData(null);
        }
      })
      .catch(err => {
        console.error("Orders analytics fetch failed:", err);
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [filters]);

  if (loading || !data) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">Loading analytics...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const typeBarData = [
    { name: "Project", value: data.by_type.project },
    { name: "Distribution", value: data.by_type.distribution },
    { name: "After Sales", value: data.by_type.after_sales },
  ];

  const agingBarData = [
    { name: "≥ 7 days", value: data.pending_aging.over_7_days },
    { name: "≥ 14 days", value: data.pending_aging.over_14_days },
    { name: "≥ 30 days", value: data.pending_aging.over_30_days },
  ];

  return (
    <div className="space-y-8">
      {/* ========================================= */}
      {/* OVERALL ORDERS ANALYTICS                */}
      {/* ========================================= */}
      <div className="space-y-6">
        {/* All Time Indicator */}
        {data.is_all_time && (
          <div className="flex items-center justify-center">
            <Badge variant="secondary" className="px-4 py-1.5">
              <Activity className="w-3.5 h-3.5 mr-1.5" />
              All-time Statistics
            </Badge>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KPICard 
            title="Total Orders" 
            value={data.total} 
            icon={Package} 
            iconColor="text-blue-600" 
            iconBg="bg-blue-50"
          />
          <KPICard 
            title="Pending" 
            value={data.pending} 
            icon={Clock} 
            iconColor="text-amber-600" 
            iconBg="bg-amber-50"
          />
          <KPICard 
            title="Completed" 
            value={data.completed} 
            icon={CheckCircle2} 
            iconColor="text-emerald-600" 
            iconBg="bg-emerald-50"
          />
          <KPICard 
            title="Cancelled" 
            value={data.cancelled} 
            icon={XCircle} 
            iconColor="text-red-600" 
            iconBg="bg-red-50"
          />
        </div>

        {/* Two Column Analytics */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          
          {/* Orders by Type */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <div className="p-2 bg-purple-50 rounded-lg">
                    <TrendingUp className="w-4 h-4 text-purple-600" />
                  </div>
                  Order Categories
                </CardTitle>
                <Badge variant="outline" className="text-xs">
                  {data.total} Total
                </Badge>
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="pt-6">
              
              {/* Type Stats Grid */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <TypeMetric 
                  icon={Briefcase} 
                  label="Project" 
                  value={data.by_type.project}
                  color="blue"
                  percentage={data.total > 0 ? Math.round((data.by_type.project / data.total) * 100) : 0}
                />
                <TypeMetric 
                  icon={Truck} 
                  label="Distribution" 
                  value={data.by_type.distribution}
                  color="purple"
                  percentage={data.total > 0 ? Math.round((data.by_type.distribution / data.total) * 100) : 0}
                />
                <TypeMetric 
                  icon={Wrench} 
                  label="After Sales" 
                  value={data.by_type.after_sales}
                  color="pink"
                  percentage={data.total > 0 ? Math.round((data.by_type.after_sales / data.total) * 100) : 0}
                />
              </div>

              {/* Bar Chart */}
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={typeBarData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis 
                      dataKey="name" 
                      tick={{ fill: '#6b7280', fontSize: 11 }}
                      axisLine={{ stroke: '#e5e7eb' }}
                      tickLine={{ stroke: '#e5e7eb' }}
                    />
                    <YAxis 
                      tick={{ fill: '#6b7280', fontSize: 11 }}
                      axisLine={{ stroke: '#e5e7eb' }}
                      tickLine={{ stroke: '#e5e7eb' }}
                    />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: 'white',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                        fontSize: '12px',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                      }}
                      cursor={{ fill: 'rgba(0, 0, 0, 0.05)' }}
                    />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={60}>
                      {typeBarData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={Object.values(TYPE_COLORS)[index]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Pending Order Aging */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <div className="p-2 bg-amber-50 rounded-lg">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                  </div>
                  Pending Order Aging
                </CardTitle>
                <Badge variant="outline" className="text-xs">
                  {data.pending} Pending
                </Badge>
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="pt-6">
              
              {/* Aging Summary */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Average Age</p>
                  <div className="flex items-baseline gap-2">
                    <p className="text-3xl font-bold text-foreground">
                      {data.pending_aging.average_days || 0}
                    </p>
                    <span className="text-sm font-medium text-muted-foreground">days</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Oldest Pending</p>
                  <div className="flex items-baseline gap-2">
                    <p className="text-3xl font-bold text-foreground">
                      {data.pending_aging.max_days || 0}
                    </p>
                    <span className="text-sm font-medium text-muted-foreground">days</span>
                  </div>
                </div>
              </div>

              <Separator className="my-4" />

              {/* Aging Breakdown */}
              <div className="space-y-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Age Distribution
                </p>
                {agingBarData.map((item, index) => (
                  <div key={item.name} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2.5 h-2.5 rounded-full" 
                          style={{ backgroundColor: Object.values(AGING_COLORS)[index] }}
                        />
                        <span className="text-sm font-medium text-foreground">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-foreground">{item.value}</span>
                        <span className="text-xs text-muted-foreground w-12 text-right">
                          {data.pending > 0 ? Math.round((item.value / data.pending) * 100) : 0}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: data.pending > 0 ? `${(item.value / data.pending) * 100}%` : '0%',
                          backgroundColor: Object.values(AGING_COLORS)[index],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          
        </div>
      </div>

      {/* ========================================= */}
      {/* DIVIDER                                 */}
      {/* ========================================= */}
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <Separator />
        </div>
        <div className="relative flex justify-center">
          <Badge variant="secondary" className="px-4 py-1.5">
            Project-Level Analytics
          </Badge>
        </div>
      </div>
      
      {/* 🔹 FIXED: Now passing setFilters prop */}
      <ProjectOrderAnalytics filters={filters} setFilters={setFilters} />
    </div>
  );
}

// Professional KPI Card
function KPICard({ title, value, icon: Icon, trend, iconColor, iconBg }) {
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className={`p-2.5 ${iconBg} rounded-lg`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
          {trend && (
            <Badge variant="secondary" className="text-xs font-medium">
              {trend}
            </Badge>
          )}
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold text-foreground">{value.toLocaleString()}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// Type Metric Component
function TypeMetric({ icon: Icon, label, value, color, percentage }) {
  const colorClasses = {
    blue: { 
      bg: "bg-blue-50", 
      text: "text-blue-600", 
      border: "border-blue-100",
      dot: "bg-blue-500"
    },
    purple: { 
      bg: "bg-purple-50", 
      text: "text-purple-600", 
      border: "border-purple-100",
      dot: "bg-purple-500"
    },
    pink: { 
      bg: "bg-pink-50", 
      text: "text-pink-600", 
      border: "border-pink-100",
      dot: "bg-pink-500"
    },
  };

  const colors = colorClasses[color];

  return (
    <div className={`p-3 rounded-lg border ${colors.border} bg-background/50 hover:bg-background transition-colors`}>
      <div className="flex items-center gap-2 mb-2">
        <div className={`p-1.5 ${colors.bg} rounded-md`}>
          <Icon className={`w-3.5 h-3.5 ${colors.text}`} />
        </div>
      </div>
      <div className="space-y-0.5">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
          {label}
        </p>
        <div className="flex items-baseline gap-1.5">
          <p className="text-xl font-bold text-foreground">{value}</p>
          <span className="text-[10px] font-medium text-muted-foreground">({percentage}%)</span>
        </div>
      </div>
    </div>
  );
}