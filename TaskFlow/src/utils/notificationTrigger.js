// utils/notificationTrigger.js

/**
 * 🔔 Trigger Immediate Notification Refresh
 * 
 * Call this function after any action that creates notifications
 * (project creation, task assignment, team updates, etc.)
 * 
 * This triggers an immediate fetch in the Notifications component
 * without waiting for the 30-second polling interval.
 * 
 * @example
 * // After creating a project
 * await createProject(data);
 * triggerNotificationRefresh();
 * 
 * @example
 * // After assigning a task
 * await assignTask(taskId, userId);
 * triggerNotificationRefresh();
 */
export function triggerNotificationRefresh() {
  // Dispatch custom event that Notifications component listens to
  window.dispatchEvent(new Event("refresh-notifications"));
  
  // Also trigger cross-tab sync for other open tabs
  localStorage.setItem("notification:ping", Date.now().toString());
  
  console.log("[NotificationTrigger] Immediate refresh triggered");
}

/**
 * 🔔 Trigger Notification Refresh with Delay
 * 
 * Use this when you want to wait a bit before refreshing
 * (e.g., to allow backend processing to complete)
 * 
 * @param {number} delayMs - Delay in milliseconds (default: 500ms)
 */
export function triggerNotificationRefreshDelayed(delayMs = 500) {
  setTimeout(() => {
    triggerNotificationRefresh();
  }, delayMs);
}