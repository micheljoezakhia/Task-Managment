import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Button } from "@/components/ui/shadcn_components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/shadcn_components/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/shadcn_components/command";
import { 
  Package, 
  Clock, 
  CheckCircle2, 
  XCircle,
  AlertCircle,
  Building2,
  TrendingUp,
  ChevronsUpDown,
  Check,
  X,
  User
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const AGING_COLORS = {
  "≥ 7 days": "#fbbf24",
  "≥ 14 days": "#f97316",
  "≥ 30 days": "#dc2626",
};

export default function ProjectOrderAnalytics({ filters, setFilters }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [open, setOpen] = useState(false);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const selectedProject = filters.projectId;

  const userPerformance = data?.user_performance ?? [];

  const visibleUsers = showAllUsers
    ? userPerformance
    : userPerformance.slice(0, 5);

  // Fetch Projects - Send admin=true to get all projects
  useEffect(() => {
    const fetchProjects = async () => {
      setLoadingProjects(true);
      try {
        const response = await fetch(`${BASE_URL}/get_projects.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            teamIds: [],
            isAdmin: true // Always set to true to fetch all projects
          })
        });

        const json = await response.json();
        if (json.projects) {
          setProjects(json.projects);
        }
      } catch (err) {
        console.error("Failed to fetch projects:", err);
        setProjects([]);
      } finally {
        setLoadingProjects(false);
      }
    };

    fetchProjects();
  }, []);

  // Fetch Project Order Analytics
  useEffect(() => {
    if (!filters?.scope) return;
    if ((filters.scope === 'user' || filters.scope === 'team') && !filters.scopeId) return;

    setLoading(true);

    const params = new URLSearchParams({ scope: filters.scope });
    
    if (filters.projectId) {
      params.append("project_id", filters.projectId);
    }
    
    if (filters.from) params.append("from", filters.from);
    if (filters.to) params.append("to", filters.to);
    if (filters.teamId) params.append("team_id", filters.teamId);
    if (filters.scopeId !== null && filters.scopeId !== undefined) {
      params.append("scope_id", filters.scopeId);
    }
    
    const url = `${BASE_URL}/statistics/inventory/stats_inventory_project_orders.php?${params.toString()}`;
    console.log('🔍 Fetching project analytics with URL:', url);
    console.log('🔍 Filters:', filters);
    console.log('🔍 Project ID:', filters.projectId);
    
    fetch(url)
    .then(res => res.json())
    .then(json => {
      console.log('📊 API Response:', json);
      if (json.success) {
        setData(json.data);
      } else {
        console.error("Project orders analytics error:", json.error);
        setData(null);
      }
    })
    .catch(err => {
      console.error("Project orders analytics fetch failed:", err);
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
            <p className="text-sm font-medium text-muted-foreground">Loading project analytics...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const agingBarData = [
    { name: "≥ 7 days", value: data.pending_aging.over_7_days },
    { name: "≥ 14 days", value: data.pending_aging.over_14_days },
    { name: "≥ 30 days", value: data.pending_aging.over_30_days },
  ];

  const selectedProjectName = selectedProject 
    ? projects.find(p => String(p.id) === String(selectedProject))?.name 
    : "All Projects";

  return (
    <div className="space-y-4">
      {/* Compact Project Selector */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <div className="p-1.5 bg-blue-50 rounded-md">
              <Building2 className="w-3.5 h-3.5 text-blue-600" />
            </div>
            Project Selection
          </CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="pt-3">
          <div className="flex items-center gap-2">
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between h-9 text-sm"
                  disabled={loadingProjects}
                >
                  <div className="flex items-center gap-2">
                    <Building2 className="h-3.5 w-3.5 shrink-0 opacity-50" />
                    <span className="truncate">
                      {loadingProjects ? "Loading..." : selectedProjectName}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[400px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search projects..." className="h-9" />
                  <CommandList>
                    <CommandEmpty>No project found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="all-projects"
                        onSelect={() => {
                          console.log('✅ Selecting: All Projects');
                          setFilters(f => {
                            const newFilters = {
                              ...f,
                              projectId: null,
                            };
                            console.log('📝 New filters after All Projects:', newFilters);
                            return newFilters;
                          });
                          setOpen(false);
                        }}
                        className="flex items-center justify-between cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 opacity-50" />
                          <span>All Projects</span>
                        </div>
                        <Check
                          className={cn(
                            "h-4 w-4",
                            selectedProject === null ? "opacity-100" : "opacity-0"
                          )}
                        />
                      </CommandItem>
                      <Separator className="my-1" />
                      {projects.map((project) => (
                        <CommandItem
                          key={project.id}
                          value={project.name}
                          onSelect={() => {
                            console.log('✅ Selecting project:', project.name, 'ID:', project.id);
                            setFilters(f => {
                              const newFilters = {
                                ...f,
                                projectId: String(project.id),
                              };
                              console.log('📝 New filters after project selection:', newFilters);
                              return newFilters;
                            });
                            setOpen(false);
                          }}
                          className="flex items-center justify-between cursor-pointer group"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <Building2 className="h-4 w-4 opacity-50 shrink-0" />
                            <span className="truncate">{project.name}</span>
                            {project.status && (
                              <Badge variant="outline" className="text-[10px] shrink-0">
                                {project.status}
                              </Badge>
                            )}
                          </div>
                          <Check
                            className={cn(
                              "h-4 w-4",
                              String(selectedProject) === String(project.id) ? "opacity-100" : "opacity-0"
                            )}
                          />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {selectedProject !== null && (
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0 hover:bg-destructive hover:text-destructive-foreground transition-colors"
                onClick={() => {
                  console.log('🗑️ Clearing project filter');
                  setFilters(f => {
                    const newFilters = {
                      ...f,
                      projectId: null
                    };
                    console.log('📝 New filters after clear:', newFilters);
                    return newFilters;
                  });
                }}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          {selectedProject && projects.find(p => String(p.id) === String(selectedProject)) && (
            <div className="mt-2 p-2 rounded-md bg-muted/50 border border-border">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-foreground truncate">
                  {projects.find(p => String(p.id) === String(selectedProject))?.name}
                </p>
                <Badge variant="secondary" className="text-[9px] shrink-0">
                  {projects.find(p => String(p.id) === String(selectedProject))?.status || "Active"}
                </Badge>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* KPI Cards - More Compact */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <KPICard title="Total Orders" value={data.total} icon={Package} iconColor="text-blue-600" iconBg="bg-blue-50" />
        <KPICard title="Pending" value={data.pending} icon={Clock} iconColor="text-amber-600" iconBg="bg-amber-50" />
        <KPICard title="Completed" value={data.completed} icon={CheckCircle2} iconColor="text-emerald-600" iconBg="bg-emerald-50" />
        <KPICard title="Cancelled" value={data.cancelled} icon={XCircle} iconColor="text-red-600" iconBg="bg-red-50" />
        <KPICard title="Completion" value={`${data.completion_rate}%`} icon={TrendingUp} iconColor="text-purple-600" iconBg="bg-purple-50" />
      </div>

      {/* Two Column Layout - Pending Aging + Fulfillment Health */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        
        {/* Pending Order Aging - Compact */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <div className="p-1.5 bg-amber-50 rounded-md">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                </div>
                Pending Order Aging
              </CardTitle>
              <Badge variant="outline" className="text-[10px]">{data.pending} Pending</Badge>
            </div>
          </CardHeader>
          <Separator />
          <CardContent className="pt-4">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="space-y-0.5">
                <p className="text-[10px] font-medium text-muted-foreground">Average Age</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-2xl font-bold text-foreground">{data.pending_aging.average_days || 0}</p>
                  <span className="text-xs font-medium text-muted-foreground">days</span>
                </div>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-medium text-muted-foreground">Oldest Pending</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-2xl font-bold text-foreground">{data.pending_aging.max_days || 0}</p>
                  <span className="text-xs font-medium text-muted-foreground">days</span>
                </div>
              </div>
            </div>
            <Separator className="my-3" />
            <div className="space-y-2.5">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Age Distribution
              </p>
              {agingBarData.map((item, index) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: Object.values(AGING_COLORS)[index] }} />
                      <span className="text-xs font-medium text-foreground">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">{item.value}</span>
                      <span className="text-[10px] text-muted-foreground w-10 text-right">
                        {data.pending > 0 ? Math.round((item.value / data.pending) * 100) : 0}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500 ease-out" style={{
                      width: data.pending > 0 ? `${(item.value / data.pending) * 100}%` : '0%',
                      backgroundColor: Object.values(AGING_COLORS)[index],
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Order Fulfillment Health - Compact */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <div className="p-1.5 bg-purple-50 rounded-md">
                  <Package className="w-3.5 h-3.5 text-purple-600" />
                </div>
                Fulfillment Health
              </CardTitle>
              <Badge variant="outline" className="text-[10px]">
                {data.item_status?.total || 0} Items
              </Badge>
            </div>
          </CardHeader>
          <Separator />
          <CardContent className="pt-4">
            <div className="space-y-2.5">
              {[
                { label: 'Requested', value: data.item_status?.requested || 0, color: '#3b82f6' },
                { label: 'Ready', value: data.item_status?.ready || 0, color: '#10b981' },
                { label: 'Partial', value: data.item_status?.partial || 0, color: '#f59e0b' },
                { label: 'Issued', value: data.item_status?.issued || 0, color: '#8b5cf6' },
                { label: 'Returned', value: data.item_status?.returned || 0, color: '#ef4444' },
                { label: 'Cancelled', value: data.item_status?.cancelled || 0, color: '#6b7280' },
              ].map((item) => {
                const total = data.item_status?.total || 1;
                const percentage = Math.round((item.value / total) * 100);
                
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-xs font-medium text-foreground">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-foreground">{item.value}</span>
                        <span className="text-[10px] text-muted-foreground w-10 text-right">
                          {percentage}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${percentage}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <Separator className="my-3" />
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Key Metrics
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2 rounded-md bg-muted/50">
                  <p className="text-[9px] text-muted-foreground">Fulfillment</p>
                  <p className="text-sm font-bold text-foreground">
                    {data.item_status?.total > 0 
                      ? Math.round(((data.item_status?.issued || 0) / data.item_status?.total) * 100) 
                      : 0}%
                  </p>
                </div>
                <div className="p-2 rounded-md bg-muted/50">
                  <p className="text-[9px] text-muted-foreground">Rejection</p>
                  <p className="text-sm font-bold text-foreground">
                    {data.item_status?.total > 0 
                      ? Math.round(((data.item_status?.cancelled || 0) / data.item_status?.total) * 100) 
                      : 0}%
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Order Velocity & Trend Analysis */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <div className="p-1.5 bg-blue-50 rounded-md">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                </div>
                Order Velocity
              </CardTitle>
              <Badge variant="outline" className="text-[10px]">
                {data.velocity?.total_in_range} Orders
              </Badge>
            </div>
          </CardHeader>
          <Separator />
          <CardContent className="pt-4">
            
            {/* KPI Row */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
              <div className="p-2 rounded-md bg-muted/50">
                <p className="text-[9px] text-muted-foreground">Avg/Day</p>
                <p className="text-lg font-bold text-foreground">
                  {data.velocity?.avg_per_day || 0}
                </p>
              </div>
              <div className="p-2 rounded-md bg-muted/50">
                <p className="text-[9px] text-muted-foreground">Peak Day</p>
                <p className="text-lg font-bold text-foreground">
                  {data.velocity?.peak_day?.count || 0}
                </p>
              </div>
              <div className="p-2 rounded-md bg-muted/50">
                <p className="text-[9px] text-muted-foreground">Trend</p>
                <p className={`text-lg font-bold ${
                  (data.velocity?.trend_percentage || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`}>
                  {(data.velocity?.trend_percentage || 0) >= 0 ? '+' : ''}
                  {data.velocity?.trend_percentage || 0}%
                </p>
              </div>
            </div>

            <Separator className="my-3" />

            {/* Line Chart */}
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart 
                  data={data.velocity?.daily_orders || []} 
                  margin={{ top: 5, right: 10, left: -20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fill: '#6b7280', fontSize: 10 }}
                    tickFormatter={(value) => {
                      const date = new Date(value);
                      return `${date.getMonth() + 1}/${date.getDate()}`;
                    }}
                    stroke="#e5e7eb"
                  />
                  <YAxis 
                    tick={{ fill: '#6b7280', fontSize: 10 }}
                    stroke="#e5e7eb"
                    allowDecimals={false}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'white',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '11px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                    }}
                    labelFormatter={(value) => {
                      const date = new Date(value);
                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                    }}
                    formatter={(value) => [`${value} orders`, 'Orders']}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="count" 
                    stroke="#3b82f6" 
                    strokeWidth={2}
                    dot={{ fill: '#3b82f6', r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Peak Day Info */}
            {data.velocity?.peak_day && (
              <div className="mt-3 p-2 rounded-md bg-blue-50 border border-blue-100">
                <p className="text-[10px] text-blue-600 font-semibold">
                  📈 Peak: {data.velocity.peak_day.count} orders on{' '}
                  {new Date(data.velocity.peak_day.date).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* User Performance */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <div className="p-1.5 bg-indigo-50 rounded-md">
                  <User className="w-3.5 h-3.5 text-indigo-600" />
                </div>
                User Performance
              </CardTitle>
              <Badge variant="secondary" className="text-[10px]">
                Orders Created
              </Badge>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="pt-4">
            {(!data.user_performance || data.user_performance.length === 0) ? (
              <p className="text-xs text-muted-foreground">
                No user activity in this period.
              </p>
            ) : (
              <>
                <div className="space-y-3">
                  {visibleUsers.map((user, index) => (
                    <div
                      key={user.user_id}
                      className="flex items-center justify-between p-2 rounded-md bg-muted/50 border"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">
                          #{index + 1}
                        </div>
                        <div>
                          <p className="text-xs font-semibold">{user.username}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {user.completed} completed · {user.pending} pending
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold">{user.total}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {user.completion_rate}% completion
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Expand / Collapse Button */}
                {data.user_performance.length > 5 && (
                  <div className="pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setShowAllUsers(prev => !prev)}
                    >
                      {showAllUsers ? 'Show Top 5 ▲' : 'Show All ▼'}
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Items per Order (Order Complexity) */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <div className="p-1.5 bg-cyan-50 rounded-md">
                  <Package className="w-3.5 h-3.5 text-cyan-600" />
                </div>
                Order Complexity
              </CardTitle>
              <Badge variant="outline" className="text-[10px]">
                Items / Order
              </Badge>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="pt-4">
            <div className="grid grid-cols-3 gap-3">
              
              {/* Average */}
              <div className="p-3 rounded-md bg-muted/50 border">
                <p className="text-[10px] text-muted-foreground">Average</p>
                <p className="text-2xl font-bold text-foreground">
                  {data.items_per_order?.average ?? 0}
                </p>
                <p className="text-[9px] text-muted-foreground">
                  items per order
                </p>
              </div>

              {/* Min */}
              <div className="p-3 rounded-md bg-muted/50 border">
                <p className="text-[10px] text-muted-foreground">Smallest Order</p>
                <p className="text-2xl font-bold text-foreground">
                  {data.items_per_order?.min ?? 0}
                </p>
                <p className="text-[9px] text-muted-foreground">
                  item{(data.items_per_order?.min ?? 0) !== 1 ? 's' : ''}
                </p>
              </div>

              {/* Max */}
              <div className="p-3 rounded-md bg-muted/50 border">
                <p className="text-[10px] text-muted-foreground">Largest Order</p>
                <p className="text-2xl font-bold text-foreground">
                  {data.items_per_order?.max ?? 0}
                </p>
                <p className="text-[9px] text-muted-foreground">
                  items
                </p>
              </div>

            </div>

            <Separator className="my-3" />

            {/* Insight */}
            <div className="p-2 rounded-md bg-cyan-50 border border-cyan-100">
              <p className="text-[10px] text-cyan-700 font-medium">
                📦 Orders contain an average of{' '}
                <span className="font-bold">
                  {data.items_per_order?.average ?? 0}
                </span>{' '}
                items under the current filters.
              </p>
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}

function KPICard({ title, value, icon: Icon, iconColor, iconBg }) {
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardContent className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className={`p-2 ${iconBg} rounded-md`}>
            <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
          </div>
        </div>
        <div className="space-y-0.5">
          <p className="text-[10px] font-medium text-muted-foreground">{title}</p>
          <p className="text-xl font-bold text-foreground">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}