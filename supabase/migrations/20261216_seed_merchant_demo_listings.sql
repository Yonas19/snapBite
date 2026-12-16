CREATE OR REPLACE FUNCTION public.seed_merchant_demo_products(p_merchant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_merchant_id
      AND role = 'merchant'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.products (
    merchant_id,
    name,
    description,
    category,
    original_price,
    discounted_price,
    discount_percent,
    quantity,
    image_url,
    expires_at,
    is_active
  )
  SELECT
    p_merchant_id,
    starter.name,
    starter.description,
    starter.category,
    starter.original_price,
    starter.discounted_price,
    starter.discount_percent,
    starter.quantity,
    starter.image_url,
    current_date + starter.expiration_days,
    true
  FROM (
    VALUES
      (
        'Fresh Harvest Bowl',
        'Prepared Food',
        'Demo starter listing. The food details and photo are illustrative; confirm ingredients, allergens, freshness, price, quantity, and pickup details before fulfilling reservations.',
        34.00::numeric,
        17.00::numeric,
        50.00::numeric,
        4,
        '/products/harvest-bowl.jpg',
        1
      ),
      (
        'Seasonal Produce Saver Bag',
        'Groceries',
        'Demo starter listing. The food details and photo are illustrative; confirm contents, freshness, price, quantity, and pickup details before fulfilling reservations.',
        28.00::numeric,
        14.00::numeric,
        50.00::numeric,
        5,
        '/products/organic-produce.jpg',
        2
      )
  ) AS starter(
    name,
    category,
    description,
    original_price,
    discounted_price,
    discount_percent,
    quantity,
    image_url,
    expiration_days
  )
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.products existing
    WHERE existing.merchant_id = p_merchant_id
      AND existing.name = starter.name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.seed_merchant_demo_products(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.seed_merchant_demo_products_for_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.role = 'merchant' THEN
    PERFORM public.seed_merchant_demo_products(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.seed_merchant_demo_products_for_profile() FROM PUBLIC;

DROP TRIGGER IF EXISTS seed_merchant_demo_products_on_profile ON public.profiles;
CREATE TRIGGER seed_merchant_demo_products_on_profile
AFTER INSERT OR UPDATE OF role ON public.profiles
FOR EACH ROW
WHEN (NEW.role = 'merchant')
EXECUTE FUNCTION public.seed_merchant_demo_products_for_profile();

DO $$
DECLARE
  merchant_record record;
BEGIN
  FOR merchant_record IN
    SELECT id
    FROM public.profiles
    WHERE role = 'merchant'
  LOOP
    PERFORM public.seed_merchant_demo_products(merchant_record.id);
  END LOOP;
END;
$$;

