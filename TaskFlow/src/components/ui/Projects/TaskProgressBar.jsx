export default function TaskProgressBar({ subtasks = [], taskCurrentProgress = 0, taskStatus , onClick}) {
  let averageProgress;

  if (subtasks.length > 0) {
    const validSubtaskProgress = subtasks
      .map(st => st.current_progress_percent)
      .filter(p => typeof p === "number" && !isNaN(p));

    averageProgress =
      validSubtaskProgress.length > 0
        ? Math.round(validSubtaskProgress.reduce((sum, p) => sum + p, 0) / validSubtaskProgress.length)
        : 0;
  } else {
    averageProgress = typeof taskCurrentProgress === "number" && !isNaN(taskCurrentProgress)
      ? Math.round(taskCurrentProgress)
      : 0;
  }

  const progressColor =
    averageProgress === 100 ? "bg-green-500"
    : averageProgress >= 50 ? "bg-yellow-500"
    : "bg-red-500";

  return (
    <div 
      className="w-full cursor-pointer"  // make clickable
      onClick={onClick}                   // trigger passed handler
      title="View daily logs"
    >
      <div className="w-full h-3 bg-gray-200 rounded-full">
        <div
          className={`h-3 rounded-full ${progressColor}`}
          style={{ width: `${averageProgress}%` }}
        />
      </div>
      <div className="text-xs mt-1 text-gray-600">{averageProgress}%</div>
    </div>
  );
}
