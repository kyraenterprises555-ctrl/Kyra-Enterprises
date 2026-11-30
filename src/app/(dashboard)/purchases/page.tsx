"use client";

import { useState, useEffect, useMemo } from "react";
import {
  ShoppingBag,
  Plus,
  Search,
  Building,
  Phone,
  Package,
  Trash2,
  Edit2,
  Calendar,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  X,
  FileText,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { toast } from "sonner";

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "received" | "cancelled">("all");

  // Add / Edit Modal
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingPurchaseNumber, setEditingPurchaseNumber] = useState<string | null>(null);
  const [supplierName, setSupplierName] = useState("");
  const [supplierGstin, setSupplierGstin] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [purchaseItems, setPurchaseItems] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Delete Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [purchaseToDelete, setPurchaseToDelete] = useState<any | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [purchRes, prodRes] = await Promise.all([
        fetch("/api/purchases"),
        fetch("/api/products"),
      ]);
      const purchData = await purchRes.json();
      const prodData = await prodRes.json();
      if (purchData.success) setPurchases(purchData.purchases);
      if (prodData.success) {
        setProducts(prodData.products);
      }
    } catch {
      toast.error("Failed to load purchases");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openNewPurchaseModal = () => {
    setIsEditing(false);
    setEditingId(null);
    setEditingPurchaseNumber(null);
    setSupplierName("");
    setSupplierGstin("");
    setSupplierPhone("");
    setNotes("");
    if (products.length > 0) {
      const p = products[0];
      setPurchaseItems([
        {
          productId: p._id,
          productName: p.name,
          sku: p.sku,
          quantity: 10,
          purchasePrice: p.purchasePrice,
          gstRate: p.gstRate,
        },
      ]);
    } else {
      setPurchaseItems([]);
    }
    setIsOpen(true);
  };

  const openEditPurchaseModal = (p: any) => {
    if (p.status === "cancelled") {
      toast.error("Cancelled purchases cannot be edited");
      return;
    }
    setIsEditing(true);
    setEditingId(p._id);
    setEditingPurchaseNumber(p.purchaseNumber);
    setSupplierName(p.supplierName || "");
    setSupplierGstin(p.supplierGstin || "");
    setSupplierPhone(p.supplierPhone || "");
    setNotes(p.notes || "");
    if (p.items && p.items.length > 0) {
      setPurchaseItems(
        p.items.map((it: any) => ({
          productId: typeof it.productId === "object" ? it.productId._id || it.productId : it.productId,
          productName: it.productName,
          sku: it.sku,
          quantity: it.quantity,
          purchasePrice: it.purchasePrice,
          gstRate: it.gstRate || 0,
        }))
      );
    } else {
      setPurchaseItems([]);
    }
    setIsOpen(true);
  };

  const openDeleteModal = (p: any) => {
    if (p.status === "cancelled") {
      toast.error("This purchase is already cancelled/deleted");
      return;
    }
    setPurchaseToDelete(p);
    setDeleteReason("");
    setDeleteModalOpen(true);
  };

  const addRow = () => {
    if (products.length === 0) return;
    const p = products[0];
    setPurchaseItems((prev) => [
      ...prev,
      {
        productId: p._id,
        productName: p.name,
        sku: p.sku,
        quantity: 10,
        purchasePrice: p.purchasePrice,
        gstRate: p.gstRate,
      },
    ]);
  };

  const handleProductSelect = (index: number, pId: string) => {
    const p = products.find((prod) => prod._id === pId);
    if (!p) return;
    setPurchaseItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        productId: p._id,
        productName: p.name,
        sku: p.sku,
        purchasePrice: p.purchasePrice,
        gstRate: p.gstRate,
      };
      return copy;
    });
  };

  const updateField = (index: number, field: string, val: any) => {
    setPurchaseItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  const removeRow = (index: number) => {
    if (purchaseItems.length <= 1) {
      toast.error("At least one purchase item is required");
      return;
    }
    setPurchaseItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) {
      toast.error("Supplier name is required");
      return;
    }
    if (purchaseItems.length === 0) {
      toast.error("At least one item is required");
      return;
    }

    try {
      setSubmitting(true);
      if (isEditing && editingId) {
        const res = await fetch(`/api/purchases/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplierName: supplierName.trim(),
            supplierGstin: supplierGstin.trim(),
            supplierPhone: supplierPhone.trim(),
            items: purchaseItems,
            notes: notes.trim(),
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update purchase");

        toast.success("Purchase updated & stock adjusted successfully!");
      } else {
        const res = await fetch("/api/purchases", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplierName: supplierName.trim(),
            supplierGstin: supplierGstin.trim(),
            supplierPhone: supplierPhone.trim(),
            items: purchaseItems,
            notes: notes.trim(),
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to record purchase");

        toast.success("Purchase recorded & warehouse stock updated!");
      }

      setIsOpen(false);
      setIsEditing(false);
      setEditingId(null);
      setEditingPurchaseNumber(null);
      setSupplierName("");
      setSupplierGstin("");
      setSupplierPhone("");
      setNotes("");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving purchase";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePurchase = async () => {
    if (!purchaseToDelete) return;
    if (!deleteReason.trim()) {
      toast.error("Please provide a reason for deleting this purchase");
      return;
    }

    try {
      setDeleting(true);
      const res = await fetch(`/api/purchases/${purchaseToDelete._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim() }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete purchase");

      toast.success("Purchase cancelled and stock reversed successfully!");
      setDeleteModalOpen(false);
      setPurchaseToDelete(null);
      setDeleteReason("");
      fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error deleting purchase";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const activePurchases = useMemo(() => {
    return purchases.filter((p) => p.status !== "cancelled");
  }, [purchases]);

  const totalInwardAmount = useMemo(() => {
    return activePurchases.reduce((acc, p) => acc + (p.totalAmount || 0), 0);
  }, [activePurchases]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (statusFilter === "received" && p.status === "cancelled") return false;
      if (statusFilter === "cancelled" && p.status !== "cancelled") return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const matchPo = (p.purchaseNumber || "").toLowerCase().includes(q);
      const matchSupplier = (p.supplierName || "").toLowerCase().includes(q);
      const matchGstin = (p.supplierGstin || "").toLowerCase().includes(q);
      return matchPo || matchSupplier || matchGstin;
    });
  }, [purchases, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Supplier Purchases (Stock In)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Record incoming inventory shipments, manage supplier bills, edit quantities, and track stock inward
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={openNewPurchaseModal}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Record New Purchase</span>
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Active Purchase Shipments</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{activePurchases.length}</div>
          <div className="text-[11px] text-slate-400 mt-1">
            {purchases.length - activePurchases.length > 0
              ? `${purchases.length - activePurchases.length} cancelled / voided`
              : "Vendor bills received"}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Total Inward Procurement</div>
          <div className="text-xl font-bold text-emerald-600 mt-1">{formatCurrency(totalInwardAmount)}</div>
          <div className="text-[11px] text-emerald-600 mt-1">Active stock additions recorded</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Active Suppliers</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {new Set(activePurchases.map((p) => p.supplierName)).size}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Unique supply vendors</div>
        </div>
      </div>

      {/* Purchases Table & Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-slate-900">Purchase Inward Ledger</h2>
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  statusFilter === "all"
                    ? "bg-white text-slate-900 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All ({purchases.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("received")}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  statusFilter === "received"
                    ? "bg-white text-emerald-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Received ({activePurchases.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("cancelled")}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  statusFilter === "cancelled"
                    ? "bg-white text-rose-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Cancelled ({purchases.length - activePurchases.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search PO #, supplier, GSTIN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              onClick={() => fetchData()}
              title="Refresh"
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">PO # / Bill #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Supplier GSTIN</th>
                <th className="py-3 px-4 text-center">Items Count</th>
                <th className="py-3 px-4 text-right">Taxable</th>
                <th className="py-3 px-4 text-right">Tax</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>Loading purchase entries...</span>
                  </td>
                </tr>
              ) : filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-medium text-slate-600">No purchase entries found</p>
                    <p className="text-[11px] text-slate-400">
                      {searchQuery
                        ? "No results matched your search criteria"
                        : "Record incoming vendor goods to replenish inventory"}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((p) => {
                  const isCancelled = p.status === "cancelled";
                  return (
                    <tr
                      key={p._id}
                      className={`hover:bg-slate-50/60 transition-colors ${
                        isCancelled ? "bg-slate-50/40 text-slate-400" : ""
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {p.purchaseNumber}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {formatDate(p.purchaseDate || p.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className={`font-semibold ${isCancelled ? "text-slate-500 line-through" : "text-slate-900"}`}>
                          {p.supplierName}
                        </div>
                        {p.supplierPhone && (
                          <div className="text-[11px] text-slate-400">{p.supplierPhone}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {p.supplierGstin || "-"}
                      </td>
                      <td className="py-3 px-4 text-center font-medium text-slate-700">
                        {p.items?.length || 0} items
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {formatCurrency(p.totalTaxable)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {formatCurrency(p.totalTax)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(p.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {isCancelled ? (
                          <span
                            title={p.cancelReason ? `Reason: ${p.cancelReason}` : "Cancelled"}
                            className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 uppercase"
                          >
                            Cancelled
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                            {p.status || "Received"}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {isCancelled ? (
                            <span className="text-[11px] text-slate-400 italic">Cancelled</span>
                          ) : (
                            <>
                              <button
                                onClick={() => openEditPurchaseModal(p)}
                                title="Edit Purchase"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openDeleteModal(p)}
                                title="Delete / Cancel Purchase (Reverses stock)"
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record / Edit Purchase Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-base font-bold text-slate-900">
                {isEditing ? `Edit Purchase Inward (${editingPurchaseNumber})` : "Record Inward Stock Purchase"}
              </h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              {isEditing
                ? "Update supplier details or item quantities. Inventory stock will automatically adjust to reflect the changes."
                : "Enter supplier details and item quantities. Available stock will be updated automatically."}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supplier / Vendor Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Dell India Distribution"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supplier GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={supplierGstin}
                    onChange={(e) => setSupplierGstin(e.target.value.toUpperCase())}
                    placeholder="07AAAAA0000A1Z5"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono uppercase text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supplier Phone
                  </label>
                  <input
                    type="tel"
                    value={supplierPhone}
                    onChange={(e) => setSupplierPhone(e.target.value)}
                    placeholder="+91..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800">Purchased Items</span>
                  <button
                    type="button"
                    onClick={addRow}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {purchaseItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white p-2.5 rounded-lg border border-slate-200"
                    >
                      <div className="flex-1 min-w-[150px]">
                        <label className="block text-[10px] text-slate-400 mb-0.5">Product</label>
                        <select
                          value={item.productId}
                          onChange={(e) => handleProductSelect(idx, e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 font-medium"
                        >
                          {products.map((p) => (
                            <option key={p._id} value={p._id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-24">
                        <label className="block text-[10px] text-slate-400 mb-0.5">Quantity</label>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => updateField(idx, "quantity", parseInt(e.target.value) || 1)}
                          placeholder="Qty"
                          className="w-full text-center bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs"
                        />
                      </div>

                      <div className="w-28">
                        <label className="block text-[10px] text-slate-400 mb-0.5">Cost Price (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.purchasePrice}
                          onChange={(e) => updateField(idx, "purchasePrice", parseFloat(e.target.value) || 0)}
                          placeholder="Cost Price"
                          className="w-full text-right bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs"
                        />
                      </div>

                      <div className="w-20">
                        <label className="block text-[10px] text-slate-400 mb-0.5">GST Rate</label>
                        <input
                          type="number"
                          value={item.gstRate || 0}
                          onChange={(e) => updateField(idx, "gstRate", parseFloat(e.target.value) || 0)}
                          placeholder="GST %"
                          className="w-full text-center bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs font-mono"
                        />
                      </div>

                      <div className="pt-3">
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          className="text-slate-400 hover:text-red-600 p-1"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes / Shipment Remarks
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Carrier name, tracking #, invoice details..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg disabled:opacity-50"
                >
                  {submitting
                    ? isEditing
                      ? "Updating..."
                      : "Saving..."
                    : isEditing
                    ? "Update Purchase & Adjust Stock"
                    : "Record Inward & Add Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Void Confirmation Modal */}
      {deleteModalOpen && purchaseToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-rose-100 animate-in fade-in-50 zoom-in-95">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">Cancel / Delete Purchase</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Are you sure you want to delete purchase record{" "}
                  <strong className="text-slate-900 font-mono">{purchaseToDelete.purchaseNumber}</strong>?
                </p>
              </div>
            </div>

            <div className="mt-4 p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-xs space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Inventory Reversal Notice:</span>
              </div>
              <p className="text-[11px] leading-relaxed text-amber-900/80">
                Cancelling this purchase will automatically reverse and deduct all {purchaseToDelete.items?.length || 0}{" "}
                item quantities from current warehouse stock.
              </p>
            </div>

            <div className="mt-3.5 text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-200 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Supplier:</span>
                <span className="font-semibold text-slate-900">{purchaseToDelete.supplierName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Amount:</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatCurrency(purchaseToDelete.totalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Date:</span>
                <span className="font-mono">{formatDate(purchaseToDelete.purchaseDate || purchaseToDelete.createdAt)}</span>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for Deletion / Cancellation <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={2}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="e.g. Inward recorded by mistake, goods returned to vendor, duplicate PO..."
                className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 resize-none"
              />
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDeleteModalOpen(false);
                  setPurchaseToDelete(null);
                  setDeleteReason("");
                }}
                disabled={deleting}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePurchase}
                disabled={deleting || !deleteReason.trim()}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Reversing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirm Delete & Reverse Stock</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
