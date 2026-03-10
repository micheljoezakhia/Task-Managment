import { Button } from "@/components/ui/shadcn_components/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/shadcn_components/select";
import { Input } from "@/components/ui/shadcn_components/input";
import { Filter, Users, User, Calendar, CheckCircle2, PlusCircle, Crown, Globe, Loader2, ChevronDown } from "lucide-react";
import { useState } from "react";
import { useEffect } from "react";
export default function StatisticsFilters({ 
  auth, 
  teams, 
  usersInTeam = [],
  filters, 
  setFilters,
  loadingTeams = false,
  loadingUsers = false
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  /* Date helpers */
  const today = new Date();
  const format = d => d.toISOString().slice(0, 10);

  const setToday = () => {
    const t = format(today);
    setFilters(f => ({ ...f, from: t, to: t }));
  };

  const setYesterday = () => {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    const d = format(y);
    setFilters(f => ({ ...f, from: d, to: d }));
  };

  const setThisWeek = () => {
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay());
    setFilters(f => ({
      ...f,
      from: format(start),
      to: format(today),
    }));
  };

  const setThisMonth = () => {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    setFilters(f => ({
      ...f,
      from: format(start),
      to: format(today),
    }));
  };

  // 🔹 NEW: All Time option
  const setAllTime = () => {
    setFilters(f => ({
      ...f,
      from: null,  // null indicates "all time"
      to: null,
    }));
  };

  const setYear = (year) => {
    const start = new Date(year, 0, 1);
    const end = year === today.getFullYear() 
      ? today 
      : new Date(year, 11, 31);
    
    setFilters(f => ({
      ...f,
      from: format(start),
      to: format(end),
    }));
  };

  const selectedTeam = teams.find(t => String(t.id) === String(filters.teamId));
  const selectedUser = usersInTeam.find(u => String(u.id) === String(filters.scopeId));

  // Check if "All Time" is active
  const isAllTime = !filters.from && !filters.to;

  // Generate years from 2022 to current year
  const years = [];
  for (let year = 2022; year <= today.getFullYear(); year++) {
    years.push(year);
  }

useEffect(() => {
  if (filters.scope === "user" && !filters.scopeId && usersInTeam.length > 0) {
    setFilters(f => ({
      ...f,
      scopeId: usersInTeam[0].id,
    }));
  }
}, [filters.scope, filters.scopeId, usersInTeam]);

  return (
    <div className="bg-white rounded-lg border border-gray-200/60 shadow-sm">
      {/* Row 1: Scope & Selectors */}
      <div className="px-4 py-2.5 flex flex-wrap items-center gap-3 border-b border-gray-100">
        <>
        <Button
          size="sm"
          variant={filters.scope === "all" ? "default" : "outline"}
          onClick={() =>
            setFilters(f => ({
              ...f,
              scope: "all",
              scopeId: null,
              teamId: null,
            }))
          }
          className="h-8 px-3 text-xs gap-1.5"
        >
          <Globe className="w-3 h-3" />
          All
        </Button>

        <Button
          size="sm"
          variant={filters.scope === "team" ? "default" : "outline"}
          onClick={() =>
            setFilters(f => ({
              ...f,
              scope: "team",
              teamId: teams[0]?.id || null,
              scopeId: teams[0]?.id || null,
            }))
          }
          className="h-8 px-3 text-xs gap-1.5"
          disabled={teams.length === 0}
        >
          <Users className="w-3 h-3" />
          Team
        </Button>

        <Button
          size="sm"
          variant={filters.scope === "user" ? "default" : "outline"}
          onClick={() =>
            setFilters(f => ({
              ...f,
              scope: "user",
              scopeId: null,
              teamId: null,
            }))
          }
          className="h-8 px-3 text-xs gap-1.5"
        >
          <User className="w-3 h-3" />
          User
        </Button>
      </>
        {/* Vertical Divider */}
        <div className="h-6 w-px bg-gray-300" />

        {/* Team Selector */}
        {filters.scope === "team" && (
          <>
            {loadingTeams ? (
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Loading...</span>
              </div>
            ) : (
              <Select
                value={String(filters.teamId || "")}
                onValueChange={(val) =>
                  setFilters((f) => ({
                    ...f,
                    scope: "team",
                    teamId: val,
                    scopeId: val,
                  }))
                }
              >
                <SelectTrigger className="h-8 w-48 text-xs border-gray-300">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3 h-3 text-blue-600" />
                    <span className="truncate">{selectedTeam?.name || "Select team"}</span>
                  </div>
                </SelectTrigger>
                <SelectContent className="w-64">
                  {teams.map(team => (
                    <SelectItem key={team.id} value={String(team.id)} className="text-xs">
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="truncate">{team.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </>
        )}

        {/* User Filter (Admin only, when team selected) */}
          {filters.scope === "team" && filters.teamId && (
          <>
            <Button
              size="sm"
              variant={String(filters.scopeId) === String(filters.teamId) ? "default" : "outline"}
              onClick={() => setFilters(f => ({ ...f, scopeId: f.teamId, scope: "team" }))}
              className="h-8 px-3 text-xs gap-1.5"
            >
              <Users className="w-3 h-3" />
              All Users
            </Button>

            {loadingUsers ? (
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <Loader2 className="w-3 h-3 animate-spin" />
              </div>
            ) : usersInTeam.length > 0 && (
              <Select
                value={String(filters.scopeId) === String(filters.teamId) ? "" : String(filters.scopeId || "")}
                onValueChange={(val) =>
                  setFilters((f) => ({
                    ...f,
                    scope: "team",
                    scopeId: val || f.teamId,
                  }))
                }
              >
                <SelectTrigger className="h-8 w-40 text-xs border-gray-300">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3 h-3 text-green-600" />
                    <span className="truncate">{selectedUser?.username || "Select user"}</span>
                  </div>
                </SelectTrigger>
                <SelectContent className="w-56 max-h-64">
                  {usersInTeam.map(user => (
                    <SelectItem key={user.id} value={String(user.id)} className="text-xs">
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="truncate">{user.username}</span>
                        {user.isLeader && (
                          <Crown className="w-3 h-3 text-amber-500 flex-shrink-0" />
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </>
        )}

        {/* Advanced Toggle */}
        <div className="ml-auto">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="h-8 px-2.5 text-xs gap-1.5 text-gray-600"
          >
            <Filter className="w-3 h-3" />
            Advanced
            <ChevronDown className={`w-3 h-3 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Row 2: Date Filters */}
      <div className="px-4 py-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Label + Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-md border border-gray-200 bg-gray-50 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-gray-600" />
            </div>
          </div>

          {/* Segmented presets */}
          <div className="flex items-center rounded-md border border-gray-200 bg-white p-1 shadow-sm">
            <Button
              size="sm"
              variant="ghost"
              onClick={setToday}
              className="h-7 px-2.5 text-xs rounded-sm data-[active=true]:bg-gray-900 data-[active=true]:text-white"
              data-active={filters.from === format(today) && filters.to === format(today)}
            >
              Today
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={setYesterday}
              className="h-7 px-2.5 text-xs rounded-sm data-[active=true]:bg-gray-900 data-[active=true]:text-white"
            >
              Yesterday
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={setThisWeek}
              className="h-7 px-2.5 text-xs rounded-sm data-[active=true]:bg-gray-900 data-[active=true]:text-white"
            >
              Week
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={setThisMonth}
              className="h-7 px-2.5 text-xs rounded-sm data-[active=true]:bg-gray-900 data-[active=true]:text-white"
            >
              Month
            </Button>

            {/* 🔹 NEW: All Time Button */}
            <Button
              size="sm"
              variant="ghost"
              onClick={setAllTime}
              className="h-7 px-2.5 text-xs rounded-sm data-[active=true]:bg-gray-900 data-[active=true]:text-white"
              data-active={isAllTime}
            >
              All Time
            </Button>
          </div>

          {/* Year Selector */}
          <Select onValueChange={(val) => setYear(parseInt(val))}>
            <SelectTrigger className="h-8 w-24 text-xs border-gray-300">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              {years.reverse().map(year => (
                <SelectItem key={year} value={String(year)} className="text-xs">
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Clear */}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setFilters(f => ({ ...f, from: format(today), to: format(today) }))}
            className="h-8 px-2 text-xs text-gray-500 hover:text-gray-800"
          >
            Clear
          </Button>
        </div>

        {/* Right: Custom dates */}
        {!isAllTime && (
          <div className="flex flex-wrap items-center gap-2 justify-start sm:justify-end">
            <div className="flex items-center gap-2 rounded-md border border-gray-200 bg-white px-2 py-1 shadow-sm">
              <span className="text-[11px] font-medium text-gray-500">From</span>
              <Input
                type="date"
                value={filters.from || ""}
                onChange={e => setFilters(f => ({ ...f, from: e.target.value }))}
                className="h-7 w-[140px] text-xs border-gray-200 focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              <span className="text-gray-300">|</span>
              <span className="text-[11px] font-medium text-gray-500">To</span>
              <Input
                type="date"
                value={filters.to || ""}
                onChange={e => setFilters(f => ({ ...f, to: e.target.value }))}
                className="h-7 w-[140px] text-xs border-gray-200 focus-visible:ring-0 focus-visible:ring-offset-0"
              />
            </div>
          </div>
        )}

        {/* 🔹 NEW: Show "All Time" indicator when active */}
        {isAllTime && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-indigo-50 border border-indigo-200">
            <span className="text-xs font-semibold text-indigo-700">📊 Showing all-time statistics</span>
          </div>
        )}
      </div>

      {/* Advanced Options - Collapsible */}
      {showAdvanced && (
        <div className="px-4 py-2.5 border-t border-gray-200 bg-gray-50/50">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-gray-600">Task View:</span>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={filters.userMode === "assigned" ? "default" : "outline"}
                onClick={() => setFilters(f => ({ ...f, userMode: "assigned" }))}
                className="h-7 px-2.5 text-xs gap-1"
              >
                <CheckCircle2 className="w-3 h-3" />
                Assigned
              </Button>

              <Button
                size="sm"
                variant={filters.userMode === "created" ? "default" : "outline"}
                onClick={() => setFilters(f => ({ ...f, userMode: "created" }))}
                className="h-7 px-2.5 text-xs gap-1"
              >
                <PlusCircle className="w-3 h-3" />
                Created
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}