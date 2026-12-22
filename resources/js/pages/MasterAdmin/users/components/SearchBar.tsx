import { Command, Search } from 'lucide-react';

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
          className="bg-brand pointer-events-none absolute right-3 top-1/2 hidden h-8 -translate-y-1/2 items-center justify-center rounded-full px-3 text-black md:inline-flex"
        >
          <span className="inline-flex h-8 -translate-x-[0.5px] items-center justify-center gap-[10px]">
            <Command size={19} strokeWidth={2.2} className="shrink-0" />
            <span className="inline-flex h-8 items-center justify-center text-[22px] leading-none font-medium">K</span>
          </span>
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