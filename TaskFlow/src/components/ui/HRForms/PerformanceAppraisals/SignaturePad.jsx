import SignatureCanvas from "react-signature-canvas";
import { Button } from "@/components/ui/shadcn_components/button";
import { useRef, useState } from "react";
import { X } from "lucide-react";

export default function SignaturePad({ 
  onSave, 
  disabled, 
  initialSignature = null,
  label = "Signature"
}) {
  const sigRef = useRef(null);
  const [savedSignature, setSavedSignature] = useState(initialSignature);

  const handleSave = () => {
    if (!sigRef.current || sigRef.current.isEmpty()) return;
    const dataUrl = sigRef.current.toDataURL("image/png");
    setSavedSignature(dataUrl);
    onSave(dataUrl);
  };

  const handleClear = () => {
    if (sigRef.current) {
      sigRef.current.clear();
    }
  };

  const handleRemove = () => {
    setSavedSignature(null);
    onSave(null);
    if (sigRef.current) {
      sigRef.current.clear();
    }
  };

  if (savedSignature) {
    return (
      <div className="border rounded-md p-3 bg-white">
        <div className="text-xs text-gray-500 mb-2">{label}</div>
        <div className="relative border rounded-md bg-gray-50 p-2">
          <img 
            src={savedSignature} 
            alt="Signature" 
            className="max-h-24 mx-auto"
          />
          {!disabled && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute top-1 right-1 h-6 w-6 p-0"
              onClick={handleRemove}
              title="Remove signature"
            >
              <X size={14} />
            </Button>
          )}
        </div>
        {!disabled && (
          <p className="text-xs text-gray-500 mt-2">
            Click X to re-sign
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="border rounded-md p-3 bg-white">
      <div className="text-xs text-gray-500 mb-2">{label}</div>
      <div className="border rounded-md bg-gray-50">
        <SignatureCanvas
          ref={sigRef}
          canvasProps={{
            className: "w-full h-32 rounded-md cursor-crosshair",
          }}
          disabled={disabled}
        />
      </div>

      <div className="flex gap-2 mt-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleClear}
          disabled={disabled}
        >
          Clear
        </Button>

        <Button 
          size="sm" 
          onClick={handleSave} 
          disabled={disabled}
        >
          Save Signature
        </Button>
      </div>
      
      <p className="text-xs text-gray-500 mt-2">
        Sign above and click "Save Signature"
      </p>
    </div>
  );
}