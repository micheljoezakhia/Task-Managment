import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Full authorization lists
const AUTHORIZATIONS = {
  Electrical: [
    "electrical_works",          // Electrical Works Authorization Low/High Voltage
    "loto",                      // Lock-Out / Tag-Out & Isolation Authorization
    "vat",                       // Voltage Absence Test Certification
    "ppe_electrical",            // Use of PPE for Electrical Work
    "work_at_height",            // Work at Height Authorization
    "hot_work",                  // Hot Work Authorization
    "driving_operating",         // Driving / Operating Authorization
    "confined_space",            // Confined Space Authorization
  ],
  Mechanical: [
    "loto",                      
    "work_at_height",           
    "hot_work",                  
    "lifting_ops",               
    "confined_space",           
    "ppe_mechanical",            
    "driving_operating",     
  ],
};

export default function CreatePassport() {
  const { username, userId, isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [formData, setFormData] = useState({
    user_id: "",
    passport_type: "Electrical",
    issue_date: "",
    expiry_date: "",
    blood_type: "",
    emergency_contact: "",
    authorizations: {},
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Fetch users
  useEffect(() => {
    fetch(`${BASE_URL}/get_users.php`)
      .then((res) => res.json())
      .then((data) => {
        setUsers(Array.isArray(data.users) ? data.users : []);
      })
      .catch(console.error);
  }, []);

  // Update authorizations when passport type changes
  useEffect(() => {
    const authKeys = AUTHORIZATIONS[formData.passport_type] || [];
    const authState = {};
    authKeys.forEach((key) => (authState[key] = 0));
    setFormData((prev) => ({ ...prev, authorizations: authState }));
  }, [formData.passport_type]);

  const handleChange = (e) => {
    const { name, value, checked } = e.target;
    if (name.startsWith("auth_")) {
      const key = name.replace("auth_", "");
      setFormData((prev) => ({
        ...prev,
        authorizations: { ...prev.authorizations, [key]: checked ? 1 : 0 },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const payload = {
      user_id: formData.user_id,
      passport_type: formData.passport_type,
      issue_date: formData.issue_date,
      expiry_date: formData.expiry_date,
      authorized_by: username,
      blood_type: formData.blood_type,
      emergency_contact: formData.emergency_contact,
      ...formData.authorizations,
    };

    try {
      const res = await fetch(`${BASE_URL}/create_passport.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setMessage("Passport created successfully!");
        setFormData({
          user_id: "",
          passport_type: "Electrical",
          issue_date: "",
          expiry_date: "",
          blood_type: "",
          emergency_contact: "",
          authorizations: {},
        });
      } else {
        setMessage(data.error || "Something went wrong.");
      }
    } catch (err) {
      setMessage("Network error.");
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div className="max-w-xl mx-auto p-4 bg-white shadow rounded">
      <h2 className="text-xl font-bold mb-4">Create Safety Passport</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Passport Type */}
        <div>
          <label className="block mb-1 font-medium">Passport Type</label>
          <select
            name="passport_type"
            value={formData.passport_type}
            onChange={handleChange}
            className="w-full border rounded p-2"
            required
          >
            <option value="Electrical">Electrical</option>
            <option value="Mechanical">Mechanical</option>
          </select>
        </div>

        {/* User Select */}
        
        <div>
          <label className="block mb-1 font-medium">User</label>
          <select
            name="user_id"
            value={formData.user_id}
            onChange={handleChange}
            className="w-full border rounded p-2"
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

        {/* Issue / Expiry Dates */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block mb-1 font-medium">Issue Date</label>
            <input
              type="date"
              name="issue_date"
              value={formData.issue_date}
              onChange={handleChange}
              className="w-full border rounded p-2"
              required
            />
          </div>
          <div>
            <label className="block mb-1 font-medium">Expiry Date</label>
            <input
              type="date"
              name="expiry_date"
              value={formData.expiry_date}
              onChange={handleChange}
              className="w-full border rounded p-2"
              required
            />
          </div>
        </div>

        {/* Authorized By */}
        <div>
          <label className="block mb-1 font-medium">Authorized By</label>
          <p className="p-2 border rounded bg-gray-100">{username}</p>
        </div>

        {/* Blood Type */}
        <div>
          <label className="block mb-1 font-medium">Blood Type</label>
          <select
            name="blood_type"
            value={formData.blood_type}
            onChange={handleChange}
            className="w-full border rounded p-2"
            required
          >
            <option value="">Select Blood Type</option>
            <option value="A+">A+</option>
            <option value="A-">A-</option>
            <option value="B+">B+</option>
            <option value="B-">B-</option>
            <option value="AB+">AB+</option>
            <option value="AB-">AB-</option>
            <option value="O+">O+</option>
            <option value="O-">O-</option>
          </select>
        </div>

        {/* Emergency Contact */}
        <div>
          <label className="block mb-1 font-medium">Emergency Contact</label>
          <input
            type="text"
            name="emergency_contact"
            value={formData.emergency_contact}
            onChange={handleChange}
            placeholder="Enter emergency contact"
            className="w-full border rounded p-2"
            required
          />
        </div>

        {/* Authorizations */}
        <div>
          <label className="block mb-2 font-medium">Authorizations</label>
          <div className="grid grid-cols-2 gap-2">
            {Object.keys(formData.authorizations).map((key) => (
              <label key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name={`auth_${key}`}
                  checked={formData.authorizations[key] === 1}
                  onChange={handleChange}
                  className="w-4 h-4"
                />
                {key
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (l) => l.toUpperCase())}
              </label>
            ))}
          </div>
        </div>

        <Button type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create Passport"}
        </Button>
      </form>

      {message && <p className="mt-4 text-center">{message}</p>}
    </div>
  );
}
