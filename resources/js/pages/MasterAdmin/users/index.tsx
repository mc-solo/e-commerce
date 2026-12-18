// src/pages/users/index.tsx
import MasterAppLayout from '@/layouts/master-app-layout';
import { Head, Link } from '@inertiajs/react';
import UserTable from './components/UserTable';
import SearchBar from './components/SearchBar';
import { useState } from 'react';
import { HomePageProps } from '@/types';
import { Dialog } from '@/components/ui/dialog';
import UserForm from './components/UserForm';
import { Button } from '@/components/ui/button';

export default function Homepage({ users, roles }: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Client-side filtering (optional - you might want server-side instead)
  const filteredUsers = users.data.filter(
    (user) =>
      (user.name ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.email ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.phone_number && user.phone_number.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <MasterAppLayout>
      <Head title="Users" />
      <div className="p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">User Management</h1>
            <p className="text-muted-foreground">
              Manage all registered users in your system
            </p>
          </div>
          <SearchBar 
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onAddUser={() => setIsDialogOpen(true)}
          />
        </div>

        <UserTable 
          users={searchQuery ? filteredUsers : users.data}
          roles={roles}
        />

        {/* Pagination Controls */}
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Showing <span className="font-medium">{users.from}</span> to <span className="font-medium">{users.to}</span> of{' '}
            <span className="font-medium">{users.total}</span> users
          </div>
          <div className="flex gap-1">
            {users.links.map((link, index) => (
              <Link
                key={index}
                href={link.url || '#'}
                preserveState
                className={`px-3 py-1 rounded-md ${
                  link.active
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-accent'
                } ${
                  !link.url ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                }`}
                dangerouslySetInnerHTML={{ __html: link.label }}
              />
            ))}
          </div>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <UserForm 
            roles={roles} 
            onClose={() => setIsDialogOpen(false)} 
          />
        </Dialog>
      </div>
    </MasterAppLayout>
  );
}