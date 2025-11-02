import React from 'react';
import { useAuth } from '../contexts/AuthContext';

const Dashboard: React.FC = () => {
    const { user } = useAuth();

    return (
        <div className="h-full flex items-center justify-center">
            <div className="text-center">
                <div className="flex items-center justify-center gap-4 mb-6">
                    <img src="/ea-studio-logo.png" alt="EA Studio Logo" className="w-16 h-16" />
                    <h1 className="text-5xl font-bold text-slate-100 tracking-tight">
                        <span className="bg-clip-text text-transparent bg-gradient-to-r from-yellow-400 to-blue-400">EA</span> Studio
                    </h1>
                </div>
                <h2 className="text-2xl font-semibold text-slate-300">
                    Selamat Datang Kembali, <span className="text-blue-400">{user?.email}</span>
                </h2>
                <p className="mt-4 max-w-2xl mx-auto text-slate-400">
                    Pilih alat dari sidebar untuk memulai perjalanan kreatif Anda. Ubah ide menjadi video, cerita, dan banyak lagi dengan kekuatan AI.
                </p>
            </div>
        </div>
    );
};

export default Dashboard;