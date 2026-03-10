import React, { useEffect, useState, useContext, useRef, useCallback } from "react";
import axios from "axios";
import { Button } from "../shadcn_components/button";
import { Card, CardContent } from "../shadcn_components/card";
import { Input } from "../shadcn_components/input";
import { Popover, PopoverTrigger, PopoverContent } from "../shadcn_components/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "../shadcn_components/command";
import { Label } from "../shadcn_components/label";
import { Plus, X } from "lucide-react";
import { AuthContext } from "@/hooks/AuthContext";
import AfterSalesCaseForm from "./AfterSalesCaseForm";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// ✅ FIX: Changed default status from 'Pending' to 'Not Started' to match Tasks table ENUM
const EMPTY_TASK = {
  team_id: "16", // default to After Sales
  template_id: "",
  assigned_to_user_id: "",
  start_date: "",
  end_date: "",
  status: "Not Started", // ✅ Changed from 'Pending' to 'Not Started'
};

const AddAfterSales = ({ onSuccess }) => {
  const { userId } = useContext(AuthContext);
  const [showForm, setShowForm] = useState(false);

  /* -------------------- LOOKUPS -------------------- */
  const [customers, setCustomers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const todayISO = () => new Date().toISOString().slice(0, 10);

  /* -------------------- POPOVER OPEN STATES -------------------- */
  const [customerOpen, setCustomerOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);

  /* -------------------- FORM STATE -------------------- */
  const [form, setForm] = useState({
    customer_id: "",
    project_id: "",
    description: "",
    start_date: todayISO(), 
    end_date: "",
  });

  const [tasks, setTasks] = useState([{ ...EMPTY_TASK }]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* -------------------- INITIAL DATA FETCH -------------------- */
  useEffect(() => {
    axios.get(`${BASE_URL}/get_customers.php`)
      .then(res => setCustomers(res.data || []))
      .catch(err => console.error("Error fetching customers:", err));

    axios.get(`${BASE_URL}/get_users.php`)
      .then(res => setUsers(res.data.users || []))
      .catch(err => console.error("Error fetching users:", err));

    axios.get(`${BASE_URL}/get_task_templates.php`)
      .then(res => setTemplates(res.data.templates || []))
      .catch(err => console.error("Error fetching templates:", err));
  }, []);

  /* -------------------- PROJECTS BY CUSTOMER -------------------- */
  const prevCustomerIdRef = useRef("");

  useEffect(() => {
    if (prevCustomerIdRef.current && prevCustomerIdRef.current !== form.customer_id) {
      setForm(prev => ({ ...prev, project_id: "" }));
    }
    prevCustomerIdRef.current = form.customer_id;

    if (!form.customer_id) {
      setProjects([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        const res = await axios.get(`${BASE_URL}/get_projects_by_customers.php`, {
          params: { customer_id: form.customer_id },
          signal: controller.signal,
        });

        const list = Array.isArray(res.data) ? res.data : [];

        const GLOBAL_PROJECT = {
          id: 354,
          name: "After Sales",
          customer_name: "All Customers",
        };

        const merged = list.some(p => String(p.id) === "354")
          ? list
          : [GLOBAL_PROJECT, ...list];

        setProjects(merged);
      } catch (err) {
        if (err?.name !== "CanceledError") {
          console.error("Project fetch error:", err);
          setProjects([]);
        }
      }
    })();

    return () => controller.abort();
  }, [form.customer_id]);

  /* -------------------- TASK HANDLERS -------------------- */
  const addTask = useCallback(() => {
    setTasks(prev => [...prev, { ...EMPTY_TASK }]);
  }, []);

  const removeTask = useCallback((index) => {
    setTasks(prev => prev.filter((_, i) => i !== index));
  }, []);

  const updateTask = useCallback((index, updatedTask) => {
    setTasks(prev =>
      prev.map((t, i) => (i === index ? updatedTask : t))
    );
  }, []);

  /* -------------------- SUBMIT -------------------- */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const payload = {
        customer_id: form.customer_id,
        project_id: form.project_id || null,
        created_by_user_id: userId,
        description: form.description,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        tasks: tasks.map(t => ({
          template_id: t.template_id,
          assigned_to_user_id: t.assigned_to_user_id,
          start_date: t.start_date,
          end_date: t.end_date,
          status: t.status, // ✅ Will now be 'Not Started' by default
        })),
      };

      const res = await axios.post(`${BASE_URL}/add_aftersales.php`, payload);

      if (!res.data.success) {
        throw new Error(res.data.error || "Creation failed");
      }

      toast.success("After Sales created successfully!");

      setForm({ customer_id: "", project_id: "", description: "", start_date: todayISO(), end_date: "" });
      setTasks([{ ...EMPTY_TASK }]);
      setShowForm(false);

      onSuccess?.();
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to create After Sales.");
      toast.error(err.message || "Failed to create After Sales.");
    } finally {
      setLoading(false);
    }
  };

  /* -------------------- RENDER HELPERS -------------------- */
  const renderPopoverField = (label, items, valueKey, placeholder, openState, setOpenState) => (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-gray-700">{label}</Label>
      <Popover open={openState} onOpenChange={setOpenState}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-between mt-1.5">
            {form[valueKey]
              ? items.find(i => String(i.id) === form[valueKey])?.name
              : placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0">
          <Command>
            <CommandInput placeholder={`Search ${label.toLowerCase()}...`} />
            <CommandList>
              {items.length === 0 ? (
                <CommandEmpty>No results found.</CommandEmpty>
              ) : (
                <CommandGroup>
                  {items.map(i => (
                    <CommandItem
                      key={i.id}
                      onSelect={() => {
                        setForm(prev => ({ ...prev, [valueKey]: String(i.id) }));
                        setOpenState(false); // ✅ Close popover
                      }}
                    >
                      {i.name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );

  /* -------------------- JSX -------------------- */
  return (
    <div className="mb-8">
      {/* Header Section */}
      <div className="flex items-center gap-3 mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Add After Sales</h2>
        <Button
          className="bg-stone-300 hover:bg-stone-400 transition-colors"
          variant="outline"
          size="sm"
          onClick={() => setShowForm(!showForm)}
          aria-label={showForm ? "Hide add after sales form" : "Show add after sales form"}
        >
          {showForm ? <X size={18} /> : <Plus size={18} />}
        </Button>
      </div>

      {/* Form Section */}
      {showForm && (
        <Card className="shadow-sm border border-gray-200">
          <CardContent className="p-8">
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Basic Information Section */}
              <div className="space-y-6">
                <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                  Basic Information
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {renderPopoverField("Customer", customers, "customer_id", "Select customer", customerOpen, setCustomerOpen)}
                  {renderPopoverField("Project", projects, "project_id", "Select project", projectOpen, setProjectOpen)}

                  <div className="md:col-span-2 space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Description</Label>
                    <textarea
                      className="mt-1.5 border border-input rounded-md p-3 w-full min-h-[100px] focus:outline-none focus:ring-2 focus:ring-ring"
                      value={form.description}
                      onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Enter description..."
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Start Date</Label>
                    <Input
                      type="date"
                      value={form.start_date}
                      onChange={(e) => setForm((prev) => ({ ...prev, start_date: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">End Date</Label>
                    <Input
                      type="date"
                      value={form.end_date}
                      onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              {/* Cases Section */}
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                  <h3 className="text-lg font-medium text-gray-900">Cases</h3>
                  <Button 
                    type="button" 
                    onClick={addTask}
                    variant="outline"
                    size="sm"
                    className="gap-2"
                  >
                    <Plus size={16} />
                    Add Case
                  </Button>
                </div>

                <div className="space-y-4">
                  {tasks.map((task, index) => (
                    <AfterSalesCaseForm
                      key={index}
                      value={task}
                      users={users}
                      templates={templates}
                      showRemove={index > 0}
                      onRemove={() => removeTask(index)}
                      onChange={(updated) => updateTask(index, updated)}
                    />
                  ))}
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end pt-6 border-t border-gray-200">
                <Button
                  type="submit"
                  disabled={loading}
                  className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Saving...
                    </span>
                  ) : (
                    "Create After Sales"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AddAfterSales;