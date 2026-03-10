import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { toast } from "sonner";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function SurveyPublicPage() {
  const { token } = useParams();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [survey, setSurvey] = useState(null);
  const [ratings, setRatings] = useState({});
  const [notes, setNotes] = useState("");

  /* ----------------------------------------------------
     Load survey
  ---------------------------------------------------- */
  useEffect(() => {
    async function loadSurvey() {
      try {
        const res = await fetch(
          `${BASE_URL}/CustomerSurvey/surveys_public_get.php?token=${token}`
        );
        const data = await res.json();

        if (!data.success) {
          toast.error(data.message || "Unable to load survey");
          setSurvey(null);
          return;
        }

        setSurvey(data);
        setRatings(
          data.criteria.reduce((acc, c) => {
            acc[c.key] = 0;
            return acc;
          }, {})
        );
      } catch (err) {
        toast.error(err?.message || "Network error loading survey");
        setSurvey(null);
      } finally {
        setLoading(false);
      }
    }

    loadSurvey();
  }, [token]);

  /* ----------------------------------------------------
     Submit survey
  ---------------------------------------------------- */
  async function handleSubmit() {
    for (const key in ratings) {
      if (ratings[key] < 1 || ratings[key] > 5) {
        toast.error("Please rate all criteria from 1 to 5");
        return;
      }
    }

    setSubmitting(true);

    try {
      const res = await fetch(
        `${BASE_URL}/CustomerSurvey/surveys_public_submit.php`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            time_rating: ratings.time,
            quality_rating: ratings.quality,
            niceness_rating: ratings.niceness,
            cleanliness_rating: ratings.cleanliness,
            notes,
          }),
        }
      );

      const data = await res.json();
      if (!data.success) {
        toast.error(data.message || "Failed to submit survey");
        return;
      }

      toast.success("Survey submitted successfully!");
      setSubmitted(true);
    } catch (err) {
      toast.error(err?.message || "Network error submitting survey");
    } finally {
      setSubmitting(false);
    }
  }

  /* ----------------------------------------------------
     Loading state
  ---------------------------------------------------- */
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-sm text-gray-600">Loading survey...</p>
        </div>
      </div>
    );
  }

  /* ----------------------------------------------------
     Error state (survey failed to load)
  ---------------------------------------------------- */
  if (!survey) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <Card className="max-w-md w-full shadow-sm">
          <CardContent className="p-8 text-center">
            <div className="text-red-600 mb-4">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Unable to Load Survey</h2>
            <p className="text-sm text-gray-600">This survey link may be invalid or expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ----------------------------------------------------
     Success state
  ---------------------------------------------------- */
  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <Card className="max-w-md w-full shadow-sm">
          <CardContent className="p-8 text-center">
            <div className="text-green-600 mb-4">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Thank You!</h2>
            <p className="text-sm text-gray-600">
              Your feedback has been submitted successfully.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ----------------------------------------------------
     Survey form
  ---------------------------------------------------- */
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Logo and Header */}
        <div className="bg-white rounded-lg shadow-sm p-8 mb-6">
          <img
            src="/images/logo.png"
            alt="Green Essence Logo"
            className="h-12 w-auto object-contain mb-6"
          />
          
          <div className="border-t pt-6">
            <h1 className="text-2xl font-semibold text-gray-900 mb-2">
              Customer Satisfaction Survey
            </h1>
            <p className="text-gray-600">
              {survey.customer_name}
            </p>
          </div>
        </div>

        {/* Survey Form */}
        <Card className="shadow-sm">
          <CardHeader className="border-b bg-white">
            <CardTitle className="text-lg font-medium text-gray-900">
              Please rate your experience
            </CardTitle>
          </CardHeader>

          <CardContent className="p-8 space-y-8 bg-white">
            {/* Rating criteria */}
            {survey.criteria.map((c) => (
              <div key={c.key}>
                <label className="block text-sm font-medium text-gray-900 mb-3">
                  {c.label}
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Button
                      key={n}
                      type="button"
                      variant={ratings[c.key] === n ? "default" : "outline"}
                      onClick={() => setRatings((r) => ({ ...r, [c.key]: n }))}
                      className="flex-1 h-12 text-base font-medium"
                    >
                      {n}
                    </Button>
                  ))}
                </div>
                <div className="flex justify-between mt-2 text-xs text-gray-500">
                  <span>Poor</span>
                  <span>Excellent</span>
                </div>
              </div>
            ))}

            {/* Divider */}
            <div className="border-t pt-8"></div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-3">
                Additional Feedback (Optional)
              </label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share any additional comments..."
                rows={4}
                className="resize-none text-sm"
              />
            </div>

            {/* Submit button */}
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full h-12 text-base font-medium"
              size="lg"
            >
              {submitting ? "Submitting..." : "Submit Feedback"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}