import { Search } from 'lucide-react';

interface SearchBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onAddUser: () => void;
}

export default function SearchBar({ searchQuery, onSearchChange, onAddUser }: SearchBarProps) {
  return (
    <div className="flex gap-2">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          placeholder="Search users..."
          className="pl-9 pr-14 w-full md:w-[300px] h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 hidden h-[22px] -translate-y-1/2 items-center gap-[3px] rounded-md border border-black/10 bg-white/90 px-2 text-black/60 shadow-[0_1px_0_rgba(0,0,0,0.18),inset_0_-1px_0_rgba(0,0,0,0.12)] md:inline-flex dark:border-white/15 dark:bg-white/10 dark:text-white/70"
        >
          <span className="text-[15px] leading-none">⌘</span>
          <span className="text-[11px] leading-none font-semibold">K</span>
        </kbd>
      </div>
      <button
        onClick={onAddUser}
        className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
      >
        Add User
      </button>
    </div>
  );
}