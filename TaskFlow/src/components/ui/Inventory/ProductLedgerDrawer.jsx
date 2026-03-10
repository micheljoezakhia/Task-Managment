import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Table, TableHeader, TableRow, TableHead, TableBody, TableCell
} from "@/components/ui/shadcn_components/table";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

export default function ProductLedgerDrawer({ product, open, onClose, authHeaders }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !product) return;

    setLoading(true);
    fetch(`${BASE_URL}/get_product_ledger.php?product_id=${product.id}`, {
      credentials: "include",
      headers: authHeaders,
    })
      .then(r => r.json())
      .then(d => setRows(d.movements || []))
      .finally(() => setLoading(false));
  }, [open, product, authHeaders]);

  if (!open || !product) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-[520px] bg-white border-l shadow-xl z-50 p-4 overflow-y-auto">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="font-semibold text-lg">{product.name}</h2>
          <p className="text-sm text-muted-foreground">
            Q: {product.quantity} · P: {product.provisional}
          </p>
        </div>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Ref</TableHead>
            <TableHead className="text-right">Δ Qty</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading && (
            <TableRow>
              <TableCell colSpan={4} className="text-center">Loading…</TableCell>
            </TableRow>
          )}

          {!loading && rows.map((r, i) => (
            <TableRow key={i}>
              <TableCell>{r.created_at}</TableCell>
              <TableCell>
                <Badge>{r.movement_type}</Badge>
              </TableCell>
              <TableCell>
                {r.project_name || r.distribution_desc || "-"}
              </TableCell>
              <TableCell className="text-right font-semibold">
                {r.delta > 0 ? `+${r.delta}` : r.delta}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
