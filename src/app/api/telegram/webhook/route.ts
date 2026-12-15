import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type DraftListing = {
  step:
    | "awaiting_link_email"
    | "name"
    | "category"
    | "original_price"
    | "discount_percent"
    | "quantity"
    | "description"
    | "confirm"
    | "asking_question";
  merchantId?: string;
  businessName?: string;
  name?: string;
  category?: string;
  original_price?: number;
  discount_percent?: number;
  quantity?: number;
  description?: string;
  image_url?: string;
};

// In-memory conversation state per Telegram chat ID
const sessions = new Map<string, DraftListing>();

const CATEGORIES = [
  "Prepared Food",
  "Bakery",
  "Groceries",
  "Drinks",
  "Dairy",
  "Snacks",
  "Other",
];

type InlineButton = { text: string; callback_data: string };

const PRODUCT_IMAGE_BUCKET = "product-images";
const MAX_PRODUCT_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES: Record<string, { extension: string; contentType: string }> = {
  "image/jpeg": { extension: "jpg", contentType: "image/jpeg" },
  "image/png": { extension: "png", contentType: "image/png" },
  "image/webp": { extension: "webp", contentType: "image/webp" },
};

async function tg(
  method: string,
  payload: Record<string, unknown>
): Promise<any> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json().catch(() => null);
}

async function uploadTelegramProductPhoto(fileId: string, merchantId: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Telegram bot token is not configured");

  let fileInfo;
  try {
    fileInfo = await tg("getFile", { file_id: fileId });
  } catch {
    throw new Error("Telegram file lookup failed");
  }

  const filePath = fileInfo?.result?.file_path;
  if (fileInfo?.ok !== true || typeof filePath !== "string") {
    throw new Error("Telegram did not provide a downloadable photo");
  }

  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
  } catch {
    throw new Error("Telegram photo download failed");
  }
  if (!response.ok) throw new Error(`Telegram photo download failed (${response.status})`);

  const responseType = response.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  const pathExtension = filePath.split(".").pop()?.toLowerCase();
  const imageType =
    IMAGE_TYPES[responseType ?? ""] ??
    Object.values(IMAGE_TYPES).find((type) => type.extension === pathExtension);
  if (!imageType) throw new Error("Photo must be JPEG, PNG, or WebP");

  const contentLength = Number(response.headers.get("content-length"));
  if (contentLength > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error("Photo exceeds the 10 MB limit");
  }

  const image = await response.arrayBuffer();
  if (image.byteLength > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error("Photo exceeds the 10 MB limit");
  }

  const storage = createAdminClient().storage.from(PRODUCT_IMAGE_BUCKET);
  const storagePath = `${merchantId}/${crypto.randomUUID()}.${imageType.extension}`;
  const { error } = await storage.upload(storagePath, image, {
    contentType: imageType.contentType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);

  return storage.getPublicUrl(storagePath).data.publicUrl;
}

async function send(
  chatId: string,
  text: string,
  buttons?: InlineButton[][]
) {
  return tg("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
}

async function answerCallback(callbackQueryId: string, text?: string) {
  return tg("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
  });
}

function mainMenuButtons(): InlineButton[][] {
  return [
    [{ text: "✨ Post a New Listing", callback_data: "new_listing" }],
    [
      { text: "🔗 Link Merchant Account", callback_data: "prompt_link" },
      { text: "📋 My Listings", callback_data: "my_listings" },
    ],
    [{ text: "❓ How It Works / Ask Question", callback_data: "ask_help" }],
  ];
}

