export type Profile = {
  id: string; full_name: string | null; role: "customer" | "merchant" | "admin";
  business_name: string | null; telegram_chat_id: string | null;
};
export type Product = {
  id: string; merchant_id: string; name: string; description: string | null;
  category: string; original_price: number; discounted_price: number;
  discount_percent: number; quantity: number; image_url: string | null;
  expires_at: string | null; is_active: boolean; created_at: string;
  merchant?: { business_name: string | null };
};
export type Order = {
  id: string; customer_id: string; merchant_id: string; status: string;
  total: number; pickup_code: string; created_at: string;
};