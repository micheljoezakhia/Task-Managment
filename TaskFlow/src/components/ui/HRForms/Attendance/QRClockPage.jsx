import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { QrCode, Clock, MapPin, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/shadcn_components/button";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function QRClockPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  
  const locationHash = searchParams.get('loc');
  
  useEffect(() => {
    // Redirect to login if not authenticated
    if (auth.isLoggedIn === false) {
      sessionStorage.setItem('qr_redirect', window.location.href);
      navigate('/login');
      return;
    }
    
    // Process QR clock if logged in
    if (auth.isLoggedIn && locationHash && !result) {
      handleQRClock();
    }
  }, [auth.isLoggedIn, locationHash]);
  
  const handleQRClock = async () => {
    if (!locationHash) {
      toast.error('Invalid QR code');
      return;
    }
    
    setProcessing(true);
    
    try {
      const res = await fetch(`${BASE_URL}/qr_clock.php`, {
        method: 'POST',
        headers: {
          ...auth.authHeaders,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          location_hash: locationHash
        })
      });
      
      const data = await res.json();
      
      if (data.success) {
        setResult({
          success: true,
          action: data.action,
          message: data.message,
          location: data.location
        });
        
        toast.success(data.message);
        
        // Redirect to home after 3 seconds
        setTimeout(() => {
          navigate('/');
        }, 3000);
      } else {
        setResult({
          success: false,
          message: data.message
        });
        toast.error(data.message);
      }
    } catch (err) {
      console.error('QR clock error:', err);
      setResult({
        success: false,
        message: 'Failed to process attendance'
      });
      toast.error('Failed to process attendance');
    } finally {
      setProcessing(false);
    }
  };
  
  if (auth.isLoggedIn === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8">
        {processing ? (
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="rounded-full bg-blue-100 p-4">
                <Loader2 className="h-12 w-12 text-blue-600 animate-spin" />
              </div>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Processing...</h2>
            <p className="text-gray-600">Please wait while we process your attendance</p>
          </div>
        ) : result ? (
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className={`rounded-full p-4 ${result.success ? 'bg-green-100' : 'bg-red-100'}`}>
                {result.success ? (
                  <Clock className="h-12 w-12 text-green-600" />
                ) : (
                  <QrCode className="h-12 w-12 text-red-600" />
                )}
              </div>
            </div>
            
            <h2 className="text-2xl font-bold text-gray-900">
              {result.success ? (
                result.action === 'clock_in' ? 'Clocked In!' : 'Clocked Out!'
              ) : (
                'Error'
              )}
            </h2>
            
            {result.location && (
              <div className="flex items-center justify-center gap-2 text-gray-600">
                <MapPin className="h-4 w-4" />
                <span>{result.location}</span>
              </div>
            )}
            
            <p className="text-gray-600">{result.message}</p>
            
            {result.success && (
              <p className="text-sm text-gray-500">Redirecting to home...</p>
            )}
            
            {!result.success && (
              <Button onClick={() => navigate('/')} className="mt-4">
                Go to Home
              </Button>
            )}
          </div>
        ) : (
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="rounded-full bg-gray-100 p-4">
                <QrCode className="h-12 w-12 text-gray-400" />
              </div>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Invalid QR Code</h2>
            <p className="text-gray-600">Please scan a valid attendance QR code</p>
            <Button onClick={() => navigate('/')} variant="outline">
              Go to Home
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}