function escapeHtml(str: string) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function buildPreviewText(draft: DraftListing) {
  const orig = draft.original_price ?? 0;
  const disc = draft.discount_percent ?? 0;
  const finalPrice = (orig * (1 - disc / 100)).toFixed(2);
  return [
    "✨ <b>Post-Ready Listing Preview</b>",
    "",
    `🏷️ <b>${escapeHtml(draft.name ?? "")}</b>`,
    `📂 Category: <b>${escapeHtml(draft.category ?? "Other")}</b>`,
    `💰 Price: <b>AED ${finalPrice}</b> <s>AED ${orig.toFixed(2)}</s> (${disc}% OFF)`,
    `📦 Quantity: <b>${draft.quantity ?? 1} available</b>`,
    draft.description
      ? `📝 ${escapeHtml(draft.description)}`
      : "📝 <i>No description added</i>",
    draft.image_url ? "📸 Photo attached" : "",
    "",
    "Tap <b>Confirm & Publish</b> to post this live on GoodAgain!",
  ]
    .filter(Boolean)
    .join("\n");
}

async function getLinkedMerchant(chatId: string) {
  const s = createAdminClient();
  const { data } = await s
    .from("profiles")
    .select("id,email,business_name,role")
    .eq("telegram_chat_id", chatId)
    .eq("role", "merchant")
    .single();
  return data;
}

async function linkMerchantByEmail(chatId: string, emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const emailPattern = email.replace(/[\\%_]/g, "\\$&");
  const s = createAdminClient();
  const { data: user, error } = await s
    .from("profiles")
    .select("id,role,business_name")
    .ilike("email", emailPattern)
    .eq("role", "merchant")
    .maybeSingle();

  if (error) {
    console.error("Telegram merchant lookup failed", {
      code: error.code,
      message: error.message,
    });
    await send(
      chatId,
      "❌ I couldn't check your shop account right now. Please try again later."
    );
    return false;
  }

  if (!user) {
    await send(
      chatId,
      "❌ Merchant account not found for that email.\n\nPlease sign up on the GoodAgain website as a <b>Shop / Cafe</b> first, then try linking again.",
      [[{ text: "🔗 Try Another Email", callback_data: "prompt_link" }]]
    );
    return false;
  }

  const { data: linked, error: linkError } = await s
    .from("profiles")
    .update({ telegram_chat_id: chatId })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();

  if (linkError || !linked) {
    console.error("Telegram merchant link update failed", {
      code: linkError?.code,
      message: linkError?.message ?? "No profile row was updated",
    });
    await send(
      chatId,
      "❌ I found your shop account but couldn't link it right now. Please try again later."
    );
    return false;
  }

  sessions.delete(chatId);
  await send(
    chatId,
    `✅ <b>Connected!</b> Your Telegram is now linked to <b>${escapeHtml(user.business_name || email)}</b>.\n\nYou'll get instant order alerts here and can post new surplus listings anytime!`,
    mainMenuButtons()
  );
  return true;
}

async function startListingWizard(chatId: string) {
  const merchant = await getLinkedMerchant(chatId);
  if (!merchant) {
    sessions.set(chatId, { step: "awaiting_link_email" });
    await send(
      chatId,
      "🔗 <b>Link your shop first!</b>\n\nReply with your GoodAgain merchant email address (or send <code>/link you@shop.com</code>) so we know which shop to publish to.",
      [[{ text: "❌ Cancel", callback_data: "cancel_listing" }]]
    );
    return;
  }

  sessions.set(chatId, {
    step: "name",
    merchantId: merchant.id,
    businessName: merchant.business_name ?? undefined,
  });

  await send(
    chatId,
    `🛒 <b>New Listing for ${escapeHtml(merchant.business_name || "your shop")}</b>\n\n<b>1/6 ·</b> What food item or surplus bag are you listing?\n<i>(Example: Morning Croissant Box)</i>`,
    [[{ text: "❌ Cancel", callback_data: "cancel_listing" }]]
  );
}

