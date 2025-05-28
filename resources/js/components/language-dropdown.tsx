import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { GlobeAltIcon } from '@heroicons/react/24/outline';

export function LanguageDropdown() {
  // this is just a UI placeholder for now, no functionality, but we'll later implement in on the backend side
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Change language">
          <GlobeAltIcon className="h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem>English</DropdownMenuItem>
        <DropdownMenuItem>አማርኛ</DropdownMenuItem>
        <DropdownMenuItem>ትግርኛ</DropdownMenuItem>
        <DropdownMenuItem>Afan Oromo</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
