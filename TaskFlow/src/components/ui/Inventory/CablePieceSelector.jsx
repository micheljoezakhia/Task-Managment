import { useEffect, useState, useMemo, useRef } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Checkbox } from "@/components/ui/shadcn_components/checkbox";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

export default function CablePieceSelector({
  productId,
  initialAllocations = [],
  onConfirm,
  onCancel,
}) {
  const didInitRef = useRef(false);

  const [pieces, setPieces] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [error, setError] = useState("");

  /* ----------------------------------------
     Initialize from existing allocations
  ---------------------------------------- */
  useEffect(() => {
    if (didInitRef.current) return;

    const set = new Set();
    initialAllocations.forEach((a) => {
      set.add(a.piece_id);
    });

    setSelectedIds(set);
    didInitRef.current = true;
  }, [initialAllocations]);

  /* ----------------------------------------
     Fetch available cable pieces
  ---------------------------------------- */
  useEffect(() => {
    setError("");
    fetch(`${BASE_URL}/get_cable_pieces.php?product_id=${productId}`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.success) throw new Error(d?.error || "Failed to load pieces");
        setPieces(d.pieces || []);
      })
      .catch((e) => setError(e.message));
  }, [productId]);

  /* ----------------------------------------
     Toggle piece selection
  ---------------------------------------- */
  const togglePiece = (pieceId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(pieceId)) next.delete(pieceId);
      else next.add(pieceId);
      return next;
    });
  };

  /* ----------------------------------------
     Compute total meters (derived)
  ---------------------------------------- */
  const totalMeters = useMemo(() => {
    return pieces
      .filter((p) => selectedIds.has(p.id))
      .reduce((sum, p) => sum + Number(p.length_m || 0), 0);
  }, [pieces, selectedIds]);

  /* ----------------------------------------
     Confirm payload (unchanged shape)
  ---------------------------------------- */
  const handleConfirm = () => {
    const allocations = pieces
      .filter((p) => selectedIds.has(p.id))
      .map((p) => ({
        piece_id: p.id,
        requested_m: Number(p.length_m),
      }));

    onConfirm(allocations);
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="text-sm text-red-600 border border-red-200 rounded-md p-2">
          {error}
        </div>
      )}

      {/* Pieces list */}
      <div className="space-y-2">
        {pieces.length === 0 && !error && (
          <div className="text-sm text-muted-foreground">
            No cable pieces available.
          </div>
        )}

        {pieces.map((p) => {
          const checked = selectedIds.has(p.id);

          return (
            <div
              key={p.id}
              className={`flex items-center justify-between rounded-md border p-3 transition
                ${checked ? "bg-slate-50 border-slate-300" : "bg-white"}
              `}
            >
              <div className="flex items-center gap-3">
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => togglePiece(p.id)}
                />
                <div className="text-sm font-medium">
                  Piece 
                </div>
              </div>

              <div className="text-sm text-muted-foreground font-mono">
                {Number(p.length_m).toFixed(2)} m
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className="flex items-center justify-between border-t pt-3 text-sm">
        <span className="font-medium text-muted-foreground">
          Total selected
        </span>
        <span className="font-semibold font-mono">
          {totalMeters.toFixed(2)} m
        </span>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>

        <Button
          disabled={selectedIds.size === 0}
          onClick={handleConfirm}
        >
          Confirm Pieces
        </Button>
      </div>
    </div>
  );
}
