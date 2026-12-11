"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/source";
import { CATEGORIES, CURRENCIES, MAX_NOTE, MAX_SUBCATEGORY_NAME, type Category, type Collection, type Find, type Subcategory } from "@/lib/types";
import { CloseIcon } from "./icons";
import styles from "./board.module.css";

type Props = {
  find: Find;
  imageUrl: string | undefined;
  collections: Collection[];
  /** Subcategories of this find's category only. */
  subcategories: Subcategory[];
  memberOf: string[];
  onClose: () => void;
  onDetails: (patch: { name: string; price: number | null; currency: string | null }) => Promise<void>;
  onNote: (note: string | null) => Promise<void>;
  onCategory: (category: Category) => Promise<void>;
  onSubcategory: (subcategoryId: string | null) => Promise<void>;
  onAddSubcategory: (name: string) => Promise<void>;
  onToggleCollection: (collectionId: string, on: boolean) => Promise<void>;
  onRemove: () => Promise<void>;
};

export default function DetailPanel({
  find,
  imageUrl,
  collections,
  subcategories,
  memberOf,
  onClose,
  onDetails,
  onNote,
  onCategory,
  onSubcategory,
  onAddSubcategory,
  onToggleCollection,
  onRemove,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const [newSub, setNewSub] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(find.name);
  const [priceDraft, setPriceDraft] = useState(find.price === null ? "" : String(find.price));
  const [currencyDraft, setCurrencyDraft] = useState(find.currency ?? "USD");
  const [fieldError, setFieldError] = useState<{ name?: string; price?: string }>({});
  const [noteDraft, setNoteDraft] = useState(find.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("That didn't work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const currencyOptions = CURRENCIES.some((c) => c.code === currencyDraft)
    ? CURRENCIES
    : [...CURRENCIES, { code: currencyDraft, label: currencyDraft }];

  function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    const next: { name?: string; price?: string } = {};
    if (!nameDraft.trim()) next.name = "Please give this find a name.";
    let priceValue: number | null = null;
    if (priceDraft.trim()) {
      priceValue = Number(priceDraft.replace(/,/g, ""));
      if (!Number.isFinite(priceValue) || priceValue < 0) next.price = "Enter the price as a number, like 48 or 48.50.";
    }
    setFieldError(next);
    if (next.name || next.price) return;
    run(async () => {
      await onDetails({ name: nameDraft.trim(), price: priceValue, currency: priceValue === null ? null : currencyDraft });
      setEditing(false);
    });
  }

  const noteChanged = noteDraft.trim() !== (find.note ?? "");

  const price = formatPrice(find.price, find.currency);
  const sourceName = find.source ?? "Added by hand";

  return (
    <div className={`${styles.overlay} ${styles.panelOverlay}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={styles.panel} role="dialog" aria-modal="true" aria-label={find.name}>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>

        <div className={styles.panelPhoto} style={{ marginTop: 36 }}>
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={find.name} />
          ) : (
            <div className={styles.placeholder}>{sourceName}</div>
          )}
        </div>

        {editing ? (
          <form onSubmit={saveDetails} noValidate style={{ marginTop: 8 }}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="edit-name">Name</label>
              <input
                id="edit-name"
                className={`${styles.input} ${fieldError.name ? styles.inputError : ""}`}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                aria-invalid={!!fieldError.name}
              />
              {fieldError.name && <p className={styles.error}>{fieldError.name}</p>}
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="edit-price">Price</label>
              <div className={styles.priceRow}>
                <input
                  id="edit-price"
                  className={`${styles.input} ${fieldError.price ? styles.inputError : ""}`}
                  value={priceDraft}
                  onChange={(e) => setPriceDraft(e.target.value)}
                  inputMode="decimal"
                  placeholder="48.00"
                  aria-invalid={!!fieldError.price}
                />
                <select className={styles.select} value={currencyDraft} onChange={(e) => setCurrencyDraft(e.target.value)} aria-label="Currency">
                  {currencyOptions.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>
              {fieldError.price && <p className={styles.error}>{fieldError.price}</p>}
            </div>
            <div className={styles.actions} style={{ marginTop: 0 }}>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setFieldError({});
                  setNameDraft(find.name);
                  setPriceDraft(find.price === null ? "" : String(find.price));
                  setCurrencyDraft(find.currency ?? "USD");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <h2 className={styles.panelName}>{find.name}</h2>
            <p className={styles.facts}>
              {[price, sourceName].filter(Boolean).join(" · ")}
            </p>
            <button type="button" className={styles.textBtn} style={{ marginBottom: 14 }} onClick={() => setEditing(true)}>
              Edit name and price
            </button>
          </>
        )}

        {find.tags.length > 0 && (
          <p className={styles.facts}>{find.tags.join(" · ")}</p>
        )}

        {error && (
          <div className={`${styles.notice} ${styles.noticeWarn}`} role="alert">
            <span>{error}</span>
          </div>
        )}

        {find.url && (
          <a
            className="btn btn-primary"
            href={find.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ width: "100%" }}
          >
            Open on {sourceName}
          </a>
        )}

        <div className={styles.sectionLabel}>Note</div>
        <textarea
          className={styles.textarea}
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          maxLength={MAX_NOTE}
          rows={3}
          aria-label="Note about this piece"
          placeholder="Add a note about this piece"
        />
        {noteChanged && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 10 }}
            disabled={busy}
            onClick={() => run(() => onNote(noteDraft.trim() || null))}
          >
            {busy ? "Saving…" : "Save note"}
          </button>
        )}

        <div className={styles.sectionLabel}>Category</div>
        <select
          className={styles.select}
          value={find.category}
          disabled={busy}
          aria-label="Category"
          onChange={(e) => run(() => onCategory(e.target.value as Category))}
        >
          <option value="Uncategorized">Uncategorized</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        {find.category !== "Uncategorized" && (
          <>
            <div className={styles.sectionLabel}>Subcategory</div>
            {subcategories.length > 0 && (
              <select
                className={styles.select}
                value={find.subcategory_id ?? ""}
                disabled={busy}
                aria-label="Subcategory"
                onChange={(e) => run(() => onSubcategory(e.target.value || null))}
              >
                <option value="">None</option>
                {subcategories.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
            {newSub === null ? (
              <button
                type="button"
                className={styles.textBtn}
                style={{ marginTop: subcategories.length > 0 ? 10 : 0 }}
                onClick={() => setNewSub("")}
              >
                New subcategory in {find.category}
              </button>
            ) : (
              <form
                className={styles.newCollectionForm}
                style={{ marginTop: subcategories.length > 0 ? 10 : 0 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newSub.trim();
                  if (!name) return;
                  run(async () => {
                    await onAddSubcategory(name);
                    setNewSub(null);
                  });
                }}
              >
                <input
                  className={styles.input}
                  value={newSub}
                  onChange={(e) => setNewSub(e.target.value)}
                  placeholder="Name"
                  aria-label={`New ${find.category} subcategory name`}
                  maxLength={MAX_SUBCATEGORY_NAME}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary" style={{ height: 48, padding: "0 20px" }} disabled={busy}>Add</button>
                <button type="button" className="btn btn-secondary" style={{ height: 48, padding: "0 20px" }} onClick={() => setNewSub(null)}>Cancel</button>
              </form>
            )}
          </>
        )}

        <div className={styles.sectionLabel}>Move to collection</div>
        {collections.length === 0 ? (
          <p className={styles.facts}>You have no collections yet. Create one from the sidebar.</p>
        ) : (
          <div className={styles.checks}>
            {collections.map((c) => (
              <label key={c.id} className={styles.checkChip}>
                <input
                  type="checkbox"
                  checked={memberOf.includes(c.id)}
                  disabled={busy}
                  onChange={(e) => run(() => onToggleCollection(c.id, e.target.checked))}
                />
                {c.name}
              </label>
            ))}
          </div>
        )}

        <div className={styles.sectionLabel}>Remove</div>
        {confirming ? (
          <div className={styles.confirm} role="alertdialog" aria-label="Remove this find?">
            <p>Remove this find?</p>
            <div className={styles.actions} style={{ marginTop: 0 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ color: "var(--error)" }}
                disabled={busy}
                onClick={() => run(onRemove)}
              >
                {busy ? "Removing…" : "Yes, remove"}
              </button>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ color: "var(--error)" }}
            onClick={() => setConfirming(true)}
          >
            Remove
          </button>
        )}
      </aside>
    </div>
  );
}
