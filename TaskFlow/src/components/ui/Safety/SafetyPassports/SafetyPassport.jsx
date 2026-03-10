import React, { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { 
  Loader2, 
  Shield, 
  Calendar, 
  User, 
  CheckCircle2, 
  BookOpen,
  AlertCircle,
  Phone,
  ArrowLeft
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/shadcn_components/button";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function SafetyPassport() {
  const { userId } = useParams(); // userId comes from URL
  const navigate = useNavigate();
  const [passport, setPassport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

useEffect(() => {
  const fetchPassport = async () => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${BASE_URL}/get_passport.php?user_id=${userId}`);
      const data = await res.json();

      if (data.error) {
        setError(data.error);
        setPassport(null);
      } else {
        setPassport(data);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to fetch passport.");
    } finally {
      setLoading(false);
    }
  };

  if (userId) fetchPassport();
}, [userId]);



  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Back Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => window.history.back()}
          className="mb-4 sm:mb-6 hover:bg-gray-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Passports
        </Button>

        {loading ? (
          <div className="p-6 bg-white shadow rounded-lg text-center">
            <Loader2 className="animate-spin mx-auto mb-2 text-gray-600" size={24} />
            <p className="text-gray-600">Loading passport...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-white shadow rounded-lg">
            <div className="flex items-center gap-2 text-red-600">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          </div>
        ) : (
          <div className="p-6 bg-white shadow-lg rounded-lg space-y-6">
            {/* Header */}
            <div className="flex items-center gap-2">
              <Shield className="text-gray-700" size={24} />
              <h2 className="text-xl font-semibold text-gray-900">Safety Passport</h2>
            </div>
            <p className="text-sm text-gray-500">
              Passport for <span className="font-medium text-gray-900">{passport.username}</span>
            </p>

            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Shield className="text-gray-500" size={16} />
                  <div>
                    <p className="text-sm text-gray-500">Type</p>
                    <p className="font-medium text-gray-900">{passport.passport_type}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Calendar className="text-gray-500" size={16} />
                  <div>
                    <p className="text-sm text-gray-500">Issued</p>
                    <p className="font-medium text-gray-900">{passport.issue_date}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Calendar className="text-gray-500" size={16} />
                  <div>
                    <p className="text-sm text-gray-500">Expiry</p>
                    <p className="font-medium text-gray-900">{passport.expiry_date}</p>
                  </div>
                </div>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <User className="text-gray-500" size={16} />
                  <div>
                    <p className="text-sm text-gray-500">Authorized By</p>
                    <p className="font-medium text-gray-900">{passport.authorized_by}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-500 rounded-full flex-shrink-0"></div>
                  <div>
                    <p className="text-sm text-gray-500">Blood Type</p>
                    <p className="font-medium text-gray-900">{passport.blood_type}</p>
                  </div>
                </div>

                {/* Emergency Contact */}
                <div className="flex items-center gap-2">
                  <Phone className="text-gray-500" size={16} />
                  <div>
                    <p className="text-sm text-gray-500">Emergency Contact</p>
                    <p className="font-medium text-gray-900">{passport.emergency_contact}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Authorizations */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="text-gray-700" size={20} />
                <h3 className="font-semibold text-gray-900">Authorizations</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                {Object.keys(passport)
                  .filter(key =>
                    [
                      "electrical_works", "loto", "vat",
                      "work_at_height", "confined_space",
                      "lifting_ops", "traffic_ops"
                    ].includes(key) && passport[key]
                  )
                  .map((auth) => (
                    <div key={auth} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="text-green-600" size={14} />
                      <span className="text-gray-700">
                        {auth.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                      </span>
                    </div>
                  ))}
              </div>
              
              {Object.keys(passport)
                .filter(key =>
                  [
                    "electrical_works", "loto", "vat",
                    "work_at_height", "confined_space",
                    "lifting_ops", "traffic_ops"
                  ].includes(key) && passport[key]
                ).length === 0 && (
                <p className="text-gray-500 text-sm">No authorizations available.</p>
              )}
            </div>

            {/* Trainings */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="text-gray-700" size={20} />
                <h3 className="font-semibold text-gray-900">Trainings</h3>
              </div>
              
              {passport.trainings.length > 0 ? (
                <div className="space-y-2">
                  {passport.trainings.map(t => (
                    <button
                      key={t.id}
                      onClick={() =>
                        navigate("/safety/trainings", { state: { highlightId: t.id } })
                      }
                      className="flex items-start gap-2 text-sm w-full text-left hover:bg-blue-50 p-2 rounded transition"
                    >
                      <div>
                        <p className="font-medium text-gray-900">{t.name}</p>
                        <p className="text-gray-500">
                          {t.date_completed ? `Completed: ${t.date_completed}` : "Not Completed"}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">No trainings completed yet.</p>
              )}
            </div>

            {/* HSE Commitments */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Shield className="text-gray-700" size={20} />
                <h3 className="font-semibold text-gray-900">HSE Commitments</h3>
              </div>
              <ul className="list-disc list-inside text-gray-700 text-sm space-y-1">
                <li>I have received and understood Green Essence's HSE Policy and TotalEnergies 12 Golden Rules.</li>
                <li>I am trained and authorized only for the tasks listed above.</li>
                <li>I will use Stop Cards to intervene when unsafe acts/conditions are observed.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}