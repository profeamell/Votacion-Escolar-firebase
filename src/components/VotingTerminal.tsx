import { useState, useEffect } from 'react';
import { User, Config, Candidate, Role } from '../types';
import { CheckCircle2, LogOut, Power, User as UserIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface VotingTerminalProps {
  user: User;
  config: Config;
  candidates: Candidate[];
  onLogout: () => void;
  onCastVote: (candidateId: string | null, role: string, stationId: string, stationName: string) => Promise<void>;
}

export function VotingTerminal({ user, config, candidates, onLogout, onCastVote }: VotingTerminalProps) {
  const [step, setStep] = useState<'PERSONERO' | 'CONTRALOR' | 'SUCCESS'>('PERSONERO');
  const [selectedPersonero, setSelectedPersonero] = useState<string | null>(null);
  const [selectedContralor, setSelectedContralor] = useState<string | null>(null);
  const [isStationEnabled, setIsStationEnabled] = useState(true);

  const filteredCandidates = candidates.filter(c => c.role === step);

  const handleVote = async (candidateId: string | null) => {
    if (step === 'PERSONERO') {
      setSelectedPersonero(candidateId);
      setStep('CONTRALOR');
    } else if (step === 'CONTRALOR') {
      setSelectedContralor(candidateId);
      
      // Submit both votes
      try {
        await onCastVote(selectedPersonero, 'PERSONERO', user.id, user.name);
        await onCastVote(candidateId, 'CONTRALOR', user.id, user.name);
        setStep('SUCCESS');
        setTimeout(() => {
          setStep('PERSONERO');
          setSelectedPersonero(null);
          setSelectedContralor(null);
        }, 3000);
      } catch (err) {
        alert('Error al registrar el voto');
      }
    }
  };

  if (!config.is_enabled || !isStationEnabled) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-24 h-24 bg-slate-800 rounded-full flex items-center justify-center mb-8">
          <Power className="w-12 h-12 text-slate-500" />
        </div>
        <h1 className="text-4xl font-black text-white mb-4">TERMINAL DESHABILITADA</h1>
        <p className="text-slate-400 text-xl max-w-md">
          Esta mesa de votación se encuentra inactiva temporalmente. Por favor, espere instrucciones del jurado.
        </p>
        <div className="mt-12 flex gap-4">
          <button 
            onClick={() => setIsStationEnabled(true)}
            className="px-8 py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all"
          >
            Habilitar Mesa
          </button>
          <button 
            onClick={onLogout}
            className="px-8 py-4 bg-slate-800 text-white font-bold rounded-2xl hover:bg-slate-700 transition-all flex items-center gap-2"
          >
            <LogOut className="w-5 h-5" /> Salir
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-100 px-8 py-6 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white">
            <UserIcon className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-black text-xl text-slate-900">{config.title}</h2>
            <p className="text-slate-500 text-sm font-bold uppercase tracking-wider">{user.name}</p>
          </div>
        </div>
        <button 
          onClick={() => setIsStationEnabled(false)}
          className="p-4 bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-500 rounded-2xl transition-all"
          title="Deshabilitar Mesa"
        >
          <Power className="w-6 h-6" />
        </button>
      </header>

      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        <AnimatePresence mode="wait">
          {step === 'SUCCESS' ? (
            <motion.div 
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="h-full flex flex-col items-center justify-center text-center py-20"
            >
              <div className="w-32 h-32 bg-emerald-100 rounded-full flex items-center justify-center mb-8">
                <CheckCircle2 className="w-20 h-20 text-emerald-600" />
              </div>
              <h1 className="text-6xl font-black text-slate-900 mb-4">¡VOTO REGISTRADO!</h1>
              <p className="text-2xl text-slate-500 font-medium">Gracias por participar en la democracia escolar.</p>
              <p className="mt-8 text-slate-400 font-bold animate-pulse">Preparando siguiente votante...</p>
            </motion.div>
          ) : (
            <motion.div 
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-12"
            >
              <div className="text-center">
                <span className="px-6 py-2 bg-indigo-100 text-indigo-700 rounded-full text-sm font-black tracking-widest uppercase mb-4 inline-block">
                  PASO {step === 'PERSONERO' ? '1' : '2'} DE 2
                </span>
                <h1 className="text-5xl font-black text-slate-900 mt-2">
                  ELIJA SU {step}
                </h1>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredCandidates.map((candidate) => (
                  <button
                    key={candidate.id}
                    onClick={() => handleVote(candidate.id)}
                    className="group bg-white rounded-[3rem] p-8 shadow-xl hover:shadow-2xl hover:shadow-indigo-100 border border-slate-100 transition-all active:scale-[0.98] text-left relative overflow-hidden"
                  >
                    <div className="flex items-center gap-6">
                      <div className="w-32 h-32 rounded-[2rem] overflow-hidden bg-slate-100 border-4 border-slate-50 shadow-inner flex-shrink-0">
                        {candidate.photo ? (
                          <img src={candidate.photo} alt={candidate.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-300">
                            <UserIcon className="w-12 h-12" />
                          </div>
                        )}
                      </div>
                      <div>
                        <span className="text-5xl font-black text-indigo-600 mb-2 block">#{candidate.number}</span>
                        <h3 className="text-2xl font-black text-slate-900 leading-tight">{candidate.name}</h3>
                      </div>
                    </div>
                    <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-bl-[3rem] -mr-8 -mt-8 group-hover:bg-indigo-600 transition-colors flex items-end justify-start p-6">
                      <CheckCircle2 className="w-8 h-8 text-indigo-200 group-hover:text-white" />
                    </div>
                  </button>
                ))}

                {/* Voto en Blanco */}
                <button
                  onClick={() => handleVote(null)}
                  className="group bg-white rounded-[3rem] p-8 shadow-xl hover:shadow-2xl border-4 border-dashed border-slate-200 transition-all active:scale-[0.98] flex flex-col items-center justify-center text-center gap-4 min-h-[180px]"
                >
                  <div className="w-20 h-20 bg-slate-50 rounded-2xl border-2 border-slate-200 flex items-center justify-center group-hover:bg-white group-hover:border-indigo-600 transition-all">
                    <div className="w-10 h-10 bg-white shadow-sm rounded-lg" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-400 group-hover:text-indigo-600 transition-colors uppercase">Voto en Blanco</h3>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
