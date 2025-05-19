import { MoreHorizontal, Trash2, Edit } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useState } from 'react';
import UserForm from './UserForm';
import { Dialog } from '@/components/ui/dialog';
import { useForm } from '@inertiajs/react';
import { Role, User } from '@/types';

interface UserActionsProps {
  user: User;
  roles: Role[];
}

export default function UserActions({ user, roles }: UserActionsProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const { delete: destroy } = useForm();

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this user?')) {
      destroy(route('users.destroy', user.id), {
        preserveScroll: true,
        onSuccess: () => {
          console.log('User deleted successfully');
        },
        onError: () => {
          alert('Failed to delete user');
        }
      });
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-8 w-8 p-0">
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
            <Edit className="mr-2 h-4 w-4" />
            <span>Edit</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={handleDelete}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            <span>Delete</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <UserForm 
          user={user}
          roles={roles}
          onClose={() => setIsEditOpen(false)}
          isEdit
        />
      </Dialog>
    </>
  );
}