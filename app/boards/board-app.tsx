"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatPrice, normalizeUrl, parseUrl } from "@/lib/source";
import {
  CATEGORIES,
  FIND_COLUMNS,
  MAX_SUBCATEGORY_NAME,
  type Category,
  type Collection,
  type Find,
  type Link,
  type Subcategory,
} from "@/lib/types";
import { signOut } from "./actions";
import AddFindDialog from "./add-find-dialog";
import DetailPanel from "./detail-panel";
import { AlertIcon, CheckIcon, CloseIcon, GridIcon, LinkIcon, PlusIcon, SparkleIcon, UserIcon } from "./icons";
import styles from "./board.module.css";

type View =
  | { type: "all" }
  | { type: "category"; value: Category }
  | { type: "subcategory"; id: string }
  | { type: "collection"; id: string };

type SearchState = { query: string; searched: number; results: { id: string; matched: string[] }[] };

const SOURCE_CHIPS_SHOWN = 4;

export default function BoardApp({ userId, name, email }: { userId: string; name: string; email: string }) {
  const supabase = useMemo(() => createClient(), []);

  const [finds, setFinds] = useState<Find[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [newSub, setNewSub] = useState<string | null>(null);
  const [links, setLinks] = useState<Link[]>([]);
  const [images, setImages] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [view, setView] = useState<View>({ type: "all" });
  const [source, setSource] = useState<string | null>(null);
  const [moreSources, setMoreSources] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [adding, setAdding] = useState<{ url: string } | null>(null);
  const [pasteValue, setPasteValue] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [notice, setNotice] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);

  const [askValue, setAskValue] = useState("");
  const [search, setSearch] = useState<SearchState | null>(null);
  const [searching, setSearching] = useState(false);

  const [newCollection, setNewCollection] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [meOpen, setMeOpen] = useState(false);

  /* ---------- loading ---------- */
  const signPaths = useCallback(
    async (paths: string[]) => {
      if (!paths.length) return {} as Record<string, string>;
      const { data } = await supabase.storage.from("product-images").createSignedUrls(paths, 3600);
      const out: Record<string, string> = {};
      data?.forEach((d) => {
        if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
      });
      return out;
    },
    [supabase],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const [f, c, l, s] = await Promise.all([
      supabase.from("finds").select(FIND_COLUMNS).order("created_at", { ascending: false }),
      supabase.from("collections").select("id, name, is_shared").order("created_at"),
      supabase.from("collection_finds").select("collection_id, find_id"),
      supabase.from("subcategories").select("id, category, name").order("name"),
    ]);
    if (f.error || c.error || l.error || s.error) {
      setLoadError(true);
      setLoading(false);
      return;
    }
    const loaded = f.data as Find[];
    setFinds(loaded);
    setCollections(c.data as Collection[]);
    setLinks(l.data as Link[]);
    setSubcategories(s.data as Subcategory[]);
    const signed = await signPaths(loaded.map((x) => x.image_path).filter((p): p is string => !!p));
    setImages(signed);
    setLoading(false);
  }, [supabase, signPaths]);

  useEffect(() => {
    load();
  }, [load]);

  /* ---------- derived ---------- */
  const memberOf = useCallback(
    (findId: string) => links.filter((l) => l.find_id === findId).map((l) => l.collection_id),
    [links],
  );

  const inView = useMemo(() => {
    if (view.type === "category") return finds.filter((f) => f.category === view.value);
    if (view.type === "subcategory") return finds.filter((f) => f.subcategory_id === view.id);
    if (view.type === "collection") {
      const ids = new Set(links.filter((l) => l.collection_id === view.id).map((l) => l.find_id));
      return finds.filter((f) => ids.has(f.id));
    }
    return finds;
  }, [finds, links, view]);

  const visible = useMemo(() => (source ? inView.filter((f) => f.source === source) : inView), [inView, source]);

  const sourceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    inView.forEach((f) => f.source && counts.set(f.source, (counts.get(f.source) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [inView]);

  // Search results follow the live list, so a removed find disappears from them too.
  const matches = useMemo(() => {
    if (!search) return [];
    const byId = new Map(finds.map((f) => [f.id, f]));
    return search.results.flatMap((r) => {
      const find = byId.get(r.id);
      return find ? [{ find, matched: r.matched }] : [];
    });
  }, [search, finds]);

  const categoryCount = (c: Category) => finds.filter((f) => f.category === c).length;
  const collectionCount = (id: string) => links.filter((l) => l.collection_id === id).length;
  const uncategorizedCount = categoryCount("Uncategorized");
  const allSources = new Set(finds.map((f) => f.source).filter(Boolean)).size;

  const activeCollection = view.type === "collection" ? collections.find((c) => c.id === view.id) : undefined;
  const activeSub = view.type === "subcategory" ? subcategories.find((s) => s.id === view.id) : undefined;
  const subCount = (id: string) => finds.filter((f) => f.subcategory_id === id).length;
  const viewHeading =
    view.type === "all"
      ? "All finds"
      : view.type === "category"
        ? view.value
        : view.type === "subcategory"
          ? (activeSub?.name ?? "Subcategory")
          : (activeCollection?.name ?? "Collection");
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const subline =
    view.type === "all" && allSources > 0
      ? `${plural(finds.length, "piece")} saved from ${plural(allSources, "site")}`
      : view.type === "subcategory" && activeSub
        ? `${plural(visible.length, "piece")} saved in ${activeSub.category}`
        : `${plural(visible.length, "piece")} saved`;
  const heading = search ? `${plural(matches.length, "find")} match` : viewHeading;
  const headSubline = search
    ? `Searched names, tags and categories across all ${search.searched} saved ${search.searched === 1 ? "piece" : "pieces"}.`
    : subline;

  const selected = finds.find((f) => f.id === selectedId) ?? null;
  const showSourceChips = sourceCounts.length > 0;

  function choose(v: View) {
    setSearch(null);
    setView(v);
    setSource(null);
    setRenaming(null);
    setNewSub(null);
    setConfirmDelete(false);
  }

  /* ---------- paste bar ---------- */
  function onPaste(ev: React.FormEvent) {
    ev.preventDefault();
    setPasteError("");
    setNotice(null);
    if (!pasteValue.trim()) {
      setAdding({ url: "" });
      return;
    }
    const parsed = parseUrl(pasteValue);
    if (!parsed) {
      setPasteError("That doesn't look like a link. Paste the full address of the product page.");
      return;
    }
    const existing = finds.find((f) => f.url_normalized === normalizeUrl(parsed));
    if (existing) {
      openExisting(existing.id);
      return;
    }
    setAdding({ url: pasteValue.trim() });
  }

  function openExisting(id: string) {
    setAdding(null);
    setPasteValue("");
    setNotice({ kind: "ok", text: "You already saved this. Here it is." });
    setSelectedId(id);
  }

  /* ---------- finds ---------- */
  async function onSaved(find: Find, collectionIds: string[]) {
    setFinds((prev) => [find, ...prev]);
    setLinks((prev) => [...prev, ...collectionIds.map((collection_id) => ({ collection_id, find_id: find.id }))]);
    if (find.image_path) {
      const signed = await signPaths([find.image_path]);
      setImages((prev) => ({ ...prev, ...signed }));
    }
    setAdding(null);
    setPasteValue("");
    const savedText = `Saved “${find.name}”.`;
    setNotice({ kind: "ok", text: savedText });
    tagFind(find, savedText);
  }

  /** Asks the AI for a category and tags. The find is already saved, so a failure here loses nothing. */
  async function tagFind(find: Find, savedText: string) {
    const tellUser = (next: { kind: "ok" | "warn"; text: string }) =>
      setNotice((n) => (n?.text === savedText ? next : n));
    try {
      const { data, error } = await supabase.functions.invoke("tag-product", { body: { find_id: find.id } });
      if (error || !data?.ok) throw error ?? new Error(String(data?.reason ?? "no answer"));
      const category = data.category as Category;
      const tags = Array.isArray(data.tags) ? (data.tags as string[]) : [];
      const subcategory_id = typeof data.subcategory_id === "string" ? data.subcategory_id : null;
      setFinds((prev) => prev.map((f) => (f.id === find.id ? { ...f, category, tags, subcategory_id } : f)));
      if (find.category === "Uncategorized" && category !== "Uncategorized") {
        tellUser({ kind: "ok", text: `Saved “${find.name}” to ${category}.` });
      }
    } catch (err) {
      console.error("Tagging failed:", err);
      tellUser({
        kind: "warn",
        text: `Saved “${find.name}”. We couldn't suggest a category just now, so you can set it by hand.`,
      });
    }
  }

  /* ---------- AI search ---------- */
  async function onAsk(ev: React.FormEvent) {
    ev.preventDefault();
    const query = askValue.trim();
    if (!query || searching) return;
    setSearching(true);
    setNotice(null);
    try {
      const { data, error } = await supabase.functions.invoke("search-finds", { body: { query } });
      if (error || !data?.ok) throw error ?? new Error(String(data?.reason ?? "no answer"));
      setSearch({ query, searched: Number(data.searched) || finds.length, results: data.results ?? [] });
      setSource(null);
    } catch (err) {
      console.error("Search failed:", err);
      setNotice({ kind: "warn", text: "We couldn't search right now. Check your connection and try again." });
    } finally {
      setSearching(false);
    }
  }

  function clearSearch() {
    setSearch(null);
    setAskValue("");
  }

  async function updateCategory(findId: string, category: Category) {
    // A subcategory only belongs to one category, so changing the category clears it.
    const { error } = await supabase.from("finds").update({ category, subcategory_id: null }).eq("id", findId);
    if (error) throw error;
    setFinds((prev) => prev.map((f) => (f.id === findId ? { ...f, category, subcategory_id: null } : f)));
  }

  async function updateDetails(findId: string, patch: { name: string; price: number | null; currency: string | null }) {
    const { error } = await supabase.from("finds").update(patch).eq("id", findId);
    if (error) throw error;
    setFinds((prev) => prev.map((f) => (f.id === findId ? { ...f, ...patch } : f)));
  }

  async function updateNote(findId: string, note: string | null) {
    const { error } = await supabase.from("finds").update({ note }).eq("id", findId);
    if (error) throw error;
    setFinds((prev) => prev.map((f) => (f.id === findId ? { ...f, note } : f)));
  }

  async function updateSubcategory(findId: string, subcategoryId: string | null) {
    const { error } = await supabase.from("finds").update({ subcategory_id: subcategoryId }).eq("id", findId);
    if (error) throw error;
    setFinds((prev) => prev.map((f) => (f.id === findId ? { ...f, subcategory_id: subcategoryId } : f)));
  }

  /** Makes a subcategory, or returns the one that already has that name in the category. */
  async function ensureSubcategory(category: Category, rawName: string): Promise<Subcategory> {
    const name = rawName.trim().slice(0, MAX_SUBCATEGORY_NAME);
    const existing = subcategories.find((s) => s.category === category && s.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const { data, error } = await supabase
      .from("subcategories")
      .insert({ user_id: userId, category, name })
      .select("id, category, name")
      .single();
    if (error || !data) throw error ?? new Error("No answer");
    const created = data as Subcategory;
    setSubcategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  }

  async function addSubcategoryToFind(find: Find, name: string) {
    const sub = await ensureSubcategory(find.category, name);
    await updateSubcategory(find.id, sub.id);
  }

  async function createSubcategory(ev: React.FormEvent) {
    ev.preventDefault();
    const value = (newSub ?? "").trim();
    if (!value || view.type !== "category" || view.value === "Uncategorized") return;
    try {
      const sub = await ensureSubcategory(view.value, value);
      choose({ type: "subcategory", id: sub.id });
    } catch (err) {
      console.error("Create subcategory failed:", err);
      setNotice({ kind: "warn", text: "We couldn't create that subcategory. Try again." });
    }
  }

  async function deleteSubcategory() {
    if (!activeSub) return;
    const { error } = await supabase.from("subcategories").delete().eq("id", activeSub.id);
    if (error) {
      setNotice({ kind: "warn", text: "We couldn't delete that subcategory. Try again." });
      return;
    }
    setSubcategories((prev) => prev.filter((s) => s.id !== activeSub.id));
    setFinds((prev) => prev.map((f) => (f.subcategory_id === activeSub.id ? { ...f, subcategory_id: null } : f)));
    choose({ type: "category", value: activeSub.category });
    setNotice({ kind: "ok", text: `Subcategory deleted. Your finds are still saved in ${activeSub.category}.` });
  }

  async function toggleCollection(findId: string, collectionId: string, on: boolean) {
    if (on) {
      const { error } = await supabase.from("collection_finds").insert({ collection_id: collectionId, find_id: findId });
      if (error) throw error;
      setLinks((prev) => [...prev, { collection_id: collectionId, find_id: findId }]);
    } else {
      const { error } = await supabase
        .from("collection_finds")
        .delete()
        .eq("collection_id", collectionId)
        .eq("find_id", findId);
      if (error) throw error;
      setLinks((prev) => prev.filter((l) => !(l.collection_id === collectionId && l.find_id === findId)));
    }
  }

  async function removeFind(find: Find) {
    const { error } = await supabase.from("finds").delete().eq("id", find.id);
    if (error) throw error;
    if (find.image_path) await supabase.storage.from("product-images").remove([find.image_path]);
    setFinds((prev) => prev.filter((f) => f.id !== find.id));
    setLinks((prev) => prev.filter((l) => l.find_id !== find.id));
    setSelectedId(null);
    setNotice({ kind: "ok", text: "Removed." });
  }

  /* ---------- collections ---------- */
  async function createCollection(ev: React.FormEvent) {
    ev.preventDefault();
    const value = (newCollection ?? "").trim();
    if (!value) return;
    const { data, error } = await supabase
      .from("collections")
      .insert({ user_id: userId, name: value.slice(0, 60) })
      .select("id, name, is_shared")
      .single();
    if (error || !data) {
      setNotice({ kind: "warn", text: "We couldn't create that collection. Try again." });
      return;
    }
    setCollections((prev) => [...prev, data as Collection]);
    setNewCollection(null);
    choose({ type: "collection", id: data.id });
  }

  async function renameCollection(ev: React.FormEvent) {
    ev.preventDefault();
    if (!activeCollection) return;
    const value = (renaming ?? "").trim();
    if (!value) return;
    const { error } = await supabase.from("collections").update({ name: value.slice(0, 60) }).eq("id", activeCollection.id);
    if (error) {
      setNotice({ kind: "warn", text: "We couldn't rename that collection. Try again." });
      return;
    }
    setCollections((prev) => prev.map((c) => (c.id === activeCollection.id ? { ...c, name: value.slice(0, 60) } : c)));
    setRenaming(null);
  }

  async function deleteCollection() {
    if (!activeCollection) return;
    const { error } = await supabase.from("collections").delete().eq("id", activeCollection.id);
    if (error) {
      setNotice({ kind: "warn", text: "We couldn't delete that collection. Try again." });
      return;
    }
    setCollections((prev) => prev.filter((c) => c.id !== activeCollection.id));
    setLinks((prev) => prev.filter((l) => l.collection_id !== activeCollection.id));
    choose({ type: "all" });
    setNotice({ kind: "ok", text: "Collection deleted. Your finds are still saved." });
  }

  /* ---------- pieces of UI ---------- */
  const isActive = (v: View) =>
    v.type === view.type &&
    (v.type === "all" ||
      (v.type === "category" && view.type === "category" && v.value === view.value) ||
      (v.type === "subcategory" && view.type === "subcategory" && v.id === view.id) ||
      (v.type === "collection" && view.type === "collection" && v.id === view.id));

  const navItem = (key: string, v: View, label: string, count: number, nested = false) => (
    <li key={key}>
      <button
        type="button"
        className={`${styles.navBtn} ${isActive(v) ? styles.navBtnActive : ""} ${nested ? styles.navBtnNested : ""}`}
        onClick={() => choose(v)}
        aria-current={isActive(v) ? "page" : undefined}
      >
        <span>{label}</span>
        <span className={styles.navCount}>{count}</span>
      </button>
    </li>
  );

  const pasteBar = (id: string, label: string) => (
    <form className={styles.pasteBar} onSubmit={onPaste} noValidate>
      <LinkIcon />
      <input
        id={id}
        className={styles.pasteInput}
        value={pasteValue}
        onChange={(e) => setPasteValue(e.target.value)}
        placeholder="Paste a product link"
        aria-label="Product link"
        inputMode="url"
        autoComplete="off"
        aria-invalid={!!pasteError}
      />
      <button type="submit" className="btn btn-primary">{label}</button>
    </form>
  );

  return (
    <div className={styles.shell}>
      {/* ---------- sidebar (desktop) ---------- */}
      <aside className={styles.sidebar}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.sidebarLogo} src="/brand/mused-logo-cream.png" alt="MUSED 852" />

        <nav aria-label="Collections">
          <div className={styles.navLabel}>Finds</div>
          <ul className={styles.nav}>
            {navItem("all", { type: "all" }, "All finds", finds.length)}
            {CATEGORIES.flatMap((c) => [
              navItem(c, { type: "category", value: c }, c, categoryCount(c)),
              ...subcategories
                .filter((s) => s.category === c)
                .map((s) => navItem(s.id, { type: "subcategory", id: s.id }, s.name, subCount(s.id), true)),
            ])}
            {uncategorizedCount > 0 &&
              navItem("uncat", { type: "category", value: "Uncategorized" }, "Uncategorized", uncategorizedCount)}
          </ul>

          <div className={styles.navLabel}>Collections</div>
          <ul className={styles.nav}>
            {collections.map((c) => navItem(c.id, { type: "collection", id: c.id }, c.name, collectionCount(c.id)))}
          </ul>
          {newCollection === null ? (
            <button type="button" className={`${styles.navBtn} ${styles.newCollection}`} onClick={() => setNewCollection("")}>
              <span>+ New collection</span>
            </button>
          ) : (
            <form className={styles.newCollectionForm} onSubmit={createCollection}>
              <input
                className={styles.smallInput}
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                placeholder="Collection name"
                aria-label="New collection name"
                maxLength={60}
                autoFocus
              />
              <button type="submit" className={styles.smallBtn}>Add</button>
            </form>
          )}
        </nav>

        <div className={styles.sidebarFooter}>
          <button type="button" className={styles.userChip} onClick={() => setMeOpen(true)} aria-label="Open your account">
            <div className={styles.avatar} aria-hidden="true">{name.charAt(0).toUpperCase()}</div>
            <div>
              <div className={styles.userName}>{name}</div>
              <div className={styles.userSub}>Signed in on all devices</div>
            </div>
          </button>
          <form action={signOut}>
            <button type="submit" className={styles.signOut}>Sign out</button>
          </form>
        </div>
      </aside>

      {/* ---------- main ---------- */}
      <main className={styles.main}>
        <div className={styles.mobileHeader}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mused-logo-wine.png" alt="MUSED 852" />
        </div>

        <div className={styles.topRow}>
          <div>
            {renaming !== null && !search ? (
              <form onSubmit={renameCollection} className={styles.newCollectionForm} style={{ maxWidth: 420 }}>
                <input
                  className={styles.input}
                  value={renaming}
                  onChange={(e) => setRenaming(e.target.value)}
                  aria-label="Collection name"
                  maxLength={60}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary" style={{ height: 48, padding: "0 20px" }}>Save</button>
                <button type="button" className="btn btn-secondary" style={{ height: 48, padding: "0 20px" }} onClick={() => setRenaming(null)}>Cancel</button>
              </form>
            ) : (
              <h1 className="heading">{heading}</h1>
            )}
            <div className="divider" />
            <p className="subline">{headSubline}</p>

            {search && (
              <div className={styles.headActions}>
                <button type="button" className={styles.textBtn} onClick={clearSearch}>Clear search</button>
              </div>
            )}

            {!search && view.type === "category" && view.value !== "Uncategorized" && (
              <div className={styles.headActions}>
                {newSub === null ? (
                  <button type="button" className={styles.textBtn} onClick={() => setNewSub("")}>Add subcategory</button>
                ) : (
                  <form onSubmit={createSubcategory} className={styles.newCollectionForm} style={{ maxWidth: 420 }}>
                    <input
                      className={styles.input}
                      value={newSub}
                      onChange={(e) => setNewSub(e.target.value)}
                      placeholder={`Name, like ${view.value === "Clothing" ? "Top" : "Vintage"}`}
                      aria-label={`New ${view.value} subcategory name`}
                      maxLength={MAX_SUBCATEGORY_NAME}
                      autoFocus
                    />
                    <button type="submit" className="btn btn-primary" style={{ height: 48, padding: "0 20px" }}>Add</button>
                    <button type="button" className="btn btn-secondary" style={{ height: 48, padding: "0 20px" }} onClick={() => setNewSub(null)}>Cancel</button>
                  </form>
                )}
              </div>
            )}

            {!search && activeSub && (
              <div className={styles.headActions}>
                {confirmDelete ? (
                  <>
                    <span style={{ alignSelf: "center", fontSize: 14 }}>Delete this subcategory? Your finds stay saved.</span>
                    <button type="button" className={`${styles.textBtn} ${styles.textBtnDanger}`} onClick={deleteSubcategory}>Yes, delete</button>
                    <button type="button" className={styles.textBtn} onClick={() => setConfirmDelete(false)}>Keep it</button>
                  </>
                ) : (
                  <button type="button" className={`${styles.textBtn} ${styles.textBtnDanger}`} onClick={() => setConfirmDelete(true)}>Delete subcategory</button>
                )}
              </div>
            )}

            {!search && activeCollection && renaming === null && (
              <div className={styles.headActions}>
                {confirmDelete ? (
                  <>
                    <span style={{ alignSelf: "center", fontSize: 14 }}>Delete this collection? Your finds stay saved.</span>
                    <button type="button" className={`${styles.textBtn} ${styles.textBtnDanger}`} onClick={deleteCollection}>Yes, delete</button>
                    <button type="button" className={styles.textBtn} onClick={() => setConfirmDelete(false)}>Keep it</button>
                  </>
                ) : (
                  <>
                    <button type="button" className={styles.textBtn} onClick={() => setRenaming(activeCollection.name)}>Rename</button>
                    <button type="button" className={`${styles.textBtn} ${styles.textBtnDanger}`} onClick={() => setConfirmDelete(true)}>Delete collection</button>
                  </>
                )}
              </div>
            )}
          </div>

          {showSourceChips && !search && (
            <div className={`${styles.chips} ${styles.sourceChips}`} role="group" aria-label="Filter by site">
              <button type="button" className={`${styles.chip} ${source === null ? styles.chipActive : ""}`} onClick={() => setSource(null)}>
                All sites
              </button>
              {(moreSources ? sourceCounts : sourceCounts.slice(0, SOURCE_CHIPS_SHOWN)).map(([s]) => (
                <button key={s} type="button" className={`${styles.chip} ${source === s ? styles.chipActive : ""}`} onClick={() => setSource(source === s ? null : s)}>
                  {s}
                </button>
              ))}
              {sourceCounts.length > SOURCE_CHIPS_SHOWN && (
                <button type="button" className={styles.chip} onClick={() => setMoreSources((m) => !m)}>
                  {moreSources ? "Fewer" : "More"}
                </button>
              )}
            </div>
          )}
        </div>

        {/* phone: collection chips */}
        <div className={`${styles.chips} ${styles.viewChips}`} role="group" aria-label="Filter finds">
          <button type="button" className={`${styles.chip} ${isActive({ type: "all" }) ? styles.chipActive : ""}`} onClick={() => choose({ type: "all" })}>All</button>
          {CATEGORIES.filter((c) => categoryCount(c) > 0).map((c) => (
            <button key={c} type="button" className={`${styles.chip} ${isActive({ type: "category", value: c }) ? styles.chipActive : ""}`} onClick={() => choose({ type: "category", value: c })}>{c}</button>
          ))}
          {collections.map((c) => (
            <button key={c.id} type="button" className={`${styles.chip} ${isActive({ type: "collection", id: c.id }) ? styles.chipActive : ""}`} onClick={() => choose({ type: "collection", id: c.id })}>{c.name}</button>
          ))}
        </div>

        {notice && (
          <div className={`${styles.notice} ${notice.kind === "ok" ? styles.noticeOk : styles.noticeWarn}`} role="status">
            {notice.kind === "ok" ? <CheckIcon /> : <AlertIcon />}
            <span>{notice.text}</span>
            <button type="button" className={styles.noticeBtn} onClick={() => setNotice(null)} aria-label="Dismiss">Dismiss</button>
          </div>
        )}

        {loadError && (
          <div className={`${styles.notice} ${styles.noticeWarn}`} role="alert">
            <AlertIcon />
            <span>We couldn&apos;t load your finds. Check your connection.</span>
            <button type="button" className={styles.noticeBtn} onClick={load}>Try again</button>
          </div>
        )}

        {!(finds.length === 0 && !loading && !loadError) && (
          <>
            <div className={styles.bars}>
              {pasteBar("paste-link", "Save find")}
              <form className={`${styles.pasteBar} ${styles.askBar}`} onSubmit={onAsk} noValidate>
                <SparkleIcon />
                <input
                  className={styles.pasteInput}
                  value={askValue}
                  onChange={(e) => setAskValue(e.target.value)}
                  placeholder="Ask: the brown vintage boots I saved"
                  aria-label="Ask about your finds"
                  maxLength={200}
                  autoComplete="off"
                />
                <button type="submit" className="btn btn-primary" disabled={searching || !askValue.trim()}>
                  {searching ? "Searching…" : "Ask"}
                </button>
              </form>
            </div>
            {pasteError && <p className={styles.error} style={{ marginTop: -22, marginBottom: 22 }}>{pasteError}</p>}
          </>
        )}

        {loading ? (
          <div className={styles.grid} aria-busy="true" aria-label="Loading your finds">
            {[260, 340, 300, 380, 280, 320, 360, 300].map((h, i) => (
              <div key={i} className={styles.skeleton} style={{ height: h }} />
            ))}
          </div>
        ) : finds.length === 0 && !loadError ? (
          <div className={styles.empty}>
            <div className={styles.blocks} aria-hidden="true"><span /><span /><span /></div>
            <h2 className={styles.emptyTitle}>Your board is empty</h2>
            <div className={styles.emptyPaste}>{pasteBar("paste-link-empty", "Save first find")}</div>
            {pasteError && <p className={styles.error}>{pasteError}</p>}
            <button type="button" className={styles.textBtn} onClick={() => setAdding({ url: "" })}>Or add one by hand</button>
          </div>
        ) : search && matches.length === 0 ? (
          <div className={styles.noMatch} role="status">
            <h2 className={styles.emptyTitle}>Nothing saved matches that yet</h2>
            <p className="subline">Paste a new link above to save it, or try different words.</p>
          </div>
        ) : !search && visible.length === 0 ? (
          <p className="subline">Nothing here yet. Paste a link above to add a piece.</p>
        ) : (
          <div className={styles.grid}>
            {(search ? matches : visible.map((find) => ({ find, matched: [] as string[] }))).map(({ find: f, matched }, index) => (
              <button key={f.id} type="button" className={`${styles.card} ${search && index === 0 ? styles.cardBest : ""}`} onClick={() => setSelectedId(f.id)} aria-label={`Open ${f.name}`}>
                <div className={styles.photo}>
                  {search && index === 0 && <span className={styles.bestBadge}>Best match</span>}
                  {f.image_path && images[f.image_path] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={images[f.image_path]} alt={f.name} loading="lazy" />
                  ) : (
                    <div className={styles.placeholder}>{f.source ?? "Added by hand"}</div>
                  )}
                  {f.source && <span className={styles.sourceTag}>{f.source}</span>}
                </div>
                <div className={styles.cardName}>{f.name}</div>
                <div className={styles.cardMeta}>
                  <span className={styles.cardPrice}>{formatPrice(f.price, f.currency)}</span>
                  <span className={styles.cardCategory}>{f.category === "Uncategorized" ? "" : f.category}</span>
                </div>
                {matched.length > 0 && (
                  <div className={styles.matchTags} aria-label="Matched">
                    {matched.slice(0, 6).map((t) => (
                      <span key={t} className={styles.matchTag}>{t}</span>
                    ))}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </main>

      {/* ---------- phone tab bar ---------- */}
      <nav className={styles.tabBar} aria-label="Main">
        <button type="button" className={`${styles.tab} ${styles.tabActive}`} onClick={() => { choose({ type: "all" }); window.scrollTo({ top: 0 }); }}>
          <GridIcon />Finds
        </button>
        <button type="button" className={`${styles.tab} ${styles.tabSave}`} onClick={() => setAdding({ url: "" })}>
          <PlusIcon />Save
        </button>
        <button type="button" className={styles.tab} onClick={() => setMeOpen(true)}>
          <UserIcon />Me
        </button>
      </nav>

      {/* ---------- dialogs ---------- */}
      {adding && (
        <AddFindDialog
          userId={userId}
          initialUrl={adding.url}
          collections={collections}
          subcategories={subcategories}
          finds={finds}
          defaultCollectionId={view.type === "collection" ? view.id : null}
          onSaved={onSaved}
          onOpenExisting={openExisting}
          onClose={() => setAdding(null)}
        />
      )}

      {selected && (
        <DetailPanel
          key={selected.id}
          find={selected}
          imageUrl={selected.image_path ? images[selected.image_path] : undefined}
          collections={collections}
          subcategories={subcategories.filter((s) => s.category === selected.category)}
          memberOf={memberOf(selected.id)}
          onClose={() => setSelectedId(null)}
          onDetails={(patch) => updateDetails(selected.id, patch)}
          onNote={(note) => updateNote(selected.id, note)}
          onCategory={(c) => updateCategory(selected.id, c)}
          onSubcategory={(id) => updateSubcategory(selected.id, id)}
          onAddSubcategory={(name) => addSubcategoryToFind(selected, name)}
          onToggleCollection={(cid, on) => toggleCollection(selected.id, cid, on)}
          onRemove={() => removeFind(selected)}
        />
      )}

      {meOpen && (
        <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && setMeOpen(false)}>
          <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="Your account" style={{ position: "relative" }}>
            <button type="button" className={styles.close} onClick={() => setMeOpen(false)} aria-label="Close"><CloseIcon /></button>
            <h2 className="heading" style={{ fontSize: 32 }}>Welcome to Mused</h2>
            <p className="subline">{name}</p>
            <p className="subline">{email}</p>
            <form action={signOut} style={{ marginTop: 24 }}>
              <button type="submit" className="btn btn-primary" style={{ width: "100%" }}>Sign out</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
