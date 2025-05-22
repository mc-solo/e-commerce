import React, { useState, useEffect, useRef, useCallback } from 'react';
import { router } from '@inertiajs/react';

interface SearchBoxProps {
  /** current search term (so we can show existing q on mount) */
  initial?: string;
}

const useDebounce = <T,>(value: T, delay: number): T => {
  const [debounced, setDebounced] = useState<T>(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    timer.current = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer.current);
  }, [value, delay]);

  return debounced;
};

const SearchBox: React.FC<SearchBoxProps> = ({ initial = '' }) => {
  const [query, setQuery] = useState<string>(initial);
  const debouncedQuery = useDebounce(query, 300);
  const isInitialRender = useRef(true);

  // Fires on debounced change
  const fireSearch = useCallback((q: string) => {
    console.log("firing search with", q);   //debug log
    // If empty, still send so we clear filters
    router.get('/home', { q, page:1 }, {
      preserveState: true,
      preserveScroll: true,
      only: ['products', 'pagination', 'search'],
    });
  }, []);

  useEffect(() => {
    if(isInitialRender.current){
      isInitialRender.current= false;
      return;
    }
    // avoid searching on initial render twice
    fireSearch(debouncedQuery);
  }, [debouncedQuery, fireSearch]);

  return (
    <input
      type="text"
      value={query}
      onChange={e => setQuery(e.target.value)}
      placeholder="Search products..."
      aria-label="Search products"
      className="px-4 py-2 border rounded-md w-full focus:outline-none focus:ring-2 focus:ring-white/50"
    />
  );
};

export default SearchBox; 