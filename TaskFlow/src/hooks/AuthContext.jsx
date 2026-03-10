import React, { createContext, useEffect, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({
    isLoggedIn: null,
    isAdmin: false,
    userId: null,
    username: null,
    teamsLed: [],
    teamIds: [], 
    can_issue_ptw: false,
  });

  useEffect(() => {
    const loadedAuth = {
      isLoggedIn: localStorage.getItem("isLoggedIn") === "true",
      isAdmin: localStorage.getItem("isAdmin") === "1",
      userId: localStorage.getItem("userId"),
      username: localStorage.getItem("username"),
      teamsLed: JSON.parse(localStorage.getItem("teamsLed") || "[]"),
      teamIds: JSON.parse(localStorage.getItem("teamIds") || "[]"),
      can_issue_ptw: localStorage.getItem("can_issue_ptw") === "1",
    };
    setAuth(loadedAuth);
  }, []);

  const login = ({ userId, isAdmin, username, teamsLed, teamIds, can_issue_ptw }) => {
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("isAdmin", isAdmin ? "1" : "0");
    localStorage.setItem("userId", userId);
    localStorage.setItem("username", username);
    localStorage.setItem("teamsLed", JSON.stringify(teamsLed));
    localStorage.setItem("teamIds", JSON.stringify(teamIds));
    localStorage.setItem("can_issue_ptw", can_issue_ptw ? "1" : "0");

    setAuth({
      isLoggedIn: true,
      isAdmin,
      userId,
      username,
      teamsLed,
      teamIds,
      can_issue_ptw, 
    });
  };

  const logout = () => {
    localStorage.clear();
    setAuth({
      isLoggedIn: false,
      isAdmin: false,
      userId: null,
      username: null,
      teamsLed: [],
      teamIds: [],
      can_issue_ptw: false, 
    });
  };

  function isTeamLeader(teamId) {
    if (auth.isAdmin) return true;
    return auth.teamsLed.some(id => String(id) === String(teamId));
  }

  function canViewTask(task) {
    if (auth.isAdmin) return true;
    if (isTeamLeader(task.team_id)) return true;
    return String(task.assigned_to_user_id) === String(auth.userId);
  }

  function canEditTask(task) {
    if (auth.isAdmin) return true;
    if (isTeamLeader(task.team_id)) return true;
    return String(task.assigned_to_user_id) === String(auth.userId);
  }

  function canDeleteTask(task) {
    if (auth.isAdmin) return true;
    if (isTeamLeader(task.team_id)) return true;
    return false;
  }

  return (
    <AuthContext.Provider
      value={{
        ...auth,
        login,
        logout,
        isTeamLeader,
        canViewTask,
        canEditTask,
        canDeleteTask,
        authHeaders: {
          "X-User-Id": auth.userId,
          "X-User-Role": auth.isAdmin ? "admin" : (auth.teamsLed.length > 0 ? "team_leader" : "user"),
          "X-Teams-Led": (auth.teamsLed || []).join(","),
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export { AuthContext };