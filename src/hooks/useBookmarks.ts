import { useCallback, useRef, useState } from "react";
import type { Bookmark, View } from "../types";
import { loadBookmarks, saveBookmarks } from "../lib/storage";

export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => loadBookmarks());
  const bookmarksRef = useRef(bookmarks);

  const commit = useCallback((next: Bookmark[]) => {
    setBookmarks(next);
    bookmarksRef.current = next;
    saveBookmarks(next);
  }, []);

  const clearAll = useCallback(() => {
    commit([]);
  }, [commit]);

  const add = useCallback(
    (name: string, view: View): Bookmark => {
      const bookmark: Bookmark = {
        id: crypto.randomUUID(),
        name: name.trim() || "Untitled view",
        view: { ...view },
      };
      commit([...bookmarksRef.current, bookmark]);
      return bookmark;
    },
    [commit],
  );

  const remove = useCallback(
    (id: string) => {
      commit(bookmarksRef.current.filter((b) => b.id !== id));
    },
    [commit],
  );

  const rename = useCallback(
    (id: string, name: string) => {
      commit(
        bookmarksRef.current.map((b) =>
          b.id === id ? { ...b, name: name.trim() || b.name } : b,
        ),
      );
    },
    [commit],
  );

  const getByIndex = useCallback((index: number): Bookmark | undefined => {
    return bookmarksRef.current[index];
  }, []);

  return { bookmarks, add, remove, rename, getByIndex, clearAll };
}