async function answerMerchantQuestion(chatId: string, question: string) {
  const key = process.env.OPENAI_API_KEY;
  if (key) {
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "You are the GoodAgain Merchant Assistant on Telegram. Help restaurant and shop owners list surplus food, set discounts, handle QR code pickups, and donate surplus items. Keep answers short, friendly, and practical.",
            },
            { role: "user", content: question.slice(0, 500) },
          ],
          temperature: 0.3,
        }),
      });
      const d = await r.json();
      const reply = d.choices?.[0]?.message?.content;
      if (reply) {
        await send(chatId, `🤖 ${escapeHtml(reply)}`, mainMenuButtons());
        return;
      }
    } catch {
      // Fall back to built-in FAQ below
    }
  }

  await send(
    chatId,
    [
      "🌱 <b>GoodAgain Merchant Guide</b>",
      "",
      "• <b>Posting listings:</b> Tap <b>Post a New Listing</b> and answer 6 quick questions (name, category, price, discount %, quantity, description/photo). You'll preview and confirm before it goes live!",
      "• <b>QR Pickups:</b> When a customer reserves an item, you receive an instant alert here and in your Merchant Dashboard. Scan/verify their pickup code at handover.",
      "• <b>Discounts:</b> Most shops offer <b>40%–70% OFF</b> so surplus food sells fast before closing.",
    ].join("\n"),
    mainMenuButtons()
  );
}

export async function GET() {
  return NextResponse.json({ ok: true, bot: "GoodAgain Merchant Bot" });
}

