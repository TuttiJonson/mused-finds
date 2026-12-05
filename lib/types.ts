export const CATEGORIES = ["Clothing", "Shoes", "Bags", "Accessories", "Furniture"] as const;

export type Category = (typeof CATEGORIES)[number] | "Uncategorized";

export type Find = {
  id: string;
  url: string | null;
  url_normalized: string | null;
  source: string | null;
  name: string;
  price: number | null;
  currency: string | null;
  category: Category;
  tags: string[];
  image_path: string | null;
  created_at: string;
};

export type Collection = { id: string; name: string; is_shared: boolean };

export type Link = { collection_id: string; find_id: string };

export const FIND_COLUMNS =
  "id, url, url_normalized, source, name, price, currency, category, tags, image_path, created_at";

export const CURRENCIES = [
  { code: "USD", label: "$ USD" },
  { code: "EUR", label: "€ EUR" },
  { code: "GBP", label: "£ GBP" },
  { code: "HKD", label: "HK$ HKD" },
] as const;
