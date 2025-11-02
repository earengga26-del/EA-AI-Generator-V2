import React from 'react';

const CreativeHub: React.FC = () => {
    return (
        <div className="flex flex-col items-center justify-center h-full text-center text-slate-600 pt-16">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-16 h-16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            <h2 className="mt-4 text-xl font-semibold text-slate-400">Creative Hub Dinonaktifkan</h2>
            <p className="mt-1 text-slate-500">Fitur ini, yang sebelumnya menggunakan Supabase, telah dinonaktifkan untuk fokus pada sistem otentikasi lokal.</p>
        </div>
    );
};

export default CreativeHub;
