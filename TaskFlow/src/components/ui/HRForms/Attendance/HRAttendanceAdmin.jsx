import { useEffect, useState } from "react";
import { ArrowLeft, Clock, FileText, QrCode } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/shadcn_components/tabs";
import { useAuth } from "@/hooks/useAuth";
import QRLocationsTab from "./QRLocationsTab";
import AttendanceRecordsTab from "./AttendanceRecordsTab";

export default function HRAttendanceAdmin() {
  const auth = useAuth();

  const allowedUserIds = [41, 38, 112, 115, 117];
  const canAccessAttendance = auth.isAdmin || allowedUserIds.includes(Number(auth.userId));

  if (!canAccessAttendance) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Clock className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <p className="text-gray-600 text-lg">Access Restricted</p>
          <p className="text-gray-500 text-sm mt-2">You don't have permission to view this page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Button variant="ghost" size="sm" onClick={() => window.history.back()} className="mb-6 hover:bg-gray-100">
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to HR Forms
        </Button>

        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <div className="flex items-start gap-4 mb-6">
            <div className="rounded-lg bg-slate-50 p-3">
              <Clock className="h-8 w-8 text-slate-700" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Attendance Management</h1>
              <p className="text-gray-600">View attendance records and manage QR check-in locations.</p>
            </div>
          </div>

          <Tabs defaultValue="records" className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="records">
                <FileText className="h-4 w-4 mr-2" />
                Attendance Records
              </TabsTrigger>
              <TabsTrigger value="locations">
                <QrCode className="h-4 w-4 mr-2" />
                QR Locations
              </TabsTrigger>
            </TabsList>

            <TabsContent value="records" className="space-y-6 mt-6">
              <AttendanceRecordsTab />
            </TabsContent>

            <TabsContent value="locations" className="space-y-6 mt-6">
              <QRLocationsTab />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}