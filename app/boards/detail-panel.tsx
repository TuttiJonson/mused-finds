"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/source";
import { CATEGORIES, type Category, type Collection, type Find } from "@/lib/types";
import { CloseIcon } from "./icons";
import styles from "./board.module.css";

type Props = {
  find: Find;
  imageUrl: string | undefined;
  collections: Collection[];
  memberOf: string[];
  onClose: () => void;
  onCategory: (category: Category) => Promise<void>;
  onToggleCollection: (collectionId: string, on: boolean) => Promise<void>;
  onRemove: () => Promise<void>;
};

export default function DetailPanel({
  find,
  imageUrl,
  collections,
  memberOf,
  onClose,
  onCategory,
  onToggleCollection,
  onRemove,
}: Props) {
  const [confirming, setConfirming] = useState(false);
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

        <h2 className={styles.panelName}>{find.name}</h2>
        <p className={styles.facts}>
          {[price, sourceName].filter(Boolean).join(" · ")}
        </p>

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
