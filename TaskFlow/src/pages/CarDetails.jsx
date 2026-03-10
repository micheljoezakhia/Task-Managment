import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Label } from "@/components/ui/shadcn_components/label";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/shadcn_components/select";
import { useParams, useNavigate } from "react-router-dom";
import React, { useState, useEffect } from "react";
import MaintenanceLogs from "@/components/ui/Cars/MaintenanceLogs";
import MileageLogs from "@/components/ui/Cars/MileageLogs";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;


export default function CarDetailsPage() {
  const { carId } = useParams();
  const { t } = useTranslation();
  const [carInfo, setCarInfo] = useState(null);
  const navigate = useNavigate();

  // Logs
  const [mileageLogs, setMileageLogs] = useState([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState([]);

  // Mileage form states
  const [newMileage, setNewMileage] = useState("");
  const [mileageDate, setMileageDate] = useState("");
  const [mileageNotes, setMileageNotes] = useState("");

  // Maintenance form states
  const [maintenanceQuantity, setMaintenanceQuantity] = useState(1);
  const [maintenanceAmount, setMaintenanceAmount] = useState("");
  const [maintenanceMileage, setMaintenanceMileage] = useState("");
  const [maintenanceDate, setMaintenanceDate] = useState("");
  const [maintenanceNotes, setMaintenanceNotes] = useState("");

  // Hierarchical category selections
  const [mainCategories, setMainCategories] = useState([]);
  const [selectedMainCategory, setSelectedMainCategory] = useState("");

  const [subcategories, setSubcategories] = useState([]);
  const [selectedSubcategory, setSelectedSubcategory] = useState("");

  const [types, setTypes] = useState([]);
  const [selectedType, setSelectedType] = useState("");

  // Fetch car info and logs on load
  useEffect(() => {
    fetch(`${BASE_URL}/get_mileage.php?car_id=${carId}`)
      .then((res) => res.json())
      .then(setMileageLogs)
      .catch(console.error);

    fetch(`${BASE_URL}/get_maintenance.php?car_id=${carId}`)
      .then((res) => res.json())
      .then(setMaintenanceLogs)
      .catch(console.error);

    fetch(`${BASE_URL}/get_car.php?car_id=${carId}`)
      .then((res) => res.json())
      .then(setCarInfo)
      .catch((err) => console.error("Failed to fetch car info:", err));
  }, [carId]);

  // ✅ Fetch main categories once
  useEffect(() => {
    fetch(`${BASE_URL}/get_maintenance_types.php`)
      .then((res) => res.json())
      .then(setMainCategories)
      .catch((err) => console.error("Failed to fetch main categories:", err));
  }, []);

  // ✅ Load subcategories when main category selected
  useEffect(() => {
    if (selectedMainCategory) {
      fetch(`${BASE_URL}/get_maintenance_types.php?parent_id=${selectedMainCategory}`)
        .then((res) => res.json())
        .then((data) => {
          setSubcategories(data);
          setSelectedSubcategory("");
          setTypes([]);
          setSelectedType("");
        })
        .catch((err) => console.error("Failed to fetch subcategories:", err));
    } else {
      setSubcategories([]);
      setSelectedSubcategory("");
      setTypes([]);
      setSelectedType("");
    }
  }, [selectedMainCategory]);

  // ✅ Load types when subcategory selected
  useEffect(() => {
    if (selectedSubcategory) {
      fetch(`${BASE_URL}/get_maintenance_types.php?parent_id=${selectedSubcategory}`)
        .then((res) => res.json())
        .then((data) => {
          setTypes(data);
          setSelectedType("");
        })
        .catch((err) => console.error("Failed to fetch types:", err));
    } else {
      setTypes([]);
      setSelectedType("");
    }
  }, [selectedSubcategory]);

  const submitMileage = () => {
    if (!newMileage || !mileageDate) {
      toast.error("Please enter mileage and date");
      return;
    }

    fetch(`${BASE_URL}/add_mileage.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        car_id: Number(carId),
        mileage: Number(newMileage),
        log_date: mileageDate,
        notes: mileageNotes,
      }),
    })
      .then((res) => res.json())
      .then((result) => {
        if (result.success) {
          setMileageLogs((prev) => [
            {
              id: Date.now(),
              car_id: Number(carId),
              mileage: Number(newMileage),
              log_date: mileageDate,
              notes: mileageNotes,
            },
            ...prev,
          ]);
          setNewMileage("");
          setMileageDate("");
          setMileageNotes("");
        } else {
          toast.error("Failed to add mileage: " + result.error);
        }
      })
      .catch((err) => toast.error("Error: " + err));
  };

const submitMaintenance = () => {
  if (!selectedType || !maintenanceAmount || !maintenanceDate) {
    toast.error("Please enter maintenance type, amount, and date");
    return;
  }

  console.log("Submitting maintenance payload:", {
    car_id: Number(carId),
    category_id: Number(selectedType),
    quantity: Number(maintenanceQuantity),
    amount_paid: Number(maintenanceAmount),
    mileage: maintenanceMileage ? Number(maintenanceMileage) : null,
    maintenance_date: maintenanceDate,
    notes: maintenanceNotes,
  });

  fetch(`${BASE_URL}/add_maintenance.php`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      car_id: Number(carId),
      category_id: Number(selectedType),
      quantity: Number(maintenanceQuantity),
      amount_paid: Number(maintenanceAmount),
      mileage: maintenanceMileage ? Number(maintenanceMileage) : null,
      maintenance_date: maintenanceDate,
      notes: maintenanceNotes,
    }),
  })
    .then(async (res) => {
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        throw new Error(`Invalid JSON response: ${text}`);
      }
    })
    .then((result) => {
      if (result.success) {
        toast.success("Maintenance added successfully!");
      } else {
        toast.error("Failed to add maintenance: " + result.error);
      }
    })
    .catch((err) => toast.error("Error: " + err.message));
};


  return (
    <div className="space-y-10 p-6 max-w-4xl mx-auto">
      <Button variant="outline" onClick={() => navigate("/cars")} className="mb-4">
        ← {t("back_to_cars")}
      </Button>

      <h1 className="text-3xl font-bold">
        {t("car_details")} — {carInfo ? carInfo.name : `ID: ${carId}`}
      </h1>

      {/* Mileage Section */}
      <section>
        <h2 className="text-2xl font-semibold mb-4">{t("mileage_logs_title")}</h2>
        <MileageLogs mileageLogs={mileageLogs} />


        <h3 className="text-xl font-semibold mb-2">{t("add_mileage_label")}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div>
            <Label htmlFor="mileage">{t("mileage_column")}</Label>
            <Input
              id="mileage"
              type="number"
              value={newMileage}
              onChange={(e) => setNewMileage(e.target.value)}
              placeholder="e.g. 123450"
            />
          </div>
          <div>
            <Label htmlFor="mileageDate">{t("date_label")}</Label>
            <Input
              id="mileageDate"
              type="date"
              value={mileageDate}
              onChange={(e) => setMileageDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mileageNotes">{t("notes_label")}</Label>
            <Input
              id="mileageNotes"
              type="text"
              value={mileageNotes}
              onChange={(e) => setMileageNotes(e.target.value)}
              placeholder={t("optional_notes")}
            />
          </div>
        </div>
        <Button onClick={submitMileage}>{t("add_mileage_button")}</Button>
      </section>

      {/* Maintenance Section */}
      <section>
        <h2 className="text-2xl font-semibold mb-4">{t("maintenance_logs_title")}</h2>
        <MaintenanceLogs maintenanceLogs={maintenanceLogs} />


        <h3 className="text-xl font-semibold mb-2">{t("add_maintenance_button")}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          {/* Main Category */}
          <div>
            <Label>{t("main_category_label")}</Label>
            <Select
              value={selectedMainCategory}
              onValueChange={setSelectedMainCategory}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("select_main_category")} />
              </SelectTrigger>
              <SelectContent>
                {mainCategories.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Subcategory */}
          <div>
            <Label>{t("subcategory_label")}</Label>
            <Select
              value={selectedSubcategory}
              onValueChange={setSelectedSubcategory}
              disabled={!subcategories.length}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("select_subcategory")} />
              </SelectTrigger>
              <SelectContent>
                {subcategories.map((sub) => (
                  <SelectItem key={sub.id} value={String(sub.id)}>
                    {sub.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Type */}
          <div>
            <Label>{t("type_label")}</Label>
            <Select
              value={selectedType}
              onValueChange={setSelectedType}
              disabled={!types.length}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("select_type")} />
              </SelectTrigger>
              <SelectContent>
                {types.map((type) => (
                  <SelectItem key={type.id} value={String(type.id)}>
                    {type.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>{t("quantity_label")}</Label>
            <Input
              type="number"
              min={1}
              value={maintenanceQuantity}
              onChange={(e) => setMaintenanceQuantity(e.target.value)}
            />
          </div>
          <div>
            <Label>{t("amount_paid_label")}</Label>
            <Input
              type="number"
              value={maintenanceAmount}
              onChange={(e) => setMaintenanceAmount(e.target.value)}
              placeholder="e.g. 150.00"
              step="0.01"
            />
          </div>
          <div>
            <Label>{t("mileage_at_maintenance_label")}</Label>
            <Input
              type="number"
              value={maintenanceMileage}
              onChange={(e) => setMaintenanceMileage(e.target.value)}
              placeholder={t("optional")}
            />
          </div>
          <div>
            <Label>{t("date_label")}</Label>
            <Input
              type="date"
              value={maintenanceDate}
              onChange={(e) => setMaintenanceDate(e.target.value)}
            />
          </div>
          <div className="sm:col-span-3">
            <Label>{t("notes")}</Label>
            <Textarea
              value={maintenanceNotes}
              onChange={(e) => setMaintenanceNotes(e.target.value)}
              placeholder="Optional notes"
              rows={3}
            />
          </div>
        </div>
        <Button onClick={submitMaintenance}>{t("add_maintenance_button")}</Button>
      </section>
    </div>

  );
}
