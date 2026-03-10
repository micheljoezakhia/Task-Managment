import React, { createContext, useContext, useMemo, useReducer, useEffect } from "react";

const CartCtx = createContext(null);
const STORAGE_KEY = "inventory_cart_state";

/* ===============================
   STORAGE UTILITIES
=============================== */
function saveToStorage(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Failed to save cart to localStorage:", error);
  }
}

function loadFromStorage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return { items: [] };
    
    const parsed = JSON.parse(stored);
    
    // Validate structure
    if (!parsed || !Array.isArray(parsed.items)) {
      return { items: [] };
    }
    
    // Validate each item has required fields
    const validItems = parsed.items.filter(item => 
      item.product && 
      item.product.id && 
      item.product.name &&
      typeof item.qty === "number"
    );
    
    return { items: validItems };
  } catch (error) {
    console.warn("Failed to load cart from localStorage:", error);
    return { items: [] };
  }
}

/* ===============================
   REDUCER
=============================== */
function reducer(state, action) {
  switch (action.type) {

    /* ===============================
       NORMAL PRODUCTS (UNCHANGED)
    =============================== */
    case "ADD": {
      const { product, qty = 1, notes = "" } = action.payload;
      const existing = state.items.find((i) => i.product.id === product.id);

      if (existing) {
        // ❗ if existing is cable, do NOT merge qty
        if (existing.isCable) return state;

        return {
          ...state,
          items: state.items.map((i) =>
            i.product.id === product.id
              ? { ...i, qty: Number((i.qty + qty).toFixed(6)) }
              : i
          ),
        };
      }

      return {
        ...state,
        items: [...state.items, { product, qty, notes }],
      };
    }

    /* ===============================
       CABLE PRODUCTS (NEW)
    =============================== */
    case "ADD_CABLE": {
      const { product, cableAllocations } = action.payload;

      const qty = cableAllocations.reduce(
        (s, a) => s + Number(a.requested_m),
        0
      );

      // cables are unique → replace if already exists
      const others = state.items.filter(
        (i) => i.product.id !== product.id
      );

      return {
        ...state,
        items: [
          ...others,
          {
            product,
            qty,
            isCable: true,
            cableAllocations,
            notes: "",
          },
        ],
      };
    }

    case "SET_QTY": {
      const { productId, qty } = action.payload;

      return {
        ...state,
        items: state.items.map((i) => {
          if (i.product.id !== productId) return i;

          // ❗ block qty edits for cables
          if (i.isCable) return i;

          return {
            ...i,
            qty: Math.max(0.01, Number(qty)),
          };
        }),
      };
    }

    case "SET_NOTES": {
      const { productId, notes } = action.payload;
      return {
        ...state,
        items: state.items.map((i) =>
          i.product.id === productId ? { ...i, notes } : i
        ),
      };
    }

    case "REMOVE":
      return {
        ...state,
        items: state.items.filter(
          (i) => i.product.id !== action.payload.productId
        ),
      };

    case "CLEAR":
      return { ...state, items: [] };

    case "HYDRATE":
      return action.payload;

    default:
      return state;
  }
}

/* ===============================
   PROVIDER
=============================== */
export function InventoryCartProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, { items: [] }, () => {
    // Lazy initialization - load from storage on mount
    return loadFromStorage();
  });

  // Persist to localStorage whenever state changes
  useEffect(() => {
    saveToStorage(state);
  }, [state]);

  const api = useMemo(() => ({
    items: state.items,
    totalItems: Number(
      state.items.reduce((sum, i) => sum + Number(i.qty), 0).toFixed(2)
    ),
    add: (product, qty = 1, notes = "") => dispatch({ type: "ADD", payload: { product, qty, notes } }),
    addCable: (product, cableAllocations) => 
      dispatch({ type: "ADD_CABLE", payload: { product, cableAllocations } }),
    setQty: (productId, qty) => dispatch({ type: "SET_QTY", payload: { productId, qty } }),
    setNotes: (productId, notes) => dispatch({ type: "SET_NOTES", payload: { productId, notes } }),
    remove: (productId) => dispatch({ type: "REMOVE", payload: { productId } }),
    clear: () => dispatch({ type: "CLEAR" }),
  }), [state.items]);

  return <CartCtx.Provider value={api}>{children}</CartCtx.Provider>;
}

/* ===============================
   HOOK
=============================== */
export function useInventoryCart() {
  const ctx = useContext(CartCtx);
  if (!ctx) throw new Error("useInventoryCart must be used within InventoryCartProvider");
  return ctx;
}