import React, { useEffect, useState } from "react";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Button } from "@/components/ui/shadcn_components/button";
import { RefreshCcw, Check, X, PackageCheck, AlertTriangle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import ApproveReturnDialog from "./ApproveReturnDialog";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

async function jget(url) {
  const res = await fetch(url, {
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || "Request failed");
  }
  return data;
}

async function jpost(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || "Request failed");
  }
  return data;
}

export default function ReturnRequestsPage() {
  const { userId } = useAuth(); // Jean
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [approveTarget, setApproveTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await jget(`${BASE_URL}/get_pending_project_return_requests.php`);
      setRequests(data.requests || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const reject = async (id) => {
    if (!confirm("Reject this return request?")) return;
    await jpost(`${BASE_URL}/approve_project_return_request.php`, {
      request_id: id,
      approved_by: userId,
      action: "REJECT",
    });
    await load();
  };

  return (
    <div className="space-y-6 p-6">
      {/* HEADER */}
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Pending Return Requests</h1>
        <p className="text-sm text-muted-foreground">
          Review and approve product returns from projects
        </p>
      </div>

      {/* CONTROLS */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={load}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCcw size={16} className={loading ? "animate-spin" : ""} />
            Reload
          </Button>

          {requests.length > 0 && (
            <span className="ml-auto text-sm text-muted-foreground">
              {requests.length} pending {requests.length === 1 ? 'request' : 'requests'}
            </span>
          )}
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="border border-destructive/50 rounded-lg p-4 bg-destructive/10">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* TABLE */}
      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto max-h-[60vh] md:max-h-[70vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[140px]">Date</TableHead>
                <TableHead className="min-w-[180px]">Project</TableHead>
                <TableHead className="min-w-[200px]">Product</TableHead>
                <TableHead className="text-right w-[120px]">Qty</TableHead>
                <TableHead className="min-w-[170px]">Requested By</TableHead>
                <TableHead className="min-w-[200px]">Note</TableHead>
                <TableHead className="text-right w-[200px]">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                      <span className="text-sm text-muted-foreground">
                        Loading requests...
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!loading && requests.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <PackageCheck className="w-10 h-10 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">No pending return requests</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          All returns have been processed 🎉
                        </p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!loading && requests.map((r) => (
                <TableRow key={r.id} className="hover:bg-muted/50">
                  <TableCell className="whitespace-nowrap">{r.created_at}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{r.project_name}</Badge>
                  </TableCell>
                  <TableCell className="font-medium whitespace-normal break-words max-w-[240px]">
                    {r.product_name}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {r.requested_qty}
                  </TableCell>
                  <TableCell>{r.requested_by_name}</TableCell>
                  <TableCell className="max-w-[240px] truncate">
                    {r.note || <span className="text-muted-foreground">—</span>}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setApproveTarget(r)}
                        className="gap-2"
                      >
                        <Check className="h-4 w-4" />
                        Approve
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 gap-2"
                        onClick={() => reject(r.id)}
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {approveTarget && (
        <ApproveReturnDialog
          open
          request={approveTarget}
          onClose={() => setApproveTarget(null)}
          onApproved={async () => {
            setApproveTarget(null);
            await load();
          }}
        />
      )}
    </div>
  );
}