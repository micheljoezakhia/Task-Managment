import { Users, User, Globe, Calendar, TrendingUp } from "lucide-react";

export default function FilterStatusBar({ auth, filters, teams, usersInTeam }) {
  // Get selected team and user names
  const selectedTeam = teams.find(t => String(t.id) === String(filters.teamId));
  const selectedUser = usersInTeam.find(u => String(u.id) === String(filters.scopeId));

  // Determine what we're viewing
  const getViewingContext = () => {
    if (filters.scope === "all") {
      return {
        icon: Globe,
        label: "Viewing",
        value: "All Statistics",
        color: "bg-purple-50 text-purple-700 border-purple-200",
        iconColor: "text-purple-600",
      };
    }

    if (filters.scope === "team" && String(filters.scopeId) === String(filters.teamId)) {
      // Viewing entire team
      return {
        icon: Users,
        label: "Team",
        value: selectedTeam?.name || "Unknown Team",
        color: "bg-blue-50 text-blue-700 border-blue-200",
        iconColor: "text-blue-600",
      };
    }

if (filters.scope === "user") {
  // Admin viewing a specific user (from team context)
  if (auth.isAdmin && selectedUser) {
    return {
      icon: User,
      label: selectedTeam ? `User in ${selectedTeam.name}` : "User",
      value: selectedUser.username,
      color: "bg-green-50 text-green-700 border-green-200",
      iconColor: "text-green-600",
    };
  }

  // User viewing themselves OR admin without team context
  return {
    icon: User,
    label: auth.isAdmin ? "User" : "My Statistics",
    value: auth.username || "Selected User",
    color: "bg-green-50 text-green-700 border-green-200",
    iconColor: "text-green-600",
  };
}


    return null;
  };

const context = getViewingContext() ?? {
  icon: User,
  label: "Viewing",
  value: "Statistics",
  color: "bg-gray-50 text-gray-700 border-gray-200",
  iconColor: "text-gray-600",
};

  const Icon = context.icon;

  return (
    <div className="bg-white rounded-lg border border-gray-200/60 shadow-sm p-4">
      <div className="flex flex-wrap items-center gap-4">
        {/* Viewing Context */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-medium text-gray-500">Currently Viewing:</span>
          </div>
          
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${context.color} transition-all duration-200`}>
            <Icon className={`w-4 h-4 ${context.iconColor}`} />
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium opacity-75">{context.label}</span>
              <span className="text-sm font-bold">{context.value}</span>
            </div>
          </div>
        </div>

        {/* Date Range */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200">
          <Calendar className="w-4 h-4 text-gray-500" />
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500">Period:</span>
            <span className="text-sm font-semibold text-gray-700">
              {formatDateRange(filters.from, filters.to)}
            </span>
          </div>
        </div>

        {/* Task Mode (if applicable) */}
        {(filters.scope === "user" || (filters.scope === "user" && auth.isAdmin)) && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200">
            <span className="text-xs font-medium text-orange-600">
              {filters.userMode === "assigned" ? "📥 Assigned Tasks" : "📤 Created Tasks"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// Helper function to format date range nicely
function formatDateRange(from, to) {
  // 🔹 ALL TIME case
  if (!from && !to) {
    return "All Time (since 2022)";
  }

  const fromDate = new Date(from);
  const toDate = new Date(to);
  const today = new Date();
  
  today.setHours(0, 0, 0, 0);
  fromDate.setHours(0, 0, 0, 0);
  toDate.setHours(0, 0, 0, 0);

  if (fromDate.getTime() === toDate.getTime() && fromDate.getTime() === today.getTime()) {
    return "Today";
  }

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (fromDate.getTime() === toDate.getTime() && fromDate.getTime() === yesterday.getTime()) {
    return "Yesterday";
  }

  if (fromDate.getTime() === toDate.getTime()) {
    return fromDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  const options = { month: 'short', day: 'numeric' };
  const fromStr = fromDate.toLocaleDateString('en-US', options);
  const toStr = toDate.toLocaleDateString('en-US', options);

  const yearStr =
    fromDate.getFullYear() !== today.getFullYear()
      ? `, ${fromDate.getFullYear()}`
      : '';

  return `${fromStr} - ${toStr}${yearStr}`;
}
