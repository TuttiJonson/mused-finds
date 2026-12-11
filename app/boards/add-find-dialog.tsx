"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { parseUrl, normalizeUrl, sourceFromUrl } from "@/lib/source";
import { CATEGORIES, CURRENCIES, FIND_COLUMNS, MAX_NOTE, type Category, type Collection, type Find, type Subcategory } from "@/lib/types";
import { AlertIcon, CheckIcon } from "./icons";
import styles from "./board.module.css";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type Props = {
  userId: string;
  initialUrl: string;
  collections: Collection[];
  subcategories: Subcategory[];
  finds: Find[];
  defaultCollectionId: string | null;
  onSaved: (find: Find, collectionIds: string[]) => void;
  onOpenExisting: (id: string) => void;
  onClose: () => void;
};

type Note = { kind: "ok" | "warn"; text: string };

const REASONS: Record<string, string> = {
  blocked: "That site wouldn't let us read the page. Add the photo, name and price below.",
  not_found: "We couldn't find that page. Check the link, or add the details below.",
  unreadable: "We couldn't find product details on that page. Add them below.",
  unreachable: "We couldn't reach that page. Try again, or add the details below.",
};

export default function AddFindDialog({
  userId,
  initialUrl,
  collections,
  subcategories,
  finds,
  defaultCollectionId,
  onSaved,
  onOpenExisting,
  onClose,
}: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [url, setUrl] = useState(initialUrl);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [findNote, setFindNote] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState<Category>("Uncategorized");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [collectionIds, setCollectionIds] = useState<string[]>(defaultCollectionId ? [defaultCollectionId] : []);

  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fetchedPath, setFetchedPath] = useState<string | null>(null);
  const [fetchedPreview, setFetchedPreview] = useState<string | null>(null);

  const [errors, setErrors] = useState<{ url?: string; name?: string; price?: string; photo?: string }>({});
  const [note, setNote] = useState<Note | null>(null);
  const [serverError, setServerError] = useState("");
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);

  const savedRef = useRef(false);
  const fetchedPathRef = useRef<string | null>(null);
  const autoStarted = useRef(false);
  const urlField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchedPathRef.current = fetchedPath;
  }, [fetchedPath]);

  /** Close, throwing away any photo we downloaded but the user didn't keep. */
  const close = useCallback(() => {
    if (!savedRef.current && fetchedPathRef.current) {
      supabase.storage.from("product-images").remove([fetchedPathRef.current]);
    }
    onClose();
  }, [onClose, supabase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && !fetching && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, saving, fetching]);

  useEffect(() => {
    if (!file) return setFilePreview(null);
    const objectUrl = URL.createObjectURL(file);
    setFilePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function pickFile(f: File | null) {
    if (!f) return setFile(null);
    if (!f.type.startsWith("image/")) {
      setErrors((e) => ({ ...e, photo: "Please choose an image file." }));
      return;
    }
    if (f.size > MAX_IMAGE_BYTES) {
      setErrors((e) => ({ ...e, photo: "That photo is over 5 MB. Please choose a smaller one." }));
      return;
    }
    setErrors((e) => ({ ...e, photo: undefined }));
    setFile(f);
  }

  /* ---------- read the link ---------- */
  const fetchDetails = useCallback(
    async (rawUrl: string) => {
      setServerError("");
      setNote(null);
      const parsed = parseUrl(rawUrl);
      if (!parsed) {
        setErrors((e) => ({ ...e, url: "That doesn't look like a link. Paste the full address of the product page." }));
        return;
      }
      setErrors((e) => ({ ...e, url: undefined }));

      const existing = finds.find((f) => f.url_normalized === normalizeUrl(parsed));
      if (existing) {
        onOpenExisting(existing.id);
        return;
      }

      setFetching(true);
      try {
        const { data, error } = await supabase.functions.invoke("extract-product", {
          body: { url: parsed.toString() },
        });
        if (error || !data) throw error ?? new Error("No answer");

        if (!data.ok) {
          setNote({ kind: "warn", text: REASONS[data.reason] ?? REASONS.unreachable });
          return;
        }

        // A newer photo replaces the one from an earlier fetch.
        if (fetchedPathRef.current && fetchedPathRef.current !== data.image_path) {
          supabase.storage.from("product-images").remove([fetchedPathRef.current]);
        }
        setFetchedPath(data.image_path ?? null);
        setFile(null);
        if (data.image_path) {
          const { data: signed } = await supabase.storage.from("product-images").createSignedUrl(data.image_path, 3600);
          setFetchedPreview(signed?.signedUrl ?? null);
        } else {
          setFetchedPreview(null);
        }
        if (data.name) setName(data.name);
        if (data.price !== null && data.price !== undefined) {
          setPrice(String(data.price));
          if (data.currency) setCurrency(data.currency);
        }

        const missing = [!data.name && "name", data.price == null && "price", !data.image_path && "photo"].filter(Boolean);
        setNote(
          missing.length
            ? { kind: "warn", text: `We found some details, but not the ${missing.join(" or ")}. Please add what's missing.` }
            : { kind: "ok", text: "Found it. Check the details below, then save." },
        );
      } catch (err) {
        console.error("Reading the link failed:", err);
        setNote({
          kind: "warn",
          text: "We couldn't read that page right now. You can try again, or add the details below.",
        });
      } finally {
        setFetching(false);
      }
    },
    [finds, onOpenExisting, supabase],
  );

  // A link pasted into the board's paste bar is read straight away.
  useEffect(() => {
    if (autoStarted.current) return;
    autoStarted.current = true;
    if (initialUrl.trim()) fetchDetails(initialUrl);
    else urlField.current?.focus();
  }, [initialUrl, fetchDetails]);

  /* ---------- save ---------- */
  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    if (fetching) return;
    setServerError("");

    const next: typeof errors = {};
    let parsed: URL | null = null;
    if (url.trim()) {
      parsed = parseUrl(url);
      if (!parsed) next.url = "That doesn't look like a link. Paste the full address of the product page.";
    }
    if (!name.trim()) next.name = "Please give this find a name.";
    let priceValue: number | null = null;
    if (price.trim()) {
      priceValue = Number(price.replace(/,/g, ""));
      if (!Number.isFinite(priceValue) || priceValue < 0) next.price = "Enter the price as a number, like 48 or 48.50.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    const normalized = parsed ? normalizeUrl(parsed) : null;
    if (normalized) {
      const existing = finds.find((f) => f.url_normalized === normalized);
      if (existing) {
        onOpenExisting(existing.id);
        return;
      }
    }

    setSaving(true);
    const id = crypto.randomUUID();
    let imagePath: string | null = fetchedPath;
    let uploadedPath: string | null = null;

    try {
      if (file) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        uploadedPath = `${userId}/${id}.${ext || "jpg"}`;
        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(uploadedPath, file, { contentType: file.type });
        if (uploadError) throw uploadError;
        imagePath = uploadedPath;
      }

      const { data, error } = await supabase
        .from("finds")
        .insert({
          id,
          user_id: userId,
          url: parsed ? parsed.toString() : null,
          url_normalized: normalized,
          source: parsed ? sourceFromUrl(parsed) : null,
          name: name.trim(),
          price: priceValue,
          currency: priceValue === null ? null : currency,
          category,
          subcategory_id: subcategoryId || null,
          image_path: imagePath,
          note: findNote.trim() || null,
        })
        .select(FIND_COLUMNS)
        .single();

      if (error) {
        if (uploadedPath) await supabase.storage.from("product-images").remove([uploadedPath]);
        if (error.code === "23505") {
          setServerError("You already saved this link.");
          return;
        }
        throw error;
      }

      if (collectionIds.length) {
        const { error: linkError } = await supabase
          .from("collection_finds")
          .insert(collectionIds.map((collection_id) => ({ collection_id, find_id: id })));
        if (linkError) throw linkError;
      }

      // The user chose their own photo, so the downloaded one isn't needed.
      if (uploadedPath && fetchedPath) await supabase.storage.from("product-images").remove([fetchedPath]);

      savedRef.current = true;
      onSaved(data as Find, collectionIds);
    } catch (err) {
      const e = err as { message?: string; code?: string; details?: string; hint?: string } | null;
      console.error(
        `Save find failed: ${e?.message ?? "unknown"} | code=${e?.code ?? "-"} | details=${e?.details ?? "-"} | hint=${e?.hint ?? "-"}`,
      );
      const detail =
        err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
      setServerError(
        `We couldn't save that. Your details are still here, so you can try again.${detail ? ` (${detail})` : ""}`,
      );
    } finally {
      setSaving(false);
    }
  }

  const categorySubs = subcategories.filter((s) => s.category === category);
  const preview = filePreview ?? fetchedPreview;
  const busy = saving || fetching;
  const saveLabel = category === "Uncategorized" ? "Save find" : `Save to ${category}`;
  const currencyOptions = CURRENCIES.some((c) => c.code === currency)
    ? CURRENCIES
    : [...CURRENCIES, { code: currency, label: currency }];

  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && !busy && close()}>
      <form className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="add-title" onSubmit={save} noValidate>
        <h2 id="add-title" className="heading" style={{ fontSize: 36 }}>Save a find</h2>
        <p className="subline">Paste a link and we&apos;ll read the page for you.</p>

        <div className={styles.step}>1 · Paste the link</div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="find-url">Product link</label>
          <div className={styles.priceRow} style={{ gridTemplateColumns: "1fr auto" }}>
            <input
              id="find-url"
              ref={urlField}
              className={`${styles.input} ${errors.url ? styles.inputError : ""}`}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.depop.com/products/…"
              inputMode="url"
              autoComplete="off"
              disabled={fetching}
              aria-invalid={!!errors.url}
              aria-describedby={errors.url ? "find-url-error" : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  fetchDetails(url);
                }
              }}
            />
            <button
              type="button"
              className="btn btn-primary"
              style={{ height: 48, padding: "0 22px" }}
              disabled={busy || !url.trim()}
              onClick={() => fetchDetails(url)}
            >
              {fetching ? "Reading…" : "Fetch details"}
            </button>
          </div>
          {errors.url && <p id="find-url-error" className={styles.error}>{errors.url}</p>}
        </div>

        {fetching && (
          <div aria-live="polite" aria-busy="true">
            <p className={styles.facts} style={{ marginBottom: 10 }}>Reading the page…</p>
            <div className={styles.skeleton} style={{ height: 14, width: "70%", marginBottom: 10 }} />
            <div className={styles.skeleton} style={{ height: 14, width: "45%", marginBottom: 10 }} />
            <div className={styles.skeleton} style={{ height: 110, width: 84 }} />
          </div>
        )}

        {note && !fetching && (
          <div className={`${styles.notice} ${note.kind === "ok" ? styles.noticeOk : styles.noticeWarn}`} role="status">
            {note.kind === "ok" ? <CheckIcon /> : <AlertIcon />}
            <span>{note.text}</span>
          </div>
        )}

        {serverError && (
          <div className={`${styles.notice} ${styles.noticeWarn}`} role="alert">
            <AlertIcon />
            <span>{serverError}</span>
          </div>
        )}

        {!fetching && (
          <>
            <div className={styles.step}>2 · Check what we found</div>
            <div className={styles.field}>
              <span className={styles.label}>Photo</span>
              <div className={styles.photoPick}>
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className={styles.photoPreview} src={preview} alt="Product photo" />
                ) : (
                  <div className={styles.photoPreview}>No photo</div>
                )}
                <div>
                  <p className={styles.facts} style={{ margin: "0 0 6px" }}>
                    {fetchedPreview && !file ? "Taken from the page. Want a different one?" : "If the page can't be read, upload one."}
                  </p>
                  <input
                    className={styles.fileInput}
                    type="file"
                    accept="image/*"
                    aria-label="Upload a product photo"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  />
                  {errors.photo && <p className={styles.error}>{errors.photo}</p>}
                </div>
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="find-name">Name</label>
              <input
                id="find-name"
                className={`${styles.input} ${errors.name ? styles.inputError : ""}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "find-name-error" : undefined}
              />
              {errors.name && <p id="find-name-error" className={styles.error}>{errors.name}</p>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="find-price">Price</label>
              <div className={styles.priceRow}>
                <input
                  id="find-price"
                  className={`${styles.input} ${errors.price ? styles.inputError : ""}`}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  inputMode="decimal"
                  placeholder="48.00"
                  aria-invalid={!!errors.price}
                  aria-describedby={errors.price ? "find-price-error" : undefined}
                />
                <select className={styles.select} value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency">
                  {currencyOptions.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>
              {errors.price && <p id="find-price-error" className={styles.error}>{errors.price}</p>}
            </div>

            <div className={styles.step}>3 · Where it belongs</div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="find-category">Category</label>
              <select
                id="find-category"
                className={styles.select}
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as Category);
                  setSubcategoryId("");
                }}
              >
                <option value="Uncategorized">Uncategorized</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {category === "Uncategorized" && (
                <p className={styles.facts} style={{ margin: "6px 0 0" }}>
                  Leave this and we&apos;ll suggest a category and tags after you save.
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="find-note">Note (optional)</label>
              <textarea
                id="find-note"
                className={styles.textarea}
                value={findNote}
                onChange={(e) => setFindNote(e.target.value)}
                maxLength={MAX_NOTE}
                rows={3}
                placeholder="Anything to remember about this piece"
              />
            </div>

            {categorySubs.length > 0 && (
              <div className={styles.field}>
                <label className={styles.label} htmlFor="find-subcategory">Subcategory</label>
                <select id="find-subcategory" className={styles.select} value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)}>
                  <option value="">None</option>
                  {categorySubs.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}

            {collections.length > 0 && (
              <div className={styles.field}>
                <span className={styles.label}>Collections</span>
                <div className={styles.checks}>
                  {collections.map((c) => (
                    <label key={c.id} className={styles.checkChip}>
                      <input
                        type="checkbox"
                        checked={collectionIds.includes(c.id)}
                        onChange={(e) =>
                          setCollectionIds((ids) => (e.target.checked ? [...ids, c.id] : ids.filter((x) => x !== c.id)))
                        }
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary" disabled={busy} style={{ minWidth: 190 }}>
            {saving ? "Saving…" : saveLabel}
          </button>
          <button type="button" className="btn btn-secondary" onClick={close} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
