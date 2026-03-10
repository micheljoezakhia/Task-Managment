import React, { useState } from "react";
import { Card, CardContent } from "../shadcn_components/card";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import { Mail, Phone, MapPin, Building2, Edit3, Trash2, Check, X } from "lucide-react";

export default function AdminCustomerCard({ customer, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    address: customer.address,
  });

  const handleSave = () => {
    onEdit(customer, form);
    setEditing(false);
  };

  const handleCancel = () => {
    setForm({
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
    });
    setEditing(false);
  };

  return (
    <Card className="border hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        {editing ? (
          <div className="space-y-4">
            {/* Edit Mode */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Name</label>
                <Input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Customer name"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Email</label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="email@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Phone</label>
                <Input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Phone number"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Address</label>
                <Input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Address"
                />
              </div>
            </div>

            {/* Edit Actions */}
            <div className="flex gap-2 pt-2 border-t">
              <Button size="sm" onClick={handleSave} className="gap-2 flex-1">
                <Check size={16} />
                Save
              </Button>
              <Button size="sm" variant="outline" onClick={handleCancel} className="gap-2 flex-1">
                <X size={16} />
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* View Mode - Name */}
            <div className="flex items-center gap-3 pb-3 border-b">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 flex-shrink-0">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-lg font-semibold truncate flex-1">{customer.name}</h2>
            </div>

            {/* View Mode - Details */}
            <div className="space-y-2.5 text-sm">
              {customer.email && (
                <div className="flex items-start gap-2">
                  <Mail className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <span className="break-all">{customer.email}</span>
                </div>
              )}

              {customer.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span>{customer.phone}</span>
                </div>
              )}

              {customer.address && (
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <span className="line-clamp-2">{customer.address}</span>
                </div>
              )}
            </div>

            {/* View Actions */}
            <div className="flex gap-2 pt-2 border-t">
              <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="gap-2 flex-1">
                <Edit3 size={16} />
                Edit
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                onClick={() => {
                  if (confirm(`Delete customer "${customer.name}"?`)) {
                    onDelete(customer.id);
                  }
                }}
                className="gap-2 hover:bg-destructive hover:text-destructive-foreground hover:border-destructive"
              >
                <Trash2 size={16} />
                Delete
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}