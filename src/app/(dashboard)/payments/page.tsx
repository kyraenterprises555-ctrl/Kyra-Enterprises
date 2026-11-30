"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  CreditCard,
  Search,
  Filter,
  Plus,
  RefreshCw,
  ExternalLink,
  BellRing,
  Trash2,
  AlertTriangle,
  XCircle,
  Clock,
  UserCheck,
} from "lucide-react";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { KyraBadge } from "@/components/ui/kyra-ui";
import { toast } from "sonner";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [openInvoices, setOpenInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedMode, setSelectedMode] = useState("");

  // Record Payment Modal
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<
    "cash" | "upi" | "bank_transfer" | "card" | "credit" | "other"
  >("cash");
  const [transactionRef, setTransactionRef] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Void / Delete Payment Modal
  const [isVoidOpen, setIsVoidOpen] = useState(false);
  const [paymentToVoid, setPaymentToVoid] = useState<any>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "voided">("all");
  const [currentUser, setCurrentUser] = useState<any>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [payRes, invRes, userRes] = await Promise.all([
        fetch("/api/payments?includeVoided=true"),
        fetch("/api/invoices"),
        fetch("/api/auth/me"),
      ]);
      const payData = await payRes.json();
      const invData = await invRes.json();
      const userData = await userRes.json();

      if (userData.success) setCurrentUser(userData.user);
      if (payData.success) setPayments(payData.payments || []);
      if (invData.success) {
        const unpaidList = (invData.invoices || []).filter(
          (i: any) =>
            !i.isDeleted &&
            i.status !== "cancelled" &&
            i.status !== "deleted" &&
            Number(i.balanceDue || 0) > 0
        );
        setOpenInvoices(unpaidList);
        if (unpaidList.length > 0 && !selectedInvoiceId) {
          setSelectedInvoiceId(unpaidList[0]._id);
          setAmount(String(unpaidList[0].balanceDue));
        }
      }
    } catch {
      toast.error("Failed to load payment records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const selectedInvoice = openInvoices.find((i) => String(i._id) === String(selectedInvoiceId));

  const handleInvoiceChoice = (invId: string) => {
    setSelectedInvoiceId(invId);
    const found = openInvoices.find((i) => String(i._id) === String(invId));
    if (found) setAmount(String(found.balanceDue));
  };

  const handleRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceId || Number(amount) <= 0) {
      toast.error("Select an invoice and enter a positive payment amount");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": `ui_pay_${selectedInvoiceId}_${Date.now()}`,
        },
        body: JSON.stringify({
          invoiceId: selectedInvoiceId,
          amount: Number(amount),
          paymentMode,
          transactionRef,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");

      toast.success(
        data.invoice?.balanceDue === 0
          ? `Full settlement recorded for ${data.payment.invoiceNumber}! Automatic reminders completed.`
          : `Partial payment recorded! Remaining due: ${formatCurrency(data.invoice.balanceDue)}`
      );
      setIsRecordOpen(false);
      setTransactionRef("");
      setNotes("");
      fetchData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Error recording payment");
    } finally {
      setSubmitting(false);
    }
  };

  const openVoidModal = (payment: any) => {
    setPaymentToVoid(payment);
    setVoidReason("");
    setIsVoidOpen(true);
  };

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentToVoid) return;
    if (!voidReason.trim() || voidReason.trim().length < 3) {
      toast.error("Please enter a valid reason for voiding this payment (minimum 3 characters)");
      return;
    }

    try {
      setVoiding(true);
      const res = await fetch(`/api/payments/${paymentToVoid._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voidReason: voidReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to void payment");

      toast.success(
        data.message || `Payment of ${formatCurrency(paymentToVoid.amount)} successfully voided.`
      );
      setIsVoidOpen(false);
      setPaymentToVoid(null);
      setVoidReason("");
      fetchData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Error voiding payment");
    } finally {
      setVoiding(false);
    }
  };

  const filteredPayments = payments.filter((p) => {
    const matchSearch =
      !search ||
      p.invoiceNumber?.toLowerCase().includes(search.toLowerCase()) ||
      p.customerName?.toLowerCase().includes(search.toLowerCase()) ||
      (p.transactionRef && p.transactionRef.toLowerCase().includes(search.toLowerCase())) ||
      (p.voidReason && p.voidReason.toLowerCase().includes(search.toLowerCase()));
    const matchMode = !selectedMode || p.paymentMode === selectedMode;
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "voided" && p.status === "voided") ||
      (statusFilter === "completed" && p.status !== "voided");
    return matchSearch && matchMode && matchStatus;
  });

  const activePayments = payments.filter((p) => p.status !== "voided");
  const voidedPayments = payments.filter((p) => p.status === "voided");

  const totalCollected = activePayments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const totalVoidedAmount = voidedPayments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const totalOpenReceivables = openInvoices.reduce(
    (acc, i) => acc + Number(i.balanceDue || 0),
    0
  );
  const upiCollected = activePayments
    .filter((p) => p.paymentMode === "upi")
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const cashAndBank = activePayments
    .filter((p) => p.paymentMode === "cash" || p.paymentMode === "bank_transfer")
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Payment Management &amp; Partial Settlements
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Independent transaction ledger supporting Cash, UPI, Bank Transfer, Card, Credit &amp; Other modes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/payment-reminders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold"
          >
            <BellRing className="w-4 h-4 text-emerald-600" />
            <span>Payment Reminders</span>
          </Link>
          <button
            onClick={() => {
              if (openInvoices.length > 0) {
                setSelectedInvoiceId(openInvoices[0]._id);
                setAmount(String(openInvoices[0].balanceDue));
              }
              setIsRecordOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Total Payments Received</div>
          <div className="text-xl font-bold text-emerald-600 mt-1 font-mono">
            {formatCurrency(totalCollected)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">{payments.length} receipts</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Remaining Receivable</div>
          <div className="text-xl font-bold text-amber-600 mt-1 font-mono">
            {formatCurrency(totalOpenReceivables)}
          </div>
          <div className="text-[11px] text-amber-600 mt-1">
            Across {openInvoices.length} open invoices
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">UPI Digital Collections</div>
          <div className="text-xl font-bold text-purple-600 mt-1 font-mono">
            {formatCurrency(upiCollected)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">QR &amp; instant UPI</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Cash &amp; Bank Settlements</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-mono">
            {formatCurrency(cashAndBank)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Counter &amp; NEFT/RTGS</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by invoice #, customer name, or UTR ref..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium"
          >
            <option value="all">All Records ({payments.length})</option>
            <option value="completed">Active ({activePayments.length})</option>
            <option value="voided">Voided ({voidedPayments.length})</option>
          </select>
          <select
            value={selectedMode}
            onChange={(e) => setSelectedMode(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="">All Payment Modes</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="card">Card</option>
            <option value="credit">Credit</option>
            <option value="other">Other</option>
          </select>
          <button
            onClick={fetchData}
            title="Refresh payments list"
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-center">Method</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4 text-right">Amount Paid</th>
                <th className="py-3 px-4 text-right">Balance After</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Recorded By</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    Loading payment transactions...
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <CreditCard className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p>No payment transactions found</p>
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => {
                  const isVoided = p.status === "voided";
                  return (
                    <tr
                      key={p._id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isVoided ? "bg-rose-50/20 text-slate-400 opacity-80" : ""
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {formatDateTime(p.paymentDate || p.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        <span className={isVoided ? "line-through text-slate-400" : ""}>
                          {p.invoiceNumber}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{p.customerName}</td>
                      <td className="py-3 px-4 text-center">
                        <KyraBadge tone={isVoided ? "slate" : "emerald"}>
                          {String(p.paymentMode || "cash").replace("_", " ")}
                        </KyraBadge>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {p.transactionRef || "-"}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold ${
                          isVoided ? "line-through text-rose-500/70" : "text-emerald-600"
                        }`}
                      >
                        {isVoided ? "₹" + Number(p.amount || 0).toLocaleString("en-IN") : `+${formatCurrency(p.amount)}`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {p.balanceAfterPayment !== undefined
                          ? formatCurrency(p.balanceAfterPayment)
                          : "-"}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {isVoided ? (
                          <div className="inline-flex flex-col items-center">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                              <XCircle className="w-3 h-3 text-rose-600" />
                              <span>Voided</span>
                            </span>
                            {p.voidReason && (
                              <span
                                className="text-[10px] text-rose-600/80 truncate max-w-[120px] mt-0.5"
                                title={`Reason: ${p.voidReason}${
                                  p.voidedBy?.userName ? ` | By: ${p.voidedBy.userName}` : ""
                                }`}
                              >
                                {p.voidReason}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-[11px]">
                        {p.recordedBy?.userName || "Admin"}
                        {isVoided && p.voidedBy?.userName && (
                          <div className="text-[10px] text-rose-600">
                            Voided by: {p.voidedBy.userName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {p.invoiceId && (
                            <Link
                              href={`/invoices/${p.invoiceId}`}
                              title="View Invoice"
                              className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          )}
                          {!isVoided ? (
                            <button
                              type="button"
                              onClick={() => openVoidModal(p)}
                              title="Delete / Void this payment transaction"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span
                              className="p-1.5 text-slate-300 cursor-not-allowed"
                              title={`Payment voided: ${p.voidReason || "Voided"}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 opacity-30" />
                            </span>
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

      {/* Record Payment Modal */}
      {isRecordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Record Full or Partial Customer Payment
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Every payment is stored as an independent transaction; previous payments are never overwritten.
            </p>

            {openInvoices.length === 0 ? (
              <div className="py-8 text-center text-xs text-emerald-600 font-semibold">
                All active invoices are already 100% paid!
              </div>
            ) : (
              <form onSubmit={handleRecordSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Unpaid / Partially Paid Invoice *
                  </label>
                  <select
                    value={selectedInvoiceId}
                    onChange={(e) => handleInvoiceChoice(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 font-semibold text-slate-900"
                  >
                    {openInvoices.map((inv) => (
                      <option key={inv._id} value={inv._id}>
                        {inv.invoiceNumber} &mdash; {inv.customer?.name} (Remaining:{" "}
                        {formatCurrency(inv.balanceDue)})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedInvoice && (
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        Invoice Total
                      </div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {formatCurrency(selectedInvoice.grandTotal)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        Already Paid
                      </div>
                      <div className="font-mono font-bold text-emerald-600 mt-0.5">
                        {formatCurrency(selectedInvoice.amountPaid)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        Remaining Due
                      </div>
                      <div className="font-mono font-bold text-amber-600 mt-0.5">
                        {formatCurrency(selectedInvoice.balanceDue)}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Payment Amount (₹) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={selectedInvoice?.balanceDue}
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 font-mono font-bold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Payment Method *
                    </label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value as any)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="card">Card</option>
                      <option value="credit">Credit</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Transaction Ref / UTR
                  </label>
                  <input
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="Optional UTR / Receipt #"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 font-mono text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Partial installment received"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRecordOpen(false)}
                    className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg disabled:opacity-50"
                  >
                    {submitting ? "Saving..." : "Record Transaction"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Void / Delete Payment Confirmation Modal */}
      {isVoidOpen && paymentToVoid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  Void / Delete Payment Transaction
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reverse an incorrectly recorded payment transaction with an immutable audit trail.
                </p>
              </div>
            </div>

            {/* Financial Details Card */}
            <div className="my-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Invoice Number:</span>
                <span className="font-mono font-bold text-slate-900">{paymentToVoid.invoiceNumber}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Customer:</span>
                <span className="font-semibold text-slate-800">{paymentToVoid.customerName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Payment Amount:</span>
                <span className="font-mono font-bold text-rose-600 text-sm">
                  {formatCurrency(paymentToVoid.amount)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Recorded Mode &amp; Date:</span>
                <span className="font-mono text-slate-700">
                  {String(paymentToVoid.paymentMode).toUpperCase()} &bull; {formatDateTime(paymentToVoid.paymentDate || paymentToVoid.createdAt)}
                </span>
              </div>
              {paymentToVoid.transactionRef && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Reference / UTR:</span>
                  <span className="font-mono text-slate-700">{paymentToVoid.transactionRef}</span>
                </div>
              )}
            </div>

            {/* Financial Rule Notice */}
            <div className="p-3 mb-4 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-amber-900">
                <span>Financial Impact:</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-amber-950/80">
                <li>Total paid for this invoice will decrease by {formatCurrency(paymentToVoid.amount)}.</li>
                <li>Invoice outstanding balance and customer ledger balance will increase accordingly.</li>
                <li>Payment reminders will be automatically reactivated if balance becomes &gt; ₹0.</li>
                <li>This transaction is preserved in audit logs and never permanently erased.</li>
              </ul>
            </div>

            <form onSubmit={handleConfirmVoid} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Reason for Deletion / Voiding *
                </label>
                <textarea
                  required
                  rows={3}
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="e.g. Incorrect bank account selected, customer cheque bounced, duplicated receipt entry..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={voiding}
                  onClick={() => {
                    setIsVoidOpen(false);
                    setPaymentToVoid(null);
                  }}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voiding || !voidReason.trim()}
                  className="px-5 py-2 font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-lg disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {voiding ? "Voiding Payment..." : "Confirm Void / Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
