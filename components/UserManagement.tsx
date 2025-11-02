import React, { useState, useEffect, useMemo } from 'react';
import type { LocalUser } from '../types';
import { usersService, type RemoteUser } from '../services/usersService';
import Button from './Button';
import { useAuth } from '../contexts/AuthContext';

// Storage is managed via usersService (remote GAS if configured, otherwise local fallback)

const UserManagement: React.FC = () => {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState<LocalUser[]>([]);
    const [notification, setNotification] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [loadingById, setLoadingById] = useState<Record<string, boolean>>({});

    const refetch = async () => {
        const list = await usersService.listUsers();
        setUsers(list as any);
    };

    useEffect(() => {
        refetch();
    }, []);

    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => setNotification(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [notification]);

    useEffect(() => {
        if (errorMsg) {
            const timer = setTimeout(() => setErrorMsg(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [errorMsg]);

    const handleUpdateStatus = async (userId: string, newStatus: 'active' | 'blocked') => {
        if (!window.confirm(`Are you sure you want to ${newStatus === 'active' ? 'approve' : 'block'} this user?`)) return;
        try {
            setLoadingById(prev => ({ ...prev, [userId]: true }));
            await usersService.updateStatus(userId, newStatus);
            const list = await usersService.listUsers();
            setUsers(list as any);
            setNotification(`User has been ${newStatus === 'active' ? 'approved' : 'blocked'}.`);
        } catch (err: any) {
            setErrorMsg(err?.message || 'Failed to update status.');
        } finally {
            setLoadingById(prev => { const { [userId]: _, ...rest } = prev; return rest; });
        }
    };

    const handleDeleteUser = async (userId: string) => {
        if (!window.confirm('Are you sure you want to permanently delete this user? This action cannot be undone.')) return;
        try {
            setLoadingById(prev => ({ ...prev, [userId]: true }));
            await usersService.deleteUser(userId);
            const list = await usersService.listUsers();
            setUsers(list as any);
            setNotification('User has been deleted.');
        } catch (err: any) {
            setErrorMsg(err?.message || 'Failed to delete user.');
        } finally {
            setLoadingById(prev => { const { [userId]: _, ...rest } = prev; return rest; });
        }
    };

    const pendingUsers = useMemo(() => 
        users
            .filter(u => u.status === 'pending')
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()), 
    [users]);

    const allUsers = useMemo(() => 
        [...users].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), 
    [users]);

    const getStatusBadge = (status: LocalUser['status']) => {
        switch (status) {
            case 'active': return <span className="px-2 py-0.5 text-xs font-semibold text-green-300 bg-green-500/20 rounded-full">Active</span>;
            case 'pending': return <span className="px-2 py-0.5 text-xs font-semibold text-yellow-300 bg-yellow-500/20 rounded-full">Pending</span>;
            case 'blocked': return <span className="px-2 py-0.5 text-xs font-semibold text-red-300 bg-red-500/20 rounded-full">Blocked</span>;
        }
    };

    const UserTable: React.FC<{ title: string, userList: LocalUser[] }> = ({ title, userList }) => (
        <div className="bg-slate-900 rounded-lg border border-slate-800 overflow-hidden">
            <h3 className="p-4 text-lg font-semibold border-b border-slate-800">{title} ({userList.length})</h3>
            {userList.length === 0 ? <p className="p-4 text-sm text-slate-500">No users in this category.</p> : (
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-800 text-xs text-slate-400 uppercase">
                        <tr>
                            <th className="px-4 py-3">Email / Username</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Role</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {userList.map(u => (
                            <tr key={u.id} className="border-t border-slate-800 hover:bg-slate-800/50">
                                <td className="px-4 py-3 font-medium text-slate-300">{u.email}</td>
                                <td className="px-4 py-3">{getStatusBadge(u.status)}</td>
                                <td className="px-4 py-3 capitalize">{u.role}</td>
                                <td className="px-4 py-3">
                                    <div className="flex justify-end items-center gap-2">
                                        {u.id !== currentUser?.id && (
                                          <>
                                            {u.status === 'pending' && (
                                              <Button size="sm" onClick={() => handleUpdateStatus(u.id, 'active')} disabled={!!loadingById[u.id]}>
                                                {loadingById[u.id] ? 'Approving...' : 'Approve'}
                                              </Button>
                                            )}
                                            {u.status === 'active' && (
                                              <Button size="sm" variant="secondary" className="!text-yellow-400 !border-yellow-400/50 hover:!bg-yellow-500/20" onClick={() => handleUpdateStatus(u.id, 'blocked')} disabled={!!loadingById[u.id]}>
                                                {loadingById[u.id] ? 'Blocking...' : 'Block'}
                                              </Button>
                                            )}
                                            {u.status === 'blocked' && (
                                              <Button size="sm" variant="secondary" className="!text-green-400 !border-green-400/50 hover:!bg-green-500/20" onClick={() => handleUpdateStatus(u.id, 'active')} disabled={!!loadingById[u.id]}>
                                                {loadingById[u.id] ? 'Unblocking...' : 'Unblock'}
                                              </Button>
                                            )}
                                            <Button size="sm" variant="secondary" className="!text-red-400 !border-red-400/50 hover:!bg-red-500/20" onClick={() => handleDeleteUser(u.id)} disabled={!!loadingById[u.id]}>
                                              {loadingById[u.id] ? 'Deleting...' : 'Delete'}
                                            </Button>
                                          </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            )}
        </div>
    );

    return (
        <div className="space-y-8">
            {notification && (
                <div className="fixed top-24 right-6 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg animate-fade-in-fast z-50">
                    {notification}
                </div>
            )}
            {errorMsg && (
                <div className="fixed top-36 right-6 bg-red-600 text-white px-4 py-2 rounded-lg shadow-lg animate-fade-in-fast z-50">
                    {errorMsg}
                </div>
            )}
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">User Management</h2>
                <div className="flex items-center gap-2">
                    <Button variant="secondary" onClick={async()=>{ await refetch(); setNotification('Refreshed users from Google Sheets'); }}>
                        Refresh
                    </Button>
                </div>
            </div>
            <UserTable title="Pending Approval" userList={pendingUsers} />
            <UserTable title="All Users" userList={allUsers} />
        </div>
    );
};

export default UserManagement;