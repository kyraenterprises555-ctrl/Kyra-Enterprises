import { NextResponse } from "next/server";
import { DataService } from "@/lib/db-store";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await props.params;
    if (!id) {
      return NextResponse.json({ error: "Purchase ID is required" }, { status: 400 });
    }

    const purchase = await DataService.getPurchaseById(id);
    if (!purchase) {
      return NextResponse.json({ error: "Purchase not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, purchase });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch purchase";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role === "billing_staff") {
      return NextResponse.json({ error: "Manager or Admin access required" }, { status: 403 });
    }

    const { id } = await props.params;
    if (!id) {
      return NextResponse.json({ error: "Purchase ID is required" }, { status: 400 });
    }

    const body = await request.json();
    const { supplierName, supplierGstin, supplierPhone, items, notes, purchaseDate } = body;

    if (!supplierName || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Supplier name and at least one purchase item are required" },
        { status: 400 }
      );
    }

    const updatedPurchase = await DataService.updatePurchase(
      id,
      {
        supplierName,
        supplierGstin,
        supplierPhone,
        items,
        notes,
        purchaseDate,
      },
      { userId: user.userId, userName: user.name }
    );

    await recordAuditLog({
      action: "PURCHASE_UPDATED",
      entity: "Purchase",
      entityId: String(updatedPurchase._id),
      performedBy: { userId: user.userId, userName: user.name, role: user.role },
      details: {
        purchaseNumber: updatedPurchase.purchaseNumber,
        supplierName: updatedPurchase.supplierName,
        totalAmount: updatedPurchase.totalAmount,
        itemsCount: updatedPurchase.items?.length,
      },
    });

    return NextResponse.json({ success: true, purchase: updatedPurchase });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update purchase";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role === "billing_staff") {
      return NextResponse.json(
        { error: "Forbidden: Manager or Admin access required to delete purchase records" },
        { status: 403 }
      );
    }

    const { id } = await props.params;
    if (!id) {
      return NextResponse.json({ error: "Purchase ID is required" }, { status: 400 });
    }

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const reason = (body.reason || body.voidReason || "").trim();
    if (!reason) {
      return NextResponse.json(
        { error: "A deletion reason is required to void/delete a purchase record" },
        { status: 400 }
      );
    }

    const cancelledPurchase = await DataService.deletePurchase(id, reason, {
      userId: user.userId,
      userName: user.name,
    });

    await recordAuditLog({
      action: "PURCHASE_DELETED",
      entity: "Purchase",
      entityId: String(cancelledPurchase._id),
      performedBy: { userId: user.userId, userName: user.name, role: user.role },
      details: {
        purchaseNumber: cancelledPurchase.purchaseNumber,
        supplierName: cancelledPurchase.supplierName,
        totalAmount: cancelledPurchase.totalAmount,
        reason,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Purchase cancelled and stock reversed successfully",
      purchase: cancelledPurchase,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete purchase";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
