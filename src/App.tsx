import { useState } from 'react';
import { useApp } from './hooks/useApp';
import { Login } from './components/Login';
import { VotingTerminal } from './components/VotingTerminal';
import { AdminDashboard } from './components/AdminDashboard';
import { Loader2 } from 'lucide-react';

export default function App() {
  const { 
    user, 
    config, 
    candidates, 
    results, 
    loading, 
    login, 
    loginWithGoogle,
    logout, 
    refreshResults, 
    refreshCandidates, 
    refreshConfig, 
    castVote 
  } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={login} onGoogleLogin={loginWithGoogle} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {user.role === 'ADMIN' ? (
        <AdminDashboard 
          user={user} 
          config={config!} 
          candidates={candidates} 
          results={results}
          onLogout={logout}
          onRefreshResults={refreshResults}
          onRefreshCandidates={refreshCandidates}
          onRefreshConfig={refreshConfig}
        />
      ) : (
        <VotingTerminal 
          user={user} 
          config={config!} 
          candidates={candidates} 
          onLogout={logout}
          onCastVote={castVote}
        />
      )}
    </div>
  );
}
