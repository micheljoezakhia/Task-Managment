import React, { useState, useEffect, useCallback } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/shadcn_components/tabs";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  ShoppingCart,
  PackageSearch,
  FileText,
  AlertCircle,
  FolderOpen,
  Cable,
  Tag,                                                    // ← NEW
} from "lucide-react";

import NewProductDialog from "@/components/ui/Inventory/NewProductDialog";
import ProductsTable from "@/components/ui/Inventory/ProductsTable";
import CartDrawer from "@/components/ui/Inventory/CartDrawer";
import OrdersPanel from "@/components/ui/Inventory/OrdersPanel";
import ProjectPicker from "@/components/ui/Inventory/ProjectComboBox";
import {
  InventoryCartProvider,
  useInventoryCart,
} from "@/components/ui/Inventory/InventoryCartContext";
import { useAuth } from "@/hooks/useAuth";
import PageHero from "@/components/ui/Home/PageHero";
import ProcurementPanel from "@/components/ui/Inventory/ProcurementPanel";
import ProjectOrderReport from "@/components/ui/Inventory/ProjectOrderReport";
import StockManagerProducts from "@/components/ui/Inventory/StockManagerProducts";
import ReturnRequestsPage from "@/components/ui/Inventory/ReturnRequestsPage";
import CableManagementPage from "@/components/ui/Inventory/CableManagementDialog";
import ReconciliationPage from "@/components/ui/Inventory/ReconciliationPage";
import ProductVariantsManager from "@/components/ui/Inventory/ProductVariantsManager"; // ← NEW

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

async function jsonPost(url, body, headers = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }
  return data;
}

