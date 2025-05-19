import { Mail, Calendar, User2, Phone } from 'lucide-react';
import UserActions from './UserActions';
import { Role, User } from '@/types';

interface UserTableProps {
  users: User[];
  roles: Role[];
}

export default function UserTable({ users, roles }: UserTableProps) {
  return (
    <div className="rounded-md border overflow-hidden">
      <table className="w-full">
        <thead className="bg-muted/50">
          <tr>
            <th className="w-[100px] p-4 text-left">User</th>
            <th className="p-4 text-left">Email</th>
            <th className="p-4 text-left">Phone</th>
            <th className="p-4 text-left">Status</th>
            <th className="p-4 text-left">Role</th>
            <th className="p-4 text-right">Joined</th>
            <th className="p-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.length > 0 ? (
            users.map((user) => (
              <tr key={user.id} className="hover:bg-muted/50 border-t">
                <td className="p-2 font-medium">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center">
                      {user.avatar ? (
                        <img
                          src={user.avatar}
                          alt={user.name}
                          className="rounded-full h-full w-full object-cover"
                        />
                      ) : (
                        <User2 className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    <span>{user.name}</span>
                  </div>
                </td>
                <td className="p-2">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    <span>{user.email}</span>
                  </div>
                </td>
                <td className="p-2">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-4 w-4" />
                    <span>{user.phone_number}</span>
                  </div>
                </td>
                <td className="p-2">
                  <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-secondary text-secondary-foreground">
                    Active
                  </span>
                </td>
                <td className="p-2">
                  <span className="text-sm">
                    {user.roles?.[0]?.name || 'Member'}
                  </span>
                </td>
                <td className="p-2 text-right">
                  <div className="flex items-center justify-end gap-2 text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>
                      {new Date(user.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                </td>
                <td className="p-2 text-right">
                  <UserActions user={user} roles={roles} />
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={7} className="p-12 text-center">
                <NoUsersFound />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function NoUsersFound() {
  return (
    <div className="flex flex-col items-center justify-center">
      <User2 className="h-12 w-12 text-muted-foreground" />
      <h3 className="mt-4 text-lg font-medium">No users found</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        There are currently no users to display.
      </p>
    </div>
  );
}