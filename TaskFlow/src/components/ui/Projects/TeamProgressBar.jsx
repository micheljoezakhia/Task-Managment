import React from "react";

export default function TeamProgressBar({ progress = null }) {
  // If progress is null → show "No tasks yet" message
  if (progress === null) {
    return (
      <div className="w-full text-center text-sm italic text-gray-500 dark:text-gray-400 py-2">
        No tasks added yet
      </div>
    );
  }

  // Otherwise, show normal progress bar
  return (
    <div className="w-full space-y-1">
      {/* Label row */}
      <div className="flex justify-between text-sm font-medium text-gray-700 dark:text-gray-200">
        <span>Progress</span>
        <span>{`${progress}%`}</span>
      </div>

      {/* Progress bar container */}
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
        <div
          className="h-3 rounded-full bg-gray-600 dark:bg-gray-300 transition-all duration-300"
          style={{ width: `${progress}%` }}
        ></div>
      </div>
    </div>
  );
}