export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret && req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const update = await req.json();

  // 1. Handle inline button taps (callback_query)
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = String(cq.message?.chat?.id ?? "");
    const data = String(cq.data ?? "");
    await answerCallback(cq.id);
    if (!chatId) return NextResponse.json({ ok: true });

    if (data === "new_listing") {
      await startListingWizard(chatId);
      return NextResponse.json({ ok: true });
    }

    if (data === "prompt_link") {
      sessions.set(chatId, { step: "awaiting_link_email" });
      await send(
        chatId,
        "🔗 Send your GoodAgain merchant email address to link your shop:",
        [[{ text: "❌ Cancel", callback_data: "cancel_listing" }]]
      );
      return NextResponse.json({ ok: true });
    }

    if (data === "ask_help") {
      sessions.set(chatId, { step: "asking_question" });
      await send(
        chatId,
        "❓ <b>Ask me anything</b> about GoodAgain (pricing, QR pickup, donations, or how listings work), or tap below to start posting:",
        [
          [{ text: "✨ Post a New Listing", callback_data: "new_listing" }],
          [{ text: "🔙 Main Menu", callback_data: "main_menu" }],
        ]
      );
      return NextResponse.json({ ok: true });
    }

    if (data === "main_menu") {
      sessions.delete(chatId);
      await send(
        chatId,
        "🌿 <b>GoodAgain Merchant Bot</b>\nWhat would you like to do?",
        mainMenuButtons()
      );
      return NextResponse.json({ ok: true });
    }

    if (data === "my_listings") {
      const merchant = await getLinkedMerchant(chatId);
      if (!merchant) {
        await send(
          chatId,
          "🔗 Link your merchant account first to see your active listings.",
          [[{ text: "🔗 Link Merchant Account", callback_data: "prompt_link" }]]
        );
        return NextResponse.json({ ok: true });
      }
      const s = createAdminClient();
      const { data: items } = await s
        .from("products")
        .select("name,discounted_price,quantity,is_active")
        .eq("merchant_id", merchant.id)
        .order("created_at", { ascending: false })
        .limit(8);

      if (!items || items.length === 0) {
        await send(
          chatId,
          "📦 You have no listings yet. Tap below to post your first surplus drop!",
          [[{ text: "✨ Post a New Listing", callback_data: "new_listing" }]]
        );
        return NextResponse.json({ ok: true });
      }

      const lines = items.map(
        (p) =>
          `• <b>${escapeHtml(p.name)}</b> — AED ${Number(p.discounted_price).toFixed(2)} (${p.quantity} left)`
      );
      await send(
        chatId,
        `📋 <b>Your Recent Listings</b>\n\n${lines.join("\n")}`,
        mainMenuButtons()
      );
      return NextResponse.json({ ok: true });
    }

    if (data === "cancel_listing") {
      sessions.delete(chatId);
      await send(chatId, "Cancelled. Back to the main menu:", mainMenuButtons());
      return NextResponse.json({ ok: true });
    }

    const draft = sessions.get(chatId);

    if (data.startsWith("cat:") && draft) {
      draft.category = data.slice(4);
      draft.step = "original_price";
      sessions.set(chatId, draft);
      await send(
        chatId,
        `📂 Category: <b>${escapeHtml(draft.category)}</b>\n\n<b>3/6 ·</b> What is the original price in AED?\n<i>(Example: 40)</i>`,
        [[{ text: "❌ Cancel", callback_data: "cancel_listing" }]]
      );
      return NextResponse.json({ ok: true });
    }

    if (data.startsWith("disc:") && draft) {
      draft.discount_percent = Number(data.slice(5));
      draft.step = "quantity";
      sessions.set(chatId, draft);
      await send(
        chatId,
        `🏷️ Discount: <b>${draft.discount_percent}% OFF</b>\n\n<b>5/6 ·</b> How many portions/bags are available?`,
        [
          [
            { text: "1", callback_data: "qty:1" },
            { text: "3", callback_data: "qty:3" },
            { text: "5", callback_data: "qty:5" },
            { text: "10", callback_data: "qty:10" },
          ],
          [{ text: "❌ Cancel", callback_data: "cancel_listing" }],
        ]
      );
      return NextResponse.json({ ok: true });
    }

    if (data.startsWith("qty:") && draft) {
      draft.quantity = Number(data.slice(4));
      draft.step = "description";
      sessions.set(chatId, draft);
      await send(
        chatId,
        "📦 Quantity saved!\n\n<b>6/6 ·</b> Add a short description (or send a photo with a caption), or tap <b>Skip</b>:",
        [
          [{ text: "⏭️ Skip Description", callback_data: "skip_desc" }],
          [{ text: "❌ Cancel", callback_data: "cancel_listing" }],
        ]
      );
      return NextResponse.json({ ok: true });
    }

    if (data === "skip_desc" && draft) {
      draft.description = "";
      draft.step = "confirm";
      sessions.set(chatId, draft);
      await send(chatId, buildPreviewText(draft), [
        [{ text: "✅ Confirm & Publish", callback_data: "confirm_publish" }],
        [
          { text: "✏️ Start Over", callback_data: "new_listing" },
          { text: "❌ Cancel", callback_data: "cancel_listing" },
        ],
      ]);
      return NextResponse.json({ ok: true });
    }

    if (data === "skip_photo" && draft) {
      draft.step = "confirm";
      sessions.set(chatId, draft);
      await send(chatId, buildPreviewText(draft), [
        [{ text: "✅ Confirm & Publish", callback_data: "confirm_publish" }],
        [
          { text: "✏️ Start Over", callback_data: "new_listing" },
          { text: "❌ Cancel", callback_data: "cancel_listing" },
        ],
      ]);
      return NextResponse.json({ ok: true });
    }

    if (data === "confirm_publish" && draft && draft.merchantId) {
      const orig = draft.original_price ?? 0;
      const disc = draft.discount_percent ?? 0;
      const discounted = Number((orig * (1 - disc / 100)).toFixed(2));
      const s = createAdminClient();
      const { error } = await s.from("products").insert({
        merchant_id: draft.merchantId,
        name: draft.name,
        description: draft.description || null,
        category: draft.category || "Other",
        original_price: orig,
        discount_percent: disc,
        discounted_price: discounted,
        quantity: draft.quantity ?? 1,
        image_url: draft.image_url || null,
        is_active: true,
      });

      sessions.delete(chatId);
      if (error) {
        await send(
          chatId,
          `❌ Could not publish listing: ${escapeHtml(error.message)}`,
          mainMenuButtons()
        );
        return NextResponse.json({ ok: true });
      }

      await send(
        chatId,
        `🎉 <b>Published!</b>\n\n<b>${escapeHtml(draft.name ?? "")}</b> is now live on GoodAgain for <b>AED ${discounted.toFixed(2)}</b>.`,
        mainMenuButtons()
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  }

  // 2. Handle regular messages & photos
  const msg = update.message;
  if (!msg?.chat?.id) return NextResponse.json({ ok: true });

  const chatId = String(msg.chat.id);
  const text = String(msg.text ?? msg.caption ?? "").trim();

  if (text === "/start") {
    sessions.delete(chatId);
    await send(
      chatId,
      [
        "🌱 <b>Welcome to GoodAgain Merchant Bot!</b>",
        "",
        "I help your restaurant or shop turn daily surplus food into instant pickups — right from Telegram:",
        "1️⃣ <b>Link your shop</b> once with your merchant email",
        "2️⃣ <b>Post listings</b> in 60 seconds via guided questions",
        "3️⃣ <b>Get instant alerts</b> whenever a customer reserves a QR ticket",
        "",
        "Tap a button below to get started!",
      ].join("\n"),
      mainMenuButtons()
    );
    return NextResponse.json({ ok: true });
  }

  if (text.startsWith("/link ")) {
    await linkMerchantByEmail(chatId, text.slice(6));
    return NextResponse.json({ ok: true });
  }

  if (text === "/new") {
    await startListingWizard(chatId);
    return NextResponse.json({ ok: true });
  }

  if (text === "/help") {
    await answerMerchantQuestion(chatId, "How does GoodAgain work?");
    return NextResponse.json({ ok: true });
  }

  const draft = sessions.get(chatId);

  if (draft?.step === "awaiting_link_email" && text) {
    await linkMerchantByEmail(chatId, text);
    return NextResponse.json({ ok: true });
  }

  if (draft?.step === "asking_question" && text) {
    sessions.delete(chatId);
    await answerMerchantQuestion(chatId, text);
    return NextResponse.json({ ok: true });
  }

  if (draft?.step === "name" && text) {
    draft.name = text;
    draft.step = "category";
    sessions.set(chatId, draft);
    const catRows: InlineButton[][] = [
      [
        { text: "🍱 Prepared Food", callback_data: "cat:Prepared Food" },
        { text: "🥐 Bakery", callback_data: "cat:Bakery" },
      ],
      [
        { text: "🥑 Groceries", callback_data: "cat:Groceries" },
        { text: "🧋 Drinks", callback_data: "cat:Drinks" },
      ],
      [
        { text: "🧀 Dairy", callback_data: "cat:Dairy" },
        { text: "🍪 Snacks", callback_data: "cat:Snacks" },
      ],
      [{ text: "🧺 Other", callback_data: "cat:Other" }],
    ];
    await send(
      chatId,
      `🏷️ Got it: <b>${escapeHtml(text)}</b>\n\n<b>2/6 ·</b> Choose a category:`,
      catRows
    );
    return NextResponse.json({ ok: true });
  }

  if (draft?.step === "category" && text) {
    const matched =
      CATEGORIES.find((c) => c.toLowerCase() === text.toLowerCase()) ?? "Other";
    draft.category = matched;
    draft.step = "original_price";
    sessions.set(chatId, draft);
    await send(
      chatId,
      `📂 Category: <b>${escapeHtml(matched)}</b>\n\n<b>3/6 ·</b> What is the original price in AED?`,
      [[{ text: "❌ Cancel", callback_data: "cancel_listing" }]]
    );
    return NextResponse.json({ ok: true });
  }

  if (draft?.step === "original_price") {
    const num = Number(text.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(num) || num <= 0) {
      await send(
        chatId,
        "Please enter a valid positive number for the original price (e.g. <code>40</code>)."
      );
      return NextResponse.json({ ok: true });
    }
    draft.original_price = num;
    draft.step = "discount_percent";
    sessions.set(chatId, draft);
    await send(
      chatId,
      `💵 Original price: <b>AED ${num.toFixed(2)}</b>\n\n<b>4/6 ·</b> Pick a discount % (or type a number 0–99):`,
      [
        [
          { text: "30% OFF", callback_data: "disc:30" },
          { text: "50% OFF", callback_data: "disc:50" },
          { text: "70% OFF", callback_data: "disc:70" },
        ],
        [{ text: "❌ Cancel", callback_data: "cancel_listing" }],
      ]
    );
    return NextResponse.json({ ok: true });
  }

  if (draft?.step === "discount_percent") {
    const disc = Number(text.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(disc) || disc < 0 || disc > 99) {
      await send(
        chatId,
        "Please enter a discount between <b>0</b> and <b>99</b> (or tap a button above)."
      );
      return NextResponse.json({ ok: true });
    }
    draft.discount_percent = disc;
    draft.step = "quantity";
    sessions.set(chatId, draft);
    await send(
      chatId,
      `🏷️ Discount: <b>${disc}% OFF</b>\n\n<b>5/6 ·</b> How many portions/bags are available?`,
      [
        [
          { text: "1", callback_data: "qty:1" },
          { text: "3", callback_data: "qty:3" },
          { text: "5", callback_data: "qty:5" },
          { text: "10", callback_data: "qty:10" },
        ],
        [{ text: "❌ Cancel", callback_data: "cancel_listing" }],
      ]
    );
    return NextResponse.json({ ok: true });
  }

  if (draft?.step === "quantity") {
    const qty = Math.floor(Number(text.replace(/[^0-9]/g, "")));
    if (!Number.isFinite(qty) || qty < 1) {
      await send(chatId, "Please enter a whole number of 1 or more.");
      return NextResponse.json({ ok: true });
    }
    draft.quantity = qty;
    draft.step = "description";
    sessions.set(chatId, draft);
    await send(
      chatId,
      "📦 Quantity saved!\n\n<b>6/6 ·</b> Add a short description (or send a photo with a caption), or tap <b>Skip</b>:",
      [
        [{ text: "⏭️ Skip Description", callback_data: "skip_desc" }],
        [{ text: "❌ Cancel", callback_data: "cancel_listing" }],
      ]
    );
    return NextResponse.json({ ok: true });
  }

  if (draft?.step === "description") {
    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      try {
        if (!draft.merchantId) throw new Error("Merchant account is not linked");
        const largest = msg.photo[msg.photo.length - 1];
        draft.image_url = await uploadTelegramProductPhoto(
          largest.file_id,
          draft.merchantId
        );
      } catch (error) {
        draft.description = text;
        console.error(
          "Telegram product image upload failed",
          error instanceof Error ? error.message : "Unknown error"
        );
        sessions.set(chatId, draft);
        await send(
          chatId,
          "❌ I couldn't upload that photo. Please try a JPEG, PNG, or WebP image under 10 MB, or skip the photo.",
          [
            [{ text: "⏭️ Continue Without Photo", callback_data: "skip_photo" }],
            [{ text: "❌ Cancel", callback_data: "cancel_listing" }],
          ]
        );
        return NextResponse.json({ ok: true });
      }
    }
    draft.description = text;
    draft.step = "confirm";
    sessions.set(chatId, draft);
    await send(chatId, buildPreviewText(draft), [
      [{ text: "✅ Confirm & Publish", callback_data: "confirm_publish" }],
      [
        { text: "✏️ Start Over", callback_data: "new_listing" },
        { text: "❌ Cancel", callback_data: "cancel_listing" },
      ],
    ]);
    return NextResponse.json({ ok: true });
  }

  // Outside a wizard: answer questions or show interactive menu
  if (text.includes("?") || /^(how|what|why|can|where|when)\b/i.test(text)) {
    await answerMerchantQuestion(chatId, text);
    return NextResponse.json({ ok: true });
  }

  await send(
    chatId,
    "🌿 Tap a button below to post a surplus listing, link your shop, or ask a question:",
    mainMenuButtons()
  );
  return NextResponse.json({ ok: true });
}
