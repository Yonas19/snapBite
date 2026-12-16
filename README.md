# SnapBite PWA

A starter MVP for a surplus-food marketplace: customer listings and reservations, merchant dashboard, Supabase Auth/DB, QR pickup tickets, Telegram merchant notifications, donation records, and optional AI food-safety guidance.

## 1. Requirements
- Node.js 20.9+
- A Supabase project
- Telegram bot (optional)
- OpenAI API key (optional)

## 2. Install
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open http://localhost:3000.

Fill `.env.local` with your **rotated** Supabase URL and anon key. Add the service-role key only to the server-side environment. Never commit `.env.local`.

## 3. Database
In Supabase Dashboard → SQL Editor, run `supabase/schema.sql`.
Then run `supabase/migrations/20261216_seed_merchant_demo_listings.sql`. This
backfills two clearly labeled starter listings for each existing merchant and
automatically adds them when future merchant profiles are created or promoted.
The listings include local product images and can be reserved; merchants should
confirm or replace the illustrative food, ingredient, price, quantity, and
pickup details before fulfilling reservations.

For an existing project where the schema was already applied, run these grants once so the customer, merchant, and server-side workflows can access their tables (RLS policies still control row access):
```sql
grant select on table public.profiles to authenticated;
grant select on table public.products to anon, authenticated;
grant select, insert on table public.products to authenticated;
grant select, insert on table public.orders to authenticated;
grant update (status) on table public.orders to authenticated;
grant select, insert on table public.order_items to authenticated;
grant select, insert on table public.donations to authenticated;
grant select on table public.profiles, public.products, public.orders, public.order_items to service_role;
grant insert on table public.profiles to service_role;
grant update (role, telegram_chat_id) on table public.profiles to service_role;
grant insert on table public.products to service_role;

update public.profiles p
set role = 'merchant'
from auth.users u
where p.id = u.id
  and u.raw_user_meta_data->>'role' = 'merchant'
  and p.role = 'customer';

drop policy if exists "merchant manages own products" on public.products;
drop policy if exists "merchant creates own products" on public.products;
create policy "merchant creates own products" on public.products for insert to authenticated
with check (
  merchant_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'merchant')
);

drop policy if exists "customer creates own orders" on public.orders;
create policy "customer creates own orders" on public.orders for insert to authenticated
with check (
  customer_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'customer')
);

drop policy if exists "merchant updates own orders" on public.orders;
create policy "merchant updates own orders" on public.orders for update to authenticated
using (
  merchant_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'merchant')
)
with check (
  merchant_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'merchant')
);

drop policy if exists "merchant creates donations" on public.donations;
create policy "merchant creates donations" on public.donations for insert to authenticated
with check (
  merchant_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'merchant')
);
```

In Authentication → URL Configuration, set Site URL to `http://localhost:3000` and add your deployed URL later. For development, you may disable email confirmation; for production, keep it enabled and configure SMTP.
An existing account can enter merchant mode by choosing **Sign in → Shop / Cafe** on the login page. The merchant dashboard synchronizes that authenticated choice to the profile; the service-role profile grants above must be applied in existing projects.
In Database → Publications, enable Realtime for `orders` and `order_items` so merchant dashboards refresh when new orders arrive.

## 4. Telegram
1. Create/regenerate a bot with BotFather.
2. Set `TELEGRAM_BOT_TOKEN` and a long random `TELEGRAM_WEBHOOK_SECRET`.
3. In Supabase Storage, create a **public** bucket named `product-images`. Product photos are publicly viewable on the marketplace; uploads are performed server-side.
4. Deploy the app to a public HTTPS URL.
5. Register the webhook:
```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d "url=$NEXT_PUBLIC_APP_URL/api/telegram/webhook" \
  -d "secret_token=$TELEGRAM_WEBHOOK_SECRET"
```
6. Sign up as a merchant, open the bot, send `/start`, then `/link your-account@email.com`.

The bot can create listings and upload a JPEG, PNG, or WebP product photo (up to 10 MB) to the `product-images` bucket. At the description step, send the photo with an optional caption.

## 5. Demo subscription
Merchant demo subscription is available at `/subscribe` and activates a 30-day demo period without charging cards. Before launch, connect Stripe Checkout + customer portal and implement verified webhook events. Do not mark subscriptions active based only on a browser redirect.

## 6. PWA
The app includes a web manifest and installable metadata. For production push notifications, add a service worker + Web Push subscription storage and VAPID keys. Browser notifications require HTTPS and user permission. Telegram notifications are sent to linked merchants when a customer places an order. Merchant dashboards subscribe to Supabase Realtime inserts and can play an alert sound / browser notification (permission required).

## 7. Important MVP limitations before real customers
- Orders currently reserve one product per order. Multi-item cart and atomic stock decrement need a database RPC.
- Configure server-side notification dispatch after order creation (Supabase Database Webhook or a trusted server action). Never put the service-role key in client code.
- Add merchant verification, subscription enforcement, image storage policies, cancellation/refund rules, delivery/pickup windows, audit logs and admin moderation.
- Food-safety AI gives general information only. It cannot inspect or certify a product as safe. Keep date, temperature, allergen and handling information visible.
- Donation records are created, but recipient matching and collection scheduling are not implemented.
- Ensure your business follows local food handling, donation, consumer protection and privacy requirements.

## 8. Suggested next build steps
1. Atomic multi-item cart + stock reservation RPC.
2. Stripe monthly subscription and verified webhook.
3. Telegram photo + caption listing flow and order status commands.
4. Realtime merchant order updates, browser notification permission and sound toggle.
5. Donation partner/recipient workflow and admin panel.
# snapBite
