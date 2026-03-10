import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import TeamProgressBar from "./TeamProgressBar";
import teamIcons from "./TeamIcons";

export default function TeamCard({ team, projectId, onClick, isMine = false }) {
  const IconComponent = teamIcons[team.name];

  return (
    <Card
      onClick={onClick}
      className={`
        w-full rounded-md cursor-pointer transition-shadow duration-300 flex flex-col
        hover:shadow-lg
        ${isMine ? "border-2 border-blue-500 bg-blue-50" : "border border-gray-300 bg-white"}
      `}
    >
      <CardContent className="flex flex-col flex-grow p-3">
        {/* Header: Icon + Title */}
        <div className="flex items-center space-x-2 mb-1.5">
          {IconComponent ? (
            <IconComponent className="w-5 h-5 text-gray-700 flex-shrink-0" />
          ) : (
            <div className="w-5 h-5 bg-gray-300 rounded-full flex-shrink-0" />
          )}
          <CardHeader className="p-0">
            <CardTitle className="text-base font-semibold">{team.name}</CardTitle>
          </CardHeader>
        </div>

        {/* Description */}
        {team.description && (
          <p className="text-xs text-gray-600 mb-3 line-clamp-2">{team.description}</p>
        )}

        {/* Spacer to push progress bar to bottom */}
        <div className="mt-auto">
          <TeamProgressBar progress={team.team_progress} />
        </div>
      </CardContent>
    </Card>
  );
}