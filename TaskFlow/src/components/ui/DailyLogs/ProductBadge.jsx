import React from "react";
import { Button } from "../shadcn_components/button";
import { Badge } from "../shadcn_components/badge";
import { PackageOpen, Plus, X } from "lucide-react";


export default function ProductBadge({ product, onAttach, onDetach, canEdit }) {
if (!product) {
return (
<Button variant="outline" size="sm" className="h-8 gap-1" onClick={onAttach}>
<Plus className="h-4 w-4" /> Attach product/serial
</Button>
);
}


return (
<div className="inline-flex items-center gap-2">
<Badge variant="secondary" className="px-2 py-1">
<span className="inline-flex items-center gap-1">
<PackageOpen className="h-4 w-4" />
<span className="font-medium">{product.name}</span>
<span className="text-muted-foreground">SN: {product.serial}</span>
</span>
</Badge>
{canEdit && (
<Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDetach} title="Detach">
<X className="h-4 w-4" />
</Button>
)}
</div>
);
}