function InventoryInner() {

  const location = useLocation();
  const [orderContext] = useState(() => ({
    orderType: location.state?.orderType || "PROJECT",
    aftersalesId: location.state?.aftersalesId ?? null,
    projectId: location.state?.projectId ?? null,
    projectName: location.state?.projectName ?? null,
  }));

  const isAfterSalesOrder = orderContext.orderType === "AFTER_SALES";
  const aftersalesId = orderContext.aftersalesId;

  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "products";

  const setTab = (value) => {
    setSearchParams({ tab: value });
  };

  useEffect(() => {
    if (searchParams.get("tab")) return;

    let fallback = "products";

    if (location.state?.from === "task") fallback = "orders";
    else if (location.state?.initialTab) fallback = location.state?.initialTab;

    setSearchParams({ tab: fallback }, { replace: true });
  }, []);

  const { isAdmin, teamIds = [], authHeaders, userId, username } = useAuth();
  const cart = useInventoryCart();

  const [openCart, setOpenCart] = useState(false);
  const [projectUiError, setProjectUiError] = useState("");

  const isStockManager = String(userId) === "115";
  const isAccountingTeam = teamIds.includes(5);
  const canViewProcurement = isStockManager || isAdmin || isAccountingTeam;
  const canViewVariants = isStockManager || isAdmin;                          // ← NEW

  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState("");

  const visibleTabsCount = [
    true,                // products
    true,                // orders
    !isStockManager,     // reconcile
    isStockManager,      // cables
    isStockManager,      // returns
    canViewProcurement,  // procurement
    canViewVariants,     // ← NEW: variants
  ].filter(Boolean).length;

  const gridColsClass =
    visibleTabsCount === 7 ? "sm:grid-cols-7"
    : visibleTabsCount === 6 ? "sm:grid-cols-6"
    : visibleTabsCount === 5 ? "sm:grid-cols-5"
    : visibleTabsCount === 4 ? "sm:grid-cols-4"
    : visibleTabsCount === 3 ? "sm:grid-cols-3"
    : "sm:grid-cols-2";

  const [selectedProject, setSelectedProject] = useState(() => {
    if (orderContext.projectId) {
      return { id: orderContext.projectId, name: orderContext.projectName || "" };
    }
    try {
      const saved = localStorage.getItem('inventory_selected_project');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (selectedProject) {
      localStorage.setItem('inventory_selected_project', JSON.stringify(selectedProject));
    } else {
      localStorage.removeItem('inventory_selected_project');
    }
  }, [selectedProject]);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setProjectsError("");
    try {
      const data = await jsonPost(
        `${BASE_URL}/get_projects.php`,
        { teamIds, isAdmin },
        authHeaders
      );

      const raw = Array.isArray(data) ? data : data.projects || [];
      const normalized = raw
        .map((p) => ({
          id: p.id ?? p.project_id ?? p.ID,
          name: p.name ?? p.project_name ?? p.title ?? "",
        }))
        .filter((p) => p.name);

      setProjects(normalized);
    } catch (e) {
      setProjectsError(e.message || "Failed to load projects.");
      setProjects([]);
    } finally {
      setProjectsLoading(false);
    }
  }, [authHeaders, isAdmin, teamIds]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (!projects.length || !orderContext.projectId) return;
    const match = projects.find(
      (p) => String(p.id) === String(orderContext.projectId)
    );
    if (match) setSelectedProject(match);
  }, [projects, orderContext.projectId]);

  const openCartIfProject = () => {
    if (!selectedProject && !isAfterSalesOrder) {
      setProjectUiError("Please select a project before opening the cart.");
      setTimeout(() => setProjectUiError(""), 3500);
      return;
    }
    setOpenCart(true);
  };

  const goToProductsForCurrentProject = () => {
    setTab("products");
  };

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="pt-4 sm:pt-8">
        <PageHero
          title="Inventory"
          description="Manage all your product orders in one place"
        />
      </div>

      {projectUiError && (
        <div className="border border-amber-500/50 rounded-lg p-4 bg-amber-50">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
            <p className="text-sm font-medium text-amber-900">
              {projectUiError}
            </p>
          </div>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        {/* ── Tab bar: horizontal scroll on mobile, grid on desktop ── */}
        {/* ── Tab bar ── */}
        {/* Mobile: outer div scrolls, TabsList is full natural width inside it  */}
        {/* Desktop: outer div is plain, TabsList becomes a grid                 */}
        <div className="relative w-full">
          {/* Scroll fade — visible only on mobile to hint more tabs exist */}
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background to-transparent z-10 sm:hidden" />

          <div
            className="overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] sm:overflow-visible"
          >
            <TabsList
              className={`
                inline-flex w-max min-w-full
                sm:grid sm:w-full ${gridColsClass}
                h-auto sm:h-10 p-1 gap-0.5 sm:gap-0
              `}
            >
            <TabsTrigger
              value="products"
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap"
            >
              <PackageSearch size={14} /> <span>Products</span>
            </TabsTrigger>

            <TabsTrigger
              value="orders"
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap"
            >
              <FileText size={14} /> <span>Orders</span>
            </TabsTrigger>

            {!isStockManager && (
              <TabsTrigger
                value="reconcile"
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap"
              >
                <AlertCircle size={14} /> <span>Reconciliation</span>
              </TabsTrigger>
            )}

            {isStockManager && (
              <>
                <TabsTrigger
                  value="cables"
                  className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap"
                >
                  <Cable size={14} /> <span>Cables</span>
                </TabsTrigger>
                <TabsTrigger
                  value="returns"
                  className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap"
                >
                  <PackageSearch size={14} /> <span>Returns</span>
                </TabsTrigger>
              </>
            )}

            {canViewProcurement && (
              <TabsTrigger
                value="procurement"
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap"
              >
                <ShoppingCart size={14} /> <span>Procurement</span>
              </TabsTrigger>
            )}

            {/* VARIANTS tab — Stock Manager + Admins only */}
            {canViewVariants && (
              <TabsTrigger
                value="variants"
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap"
              >
                <Tag size={14} /> <span>Variants</span>
              </TabsTrigger>
            )}
            </TabsList>
          </div>
        </div>

        {/* PRODUCTS */}
        <TabsContent value="products">
          {isStockManager ? (
            <>
              <NewProductDialog />
              <StockManagerProducts />
            </>
          ) : (
            <>
              <div className="border rounded-lg p-6 bg-accent/50">
                <div className="flex items-center gap-2 mb-4">
                  <FolderOpen className="w-5 h-5 text-muted-foreground" />
                  <h2 className="font-semibold">Select Project</h2>
                </div>

                {isAfterSalesOrder ? (
                  <div className="font-medium">
                    {selectedProject?.name || "—"}
                    <p className="text-xs text-muted-foreground mt-1">
                      Project is locked for After-Sales orders
                    </p>
                  </div>
                ) : (
                  <ProjectPicker
                    projects={projects}
                    value={selectedProject?.name || ""}
                    onChange={(name) =>
                      setSelectedProject(
                        projects.find((p) => p.name === name) || null
                      )
                    }
                    loading={projectsLoading}
                    error={projectsError}
                    onRetry={loadProjects}
                  />
                )}
              </div>

              <div className="flex justify-between items-center mt-6">
                <h2 className="text-xl font-semibold">Products</h2>
                <Button
                  onClick={openCartIfProject}
                  disabled={!selectedProject && !isAfterSalesOrder}
                >
                  <ShoppingCart size={16} /> Cart ({cart.totalItems})
                </Button>
              </div>

              <ProductsTable
                onOpenCart={openCartIfProject}
                selectedProject={selectedProject}
              />
            </>
          )}
        </TabsContent>

        {/* ORDERS */}
        <TabsContent value="orders">
          {location.state?.from === "task" ? (
            <ProjectOrderReport
              projectId={selectedProject?.id}
              projectName={selectedProject?.name}
              onCreateNewOrder={goToProductsForCurrentProject}
            />
          ) : (
            <OrdersPanel />
          )}
        </TabsContent>

        {/* RECONCILIATION (Non-Stock Manager only) */}
        {!isStockManager && (
          <TabsContent value="reconcile">
            <ReconciliationPage />
          </TabsContent>
        )}

        {/* CABLES (Stock Manager only) */}
        {isStockManager && (
          <TabsContent value="cables">
            <CableManagementPage />
          </TabsContent>
        )}

        {/* RETURNS (Stock Manager only) */}
        {isStockManager && (
          <TabsContent value="returns">
            <ReturnRequestsPage />
          </TabsContent>
        )}

        {/* PROCUREMENT */}
        {canViewProcurement && (
          <TabsContent value="procurement">
            <ProcurementPanel />
          </TabsContent>
        )}

        {/* VARIANTS (Stock Manager + Admins only) */}
        {canViewVariants && (
          <TabsContent value="variants">
            <ProductVariantsManager />
          </TabsContent>
        )}

      </Tabs>

      <CartDrawer
        open={openCart}
        onOpenChange={setOpenCart}
        selectedProjectId={selectedProject?.id || null}
        selectedProjectName={selectedProject?.name || ""}
        selectedUserId={userId}
        selectedUsername={username}
        orderType={isAfterSalesOrder ? "AFTER_SALES" : "PROJECT"}
        aftersalesId={isAfterSalesOrder ? aftersalesId : null}
      />
    </div>
  );
}

export default function Inventory() {
  return (
    <InventoryCartProvider>
      <InventoryInner />
    </InventoryCartProvider>
  );
}