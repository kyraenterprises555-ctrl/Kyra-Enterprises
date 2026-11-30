import { NextResponse } from "next/server";
import { DataService } from "@/lib/db-store";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { voidPaymentSchema } from "@/lib/validations";

export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Only authorized Admin users can delete or void payment transactions" },
        { status: 403 }
      );
    }

    const { id } = await props.params;
    if (!id) {
      return NextResponse.json({ error: "Payment ID is required" }, { status: 400 });
    }

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const parsed = voidPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "A deletion reason is required" },
        { status: 400 }
      );
    }

    const result = await DataService.voidPayment(id, {
      voidReason: parsed.data.voidReason,
      user: {
        userId: user.userId,
        userName: user.name,
        role: user.role,
      },
    });

    await recordAuditLog({
      action: "PAYMENT_VOIDED",
      entity: "Payment",
      entityId: id,
      performedBy: { userId: user.userId, userName: user.name, role: user.role },
      details: {
        invoiceNumber: result.payment.invoiceNumber,
        voidedAmount: result.payment.amount,
        voidReason: parsed.data.voidReason,
        newBalanceDue: result.invoice?.balanceDue,
        newTotalPaid: result.invoice?.amountPaid,
        customerName: result.payment.customerName,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Payment of ₹${result.payment.amount} for ${result.payment.invoiceNumber} has been voided. Outstanding balance updated to ₹${result.invoice?.balanceDue ?? 0}.`,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to void payment";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
