import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { User, Book, Calendar, Paperclip } from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AddUserTraining() {
  const [users, setUsers] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [formData, setFormData] = useState({
    user_id: "",
    training_id: "",
    date_completed: "",
    attachment: null,
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    fetch(`${BASE_URL}/get_users.php`)
      .then((res) => res.json())
      .then((data) => data.users && setUsers(data.users))
      .catch(console.error);
  }, []);

  useEffect(() => {
    fetch(`${BASE_URL}/get_trainings.php`)
      .then((res) => res.json())
      .then((data) => data.trainings && setTrainings(data.trainings))
      .catch(console.error);
  }, []);

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    if (name === "attachment") {
      setFormData((prev) => ({ ...prev, attachment: files[0] }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsError(false);

    if (!formData.user_id || !formData.training_id || !formData.date_completed) {
      setMessage("All fields are required.");
      setIsError(true);
      setLoading(false);
      return;
    }

    try {
      const payload = new FormData();
      payload.append("user_id", formData.user_id);
      payload.append("training_id", formData.training_id);
      payload.append("date_completed", formData.date_completed);
      if (formData.attachment) {
        payload.append("attachment", formData.attachment);
      }

      const res = await fetch(`${BASE_URL}/add_user_trainings.php`, {
        method: "POST",
        body: payload, // FormData automatically sets headers
      });

      const data = await res.json();
      if (data.success) {
        setMessage("Training added successfully!");
        setFormData({ user_id: "", training_id: "", date_completed: "", attachment: null });
      } else {
        setMessage(data.error || "Something went wrong.");
        setIsError(true);
      }
    } catch (err) {
      console.error(err);
      setMessage("Network error.");
      setIsError(true);
    }

    setLoading(false);
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-white shadow-lg rounded-xl space-y-6">
      <h2 className="text-2xl font-semibold text-gray-800 text-center">
        Add User Training
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* User Select */}
        <div className="relative">
          <label className="block mb-1 font-medium text-gray-700">User</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <User size={18} />
            </span>
            <select
              name="user_id"
              value={formData.user_id}
              onChange={handleChange}
              className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 transition"
              required
            >
              <option value="">Select User</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Training Select */}
        <div className="relative">
          <label className="block mb-1 font-medium text-gray-700">Training</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <Book size={18} />
            </span>
            <select
              name="training_id"
              value={formData.training_id}
              onChange={handleChange}
              className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 transition"
              required
            >
              <option value="">Select Training</option>
              {trainings.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date Completed */}
        <div className="relative">
          <label className="block mb-1 font-medium text-gray-700">Date Completed</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <Calendar size={18} />
            </span>
            <input
              type="date"
              name="date_completed"
              value={formData.date_completed}
              onChange={handleChange}
              className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 transition"
              required
            />
          </div>
        </div>

        {/* Attachment */}
        <div className="relative">
          <label className="block mb-1 font-medium text-gray-700">Attachment</label>
          <div className="relative flex items-center gap-2 border border-gray-300 rounded-lg px-3 py-2">
            <Paperclip size={18} className="text-gray-400" />
            <input
              type="file"
              name="attachment"
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              onChange={handleChange}
              className="w-full text-sm text-gray-600"
            />
          </div>
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition"
        >
          {loading ? "Adding..." : "Add Training"}
        </Button>
      </form>

      {message && (
        <p
          className={`text-center font-medium ${
            isError ? "text-red-600" : "text-green-600"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
