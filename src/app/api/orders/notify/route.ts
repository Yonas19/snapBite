import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type OrderItem = {
  quantity: number;
  unit_price: number;
  products: { name: string }[] | { name: string } | null;
};

export async function POST(req: Request) {
  const session = await createClient();
  const {
    data: { user },
  } = await session.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body: unknown = await req.json();
  const orderId =
    body && typeof body === "object" && "orderId" in body
      ? body.orderId
      : undefined;
  if (typeof orderId !== "string") {
    return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order, error: orderError } = await admin
    .from("orders")
    .select(
      "id,merchant_id,total,customer_id,pickup_code,created_at,order_items(quantity,unit_price,products(name))"
    )
    .eq("id", orderId)
    .single();

  if (orderError || !order || order.customer_id !== user.id) {
    if (orderError) {
      console.error("Order lookup for Telegram notification failed", {
        code: orderError.code,
        message: orderError.message,
      });
    }
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const { data: merchant, error: merchantError } = await admin
    .from("profiles")
    .select("business_name,telegram_chat_id")
    .eq("id", order.merchant_id)
    .maybeSingle();

  if (merchantError) {
    console.error("Merchant lookup for Telegram notification failed", {
      code: merchantError.code,
      message: merchantError.message,
    });
    return NextResponse.json(
      { error: "Could not load merchant notification settings" },
      { status: 500 }
    );
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!merchant?.telegram_chat_id || !botToken) {
    return NextResponse.json({
      ok: true,
      telegramNotified: false,
      reason: !botToken ? "bot_not_configured" : "merchant_not_linked",
    });
  }

  const { data: customer, error: customerError } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", order.customer_id)
    .maybeSingle();
  if (customerError) {
    console.error("Customer name lookup for Telegram notification failed", {
      code: customerError.code,
      message: customerError.message,
    });
  }

  const items = (order.order_items as OrderItem[] | null) ?? [];
  const itemDetails = items
    .map((item, index) => {
      const product = Array.isArray(item.products)
        ? item.products[0]
        : item.products;
      const itemName = (product?.name ?? "SnapBite listing")
        .replace(/[\r\n]/g, " ")
        .trim()
        .slice(0, 100);
      const unitPrice = Number(item.unit_price);
      return [
        `${index + 1}. ${itemName}`,
        `   🔢 Quantity: ${item.quantity}`,
        `   💵 Unit price: AED ${unitPrice.toFixed(2)}`,
        `   🧾 Subtotal: AED ${(unitPrice * item.quantity).toFixed(2)}`,
      ].join("\n");
    })
    .join("\n\n");
  const customerName =
    customer?.full_name?.replace(/[\r\n]/g, " ").trim().slice(0, 80) ||
    "SnapBite customer";
  const message = [
    "🛒 SNAPBITE · NEW ORDER",
    `🏪 Shop: ${merchant.business_name || "Your shop"}`,
    `👤 Customer: ${customerName}`,
    "",
    "🍽️ ITEMS",
    itemDetails || "Item details unavailable",
    "",
    `💰 TOTAL: AED ${Number(order.total).toFixed(2)}`,
    `🎟️ PICKUP CODE: ${order.pickup_code}`,
    `🆔 ORDER: #${order.id.slice(0, 8)}`,
    `🕒 PLACED: ${new Date(order.created_at).toLocaleString("en-AE", {
      timeZone: "Asia/Dubai",
    })}`,
  ].join("\n");

  let telegramResponse: Response;
  try {
    telegramResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: merchant.telegram_chat_id, text: message }),
      }
    );
  } catch {
    console.error("Telegram order notification request failed");
    return NextResponse.json(
      { error: "Order placed, but Telegram notification failed" },
      { status: 502 }
    );
  }

  const telegramResult = await telegramResponse.json().catch(() => null);
  if (!telegramResponse.ok || telegramResult?.ok !== true) {
    console.error("Telegram rejected order notification", {
      status: telegramResponse.status,
    });
    return NextResponse.json(
      { error: "Order placed, but Telegram notification failed" },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, telegramNotified: true });
}
