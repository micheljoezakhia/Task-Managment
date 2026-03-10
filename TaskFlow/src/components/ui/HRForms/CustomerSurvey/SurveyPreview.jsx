import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { toast } from "sonner";

/**
 * Professional Survey Component
 * 
 * Can be used in two modes:
 * 1. Preview mode (previewMode=true) - Just shows the design, no submission
 * 2. Live mode (previewMode=false) - Full survey with submission
 */
export default function SurveyPreview({ 
  customerName = "John Doe",
  onSubmit = null,
  previewMode = false,
  initialRatings = {},
  initialNotes = ""
}) {
  const [ratings, setRatings] = useState(initialRatings);
  const [notes, setNotes] = useState(initialNotes);
  const [submitting, setSubmitting] = useState(false);

  const criteria = [
    { key: "time", label: "Service Completion Time" },
    { key: "quality", label: "Quality of Work" },
    { key: "niceness", label: "Friendliness & Professionalism" },
    { key: "cleanliness", label: "Worksite Cleanliness" }
  ];

  const handleSubmit = async () => {
    // Validate ratings
    for (const c of criteria) {
      if (!ratings[c.key] || ratings[c.key] < 1 || ratings[c.key] > 5) {
        toast.error("Please rate all criteria from 1 to 5");
        return;
      }
    }

    if (previewMode) {
      toast.info("Preview mode - survey submissions are disabled");
      return;
    }

    if (onSubmit) {
      setSubmitting(true);
      try {
        await onSubmit({ ratings, notes });
        toast.success("Survey submitted successfully!");
      } catch (err) {
        toast.error(err?.message || "Failed to submit survey. Please try again.");
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Logo and Header */}
        <div className="bg-white rounded-lg shadow-sm p-8 mb-6">
          <div className="flex items-center justify-between mb-6">
            <img
              src="/images/logo.png"
              alt="Green Essence Logo"
              className="h-12 w-auto object-contain"
            />
            {previewMode && (
              <span className="text-xs font-medium text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                Preview Mode
              </span>
            )}
          </div>
          
          <div className="border-t pt-6">
            <h1 className="text-2xl font-semibold text-gray-900 mb-2">
              Customer Satisfaction Survey
            </h1>
            <p className="text-gray-600">
              {customerName}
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
            {criteria.map((c) => (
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