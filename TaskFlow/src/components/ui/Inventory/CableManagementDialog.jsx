import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Label } from "@/components/ui/shadcn_components/label";
import { Badge } from "@/components/ui/shadcn_components/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/shadcn_components/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";
import { 
  AlertCircle, 
  CheckCircle2, 
  Plus, 
  Trash2, 
  Edit2,
  RefreshCw,
  Cable as CableIcon,
  ChevronsUpDown,
  Check,
  Package,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

/**
 * Cable Management Page
 * 
 * Full-page interface for warehouse staff to:
 * - View all cables and their pieces
 * - Add/edit/delete pieces
 * - Reconcile quantities (Products.quantity = SUM(pieces))
 */
export default function CableManagementPage() {
  const [cables, setCables] = useState([]);
  const [selectedCableId, setSelectedCableId] = useState(null);
  const [pieces, setPieces] = useState([]);
  const [productInfo, setProductInfo] = useState(null);
  const [totals, setTotals] = useState(null);
  const [isReconciled, setIsReconciled] = useState(true);
  
  const [loading, setLoading] = useState(false);
  const [editingPieceId, setEditingPieceId] = useState(null);
  const [editLength, setEditLength] = useState("");
  const [newPieceLength, setNewPieceLength] = useState("");
  const [comboboxOpen, setComboboxOpen] = useState(false);
  
  const visiblePieces = pieces.filter((p) => {
    const s = String(p.status || "").toUpperCase();
    return Number(p.length_m) > 0 && (s === "IN_STOCK" || s === "RESERVED");
  });

  // Fetch all cables
  const fetchCables = async () => {
    try {
      const res = await fetch(`${BASE_URL}/get_cables.php`, {
        credentials: "include",
      });
      const data = await res.json();
      
      if (!data.success) throw new Error(data.error);
      
      setCables(data.cables || []);
    } catch (error) {
      toast.error("Failed to load cables: " + error.message);
    }
  };

  // Fetch pieces for selected cable
  const fetchPieces = async (cableId) => {
    setLoading(true);
    try {
      const res = await fetch(
        `${BASE_URL}/get_cable_management.php?product_id=${cableId}`,
        { credentials: "include" }
      );
      const data = await res.json();
      
      if (!data.success) throw new Error(data.error);
      
      setPieces(data.pieces || []);
      setProductInfo(data.product);
      setTotals(data.totals);
      setIsReconciled(data.is_reconciled);
    } catch (error) {
      toast.error("Failed to load pieces: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Add piece
  const addPiece = async () => {
    const length = parseFloat(newPieceLength);
    
    if (isNaN(length) || length <= 0) {
      return toast.error("Please enter a valid length > 0");
    }
    
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/manage_cable_pieces.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "add_piece",
          product_id: selectedCableId,
          length_m: length,
        }),
      });
      
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      
      toast.success("Piece added successfully");
      setNewPieceLength("");
      await fetchPieces(selectedCableId);
      await fetchCables(); // Refresh cable list
    } catch (error) {
      toast.error("Failed to add piece: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Update piece
  const updatePiece = async (pieceId) => {
    const length = parseFloat(editLength);
    
    if (isNaN(length) || length < 0) {
      return toast.error("Please enter a valid length >= 0");
    }
    
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/manage_cable_pieces.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "update_piece",
          product_id: selectedCableId,
          piece_id: pieceId,
          length_m: length,
        }),
      });
      
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      
      toast.success("Piece updated successfully");
      setEditingPieceId(null);
      setEditLength("");
      await fetchPieces(selectedCableId);
      await fetchCables();
    } catch (error) {
      toast.error("Failed to update piece: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Delete piece
  const deletePiece = async (pieceId) => {
    if (!confirm("Delete this piece? This cannot be undone.")) return;
    
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/manage_cable_pieces.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "delete_piece",
          product_id: selectedCableId,
          piece_id: pieceId,
        }),
      });
      
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      
      toast.success("Piece deleted successfully");
      await fetchPieces(selectedCableId);
      await fetchCables();
    } catch (error) {
      toast.error("Failed to delete piece: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Reconcile
  const reconcile = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/manage_cable_pieces.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "reconcile",
          product_id: selectedCableId,
        }),
      });
      
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      
      toast.success("Quantity reconciled: " + data.new_quantity.toFixed(2) + "m");
      await fetchPieces(selectedCableId);
      await fetchCables();
    } catch (error) {
      toast.error("Failed to reconcile: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Load cables on mount
  useEffect(() => {
    fetchCables();
  }, []);

useEffect(() => {
  if (!selectedCableId) {
    setPieces([]);
    setProductInfo(null);
    setTotals(null);
    return;
  }

  const cable = cables.find(c => c.id === selectedCableId);
  if (!cable) return;

  if (cable.brand === "Cables") {
    setPieces([]);
    setProductInfo(cable);
    setTotals(null);
    setIsReconciled(true);
    return;
  }

  // ✅ CableCuts → fetch pieces
  fetchPieces(selectedCableId);
}, [selectedCableId, cables]);


  return (
    <div className="space-y-6 p-6">
      {/* HEADER */}
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Cable Management</h1>
        <p className="text-sm text-muted-foreground">
          Manage cable pieces and reconcile inventory quantities
        </p>
      </div>

      {/* CABLE SELECTOR */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={comboboxOpen}
                className="w-full sm:w-[400px] justify-between gap-2"
              >
                <span className="truncate">
                  {selectedCableId
                    ? cables.find((c) => c.id === selectedCableId)?.name
                    : "Select cable product..."}
                </span>
                <ChevronsUpDown className="h-4 w-4 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[400px] p-0">
              <Command>
                <CommandInput placeholder="Search cables..." />
                <CommandList>
                  <CommandEmpty>No cables found.</CommandEmpty>
                  <CommandGroup>
                    {cables.map((cable) => (
                      <CommandItem
                        key={cable.id}
                        value={`${cable.name}`}
                        onSelect={() => {
                          setSelectedCableId(cable.id);
                          setComboboxOpen(false);
                        }}
                      >
                        {cable.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* METRICS DASHBOARD */}
      {productInfo && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Package className="w-4 h-4" />
              <span className="text-xs font-medium uppercase">Product Quantity</span>
            </div>
            <div className="text-2xl font-semibold">{(productInfo?.quantity ?? 0).toFixed(2)}m</div>
          </div>

          <div className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
            <div className="flex items-center gap-2 text-green-600 mb-2">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-xs font-medium uppercase">In Stock</span>
            </div>
            <div className="text-2xl font-semibold">{(totals?.in_stock ?? 0).toFixed(2)}m</div>
          </div>

          <div className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
            <div className="flex items-center gap-2 text-blue-600 mb-2">
              <CableIcon className="w-4 h-4" />
              <span className="text-xs font-medium uppercase">Reserved</span>
            </div>
            <div className="text-2xl font-semibold">{(totals?.reserved ?? 0).toFixed(2)}m</div>
          </div>

          <div className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
            <div className="flex items-center gap-2 mb-2">
                Total Pieces
            </div>
            <div className="text-2xl font-semibold">{visiblePieces.length}</div>
          </div>
        </div>
      )}

      {/* RECONCILIATION WARNING */}
      {productInfo && !isReconciled && (
        <div className="border border-amber-500/50 rounded-lg p-4 bg-amber-50/50">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-amber-900">Quantity Mismatch Detected</p>
              <p className="text-xs text-muted-foreground mt-1">
                Product quantity doesn't match sum of pieces. Click reconcile to sync.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={reconcile}
                disabled={loading}
                className="gap-2 mt-3"
              >
                <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
                Auto-Reconcile to {(totals?.in_stock ?? 0).toFixed(2)}m
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PIECES TABLE */}
      {selectedCableId && (
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[60vh] md:max-h-[70vh]">
            <div className="min-w-full divide-y">
              {/* Table Header */}
              <div className="bg-muted/50 px-6 py-3 border-b">
                <div className="grid grid-cols-12 gap-4 text-xs font-medium uppercase text-muted-foreground">
                  <div className="col-span-3">Length</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-4">Order</div>
                  <div className="col-span-3 text-right">Actions</div>
                </div>
              </div>

              {/* Table Body */}
              {loading && (
                <div className="p-12 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <RefreshCw className="w-6 h-6 text-muted-foreground animate-spin" />
                    <span className="text-sm text-muted-foreground">
                      Loading pieces...
                    </span>
                  </div>
                </div>
              )}

              {!loading && productInfo?.brand === "Cables" && (
                <div className="p-12 text-center border rounded-lg bg-amber-50">
                  <div className="flex flex-col items-center gap-3">
                    <AlertTriangle className="w-10 h-10 text-amber-600" />
                    <div>
                      <p className="text-sm font-medium text-amber-900">
                        This cable has not been cut yet
                      </p>
                      <p className="text-xs text-amber-800 mt-1">
                        Add the first piece below to convert it into CableCuts.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!loading && productInfo?.brand === "CableCuts" && visiblePieces.length === 0 && (
                <div className="p-12 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <CableIcon className="w-10 h-10 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">No pieces found</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Add your first piece below to get started
                      </p>
                    </div>
                  </div>
                </div>
              )}
              {!loading && visiblePieces.map((piece) => (
                <div
                  key={piece.id}
                  className="px-6 py-4 hover:bg-muted/50 transition-colors border-b last:border-b-0"
                >
                  {editingPieceId === piece.id ? (
                    <div className="flex items-center gap-3">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editLength}
                        onChange={(e) => setEditLength(e.target.value)}
                        className="w-32"
                        placeholder="Length (m)"
                      />
                      <Button
                        size="sm"
                        onClick={() => updatePiece(piece.id)}
                        disabled={loading}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingPieceId(null);
                          setEditLength("");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-12 gap-4 items-center">
                      <div className="col-span-3">
                        <span className="text-lg font-semibold font-mono">
                          {piece.length_m.toFixed(2)}m
                        </span>
                      </div>

                      <div className="col-span-2">
                        <Badge
                          variant={
                            piece.status === 'IN_STOCK'
                              ? 'secondary'
                              : piece.status === 'RESERVED'
                              ? 'outline'
                              : 'secondary'
                          }
                          className={
                            piece.status === 'IN_STOCK'
                              ? 'bg-green-100 text-green-800'
                              : piece.status === 'RESERVED'
                              ? 'bg-blue-100 text-blue-800 border-blue-200'
                              : ''
                          }
                        >
                          {piece.status}
                        </Badge>
                      </div>

                      <div className="col-span-4">
                        {piece.order_reference && (
                          <span className="text-sm text-muted-foreground">
                            {piece.order_reference}
                          </span>
                        )}
                      </div>

                      <div className="col-span-3 flex items-center gap-2 justify-end">
                        {piece.status === 'IN_STOCK' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingPieceId(piece.id);
                                setEditLength(String(piece.length_m));
                              }}
                              disabled={loading}
                              className="gap-2"
                            >
                              <Edit2 className="h-4 w-4" />
                              Edit
                            </Button>
                            
                            {piece.can_delete && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 gap-2"
                                onClick={() => deletePiece(piece.id)}
                                disabled={loading}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ADD NEW PIECE */}
      {selectedCableId && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Input
              type="number"
              step="0.01"
              min="0.01"
              value={newPieceLength}
              onChange={(e) => setNewPieceLength(e.target.value)}
              placeholder="Length in meters (e.g., 3.5)"
              className="w-full sm:w-[300px]"
            />
            <Button
              onClick={addPiece}
              disabled={loading || !newPieceLength}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Piece
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}