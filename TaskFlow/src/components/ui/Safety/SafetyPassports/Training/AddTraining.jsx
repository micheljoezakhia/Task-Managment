import React, { useState } from "react";
import { Button } from "@/components/ui/shadcn_components/button";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AddTraining({ onTrainingAdded }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const res = await fetch(`${BASE_URL}/add_training.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = await res.json();

      if (data.success) {
        setMessage("Training added successfully!");
        setName("");
        setDescription("");
        if (onTrainingAdded) onTrainingAdded();
      } else {
        setMessage(data.error || "Failed to add training.");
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
    <div className="bg-white shadow-md rounded-xl p-6 max-w-md mx-auto space-y-4">
      <h3 className="text-xl font-semibold text-gray-800">Add New Training</h3>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1 font-medium text-gray-700">
            Training Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition"
            placeholder="Enter training name"
            required
          />
        </div>

        <div>
          <label className="block mb-1 font-medium text-gray-700">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-gray-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition"
            placeholder="Enter description (optional)"
            rows={3}
          />
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full py-3 text-white bg-blue-600 hover:bg-blue-700 transition rounded-lg"
        >
          {loading ? "Adding..." : "Add Training"}
        </Button>
      </form>

      {message && (
        <p
          className={`text-sm mt-2 ${
            isError ? "text-red-600" : "text-green-600"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
