import { useState, useEffect } from 'react';
import { User, Config, Candidate, VoteResult } from '../types';
import { db } from '../firebase';
import { 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc, 
  doc, 
  updateDoc, 
  query, 
  where, 
  writeBatch
} from 'firebase/firestore';
import { 
  LayoutDashboard, 
  Users, 
  Settings, 
  BarChart3, 
  LogOut, 
  Plus, 
  Trash2, 
  FileText, 
  AlertTriangle,
  Crown,
  CheckCircle2,
  XCircle,
  Shield,
  UserPlus,
  Edit2,
  Key
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface AdminDashboardProps {
  user: User;
  config: Config;
  candidates: Candidate[];
  results: VoteResult[];
  onLogout: () => void;
  onRefreshResults: () => void;
  onRefreshCandidates: () => void;
  onRefreshConfig: () => void;
}

export function AdminDashboard({ 
  user, 
  config, 
  candidates, 
  results, 
  onLogout,
  onRefreshResults,
  onRefreshCandidates,
  onRefreshConfig
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'results' | 'candidates' | 'config' | 'users'>('results');
  const [isAddingCandidate, setIsAddingCandidate] = useState(false);
  const [newCandidate, setNewCandidate] = useState({ name: '', number: '', role: 'PERSONERO', photo: '' });
  
  const [users, setUsers] = useState<User[]>([]);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newUser, setNewUser] = useState({ username: '', password: '', name: '', role: 'MESA' });

  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers();
    }
  }, [activeTab]);

  const fetchUsers = async () => {
    const snapshot = await getDocs(collection(db, 'users'));
    const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
    setUsers(data);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'users'), newUser);
      setIsAddingUser(false);
      setNewUser({ username: '', password: '', name: '', role: 'MESA' });
      fetchUsers();
    } catch (err: any) {
      console.error("Error al agregar usuario:", err);
      alert(err.message || 'Error al guardar el usuario');
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      const userRef = doc(db, 'users', editingUser.id);
      await updateDoc(userRef, newUser);
      setEditingUser(null);
      setNewUser({ username: '', password: '', name: '', role: 'MESA' });
      fetchUsers();
    } catch (err: any) {
      console.error("Error al actualizar usuario:", err);
      alert(err.message || 'Error al actualizar el usuario');
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (id === user.id) return alert('No puedes eliminarte a ti mismo');
    if (confirm('¿Eliminar este usuario?')) {
      await deleteDoc(doc(db, 'users', id));
      fetchUsers();
    }
  };

  const startEditUser = (u: User) => {
    setEditingUser(u);
    setNewUser({ username: u.username, password: '', name: u.name, role: u.role });
    setIsAddingUser(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewCandidate({ ...newCandidate, photo: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'candidates'), {
        ...newCandidate,
        number: parseInt(newCandidate.number)
      });
      setIsAddingCandidate(false);
      setNewCandidate({ name: '', number: '', role: 'PERSONERO', photo: '' });
      onRefreshCandidates();
    } catch (err: any) {
      console.error("Error al agregar candidato:", err);
      alert(err.message || 'Error al guardar el candidato');
    }
  };

  const handleDeleteCandidate = async (id: string) => {
    if (confirm('¿Está seguro de eliminar este candidato?')) {
      await deleteDoc(doc(db, 'candidates', id));
      onRefreshCandidates();
    }
  };

  const handleUpdateConfig = async (updates: Partial<Config>) => {
    const configRef = doc(db, 'config', 'global');
    await updateDoc(configRef, updates);
    onRefreshConfig();
  };

  const handleResetVotes = async () => {
    if (confirm('¿ESTÁ SEGURO? Esta acción borrará todos los votos registrados hasta el momento.')) {
      const snapshot = await getDocs(collection(db, 'votes'));
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      onRefreshResults();
    }
  };

  const handleFormatSystem = async () => {
    if (confirm('¡ADVERTENCIA CRÍTICA! Esta acción eliminará TODOS los candidatos y votos. El sistema quedará vacío.')) {
      const batch = writeBatch(db);
      
      const votesSnapshot = await getDocs(collection(db, 'votes'));
      votesSnapshot.docs.forEach(doc => batch.delete(doc.ref));
      
      const candidatesSnapshot = await getDocs(collection(db, 'candidates'));
      candidatesSnapshot.docs.forEach(doc => batch.delete(doc.ref));
      
      await batch.commit();
      onRefreshCandidates();
      onRefreshResults();
    }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    const timestamp = new Date().toLocaleString();
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(79, 70, 229); // Indigo 600
    doc.text(config.title, 105, 20, { align: 'center' });
    
    doc.setFontSize(16);
    doc.setTextColor(30, 41, 59); // Slate 800
    doc.text('ACTA DE ESCRUTINIO FINAL', 105, 30, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // Slate 500
    doc.text(`Generado el: ${timestamp}`, 105, 38, { align: 'center' });

    // Results Table
    const tableData: any[] = [];
    
    ['PERSONERO', 'CONTRALOR'].forEach(role => {
      tableData.push([{ content: `CARGO: ${role}`, colSpan: 4, styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }]);
      
      const roleCandidates = candidates.filter(c => c.role === role);
      let roleTotalVotes = 0;

      roleCandidates.forEach(cand => {
        const totalVotes = results
          .filter(r => r.candidate_id === cand.id)
          .reduce((sum, r) => sum + r.count, 0);
        roleTotalVotes += totalVotes;
        tableData.push([cand.number, cand.name, role, totalVotes]);
      });

      // Blank votes for role
      const blankVotes = results
        .filter(r => r.candidate_id === null && r.role === role)
        .reduce((sum, r) => sum + r.count, 0);
      roleTotalVotes += blankVotes;
      tableData.push(['-', 'VOTO EN BLANCO', role, blankVotes]);

      // Total row for the role
      tableData.push([
        { content: `TOTAL VOTOS ${role}`, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', fillColor: [226, 232, 240] } },
        { content: roleTotalVotes, styles: { fontStyle: 'bold', fillColor: [226, 232, 240] } }
      ]);
    });

    autoTable(doc, {
      startY: 45,
      head: [['N°', 'Candidato', 'Cargo', 'Votos Totales']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] },
    });

    // Station Summary Table
    const stationSummaryData: any[] = [];
    const stationIds = Array.from(new Set(results.map(r => r.station_id)));
    
    stationIds.forEach(stationId => {
      const stationName = results.find(r => r.station_id === stationId)?.station_name || 'Mesa';
      const pVotes = results.filter(r => r.station_id === stationId && r.role === 'PERSONERO').reduce((sum, r) => sum + r.count, 0);
      const cVotes = results.filter(r => r.station_id === stationId && r.role === 'CONTRALOR').reduce((sum, r) => sum + r.count, 0);
      stationSummaryData.push([stationName, pVotes, cVotes, pVotes + cVotes]);
    });

    const summaryY = (doc as any).lastAutoTable.finalY + 15;
    doc.setFontSize(14);
    doc.text('RESUMEN DE VOTOS POR MESA', 105, summaryY, { align: 'center' });
    
    autoTable(doc, {
      startY: summaryY + 5,
      head: [['Mesa', 'Personero', 'Contralor', 'Total Mesa']],
      body: stationSummaryData,
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] },
    });

    // Station Breakdown
    doc.addPage();
    doc.text('DESGLOSE POR MESAS DE VOTACIÓN', 105, 20, { align: 'center' });

    const stationData: any[] = [];
    const stations = Array.from(new Set(results.map(r => r.station_id)));
    
    stations.forEach(stationId => {
      const stationName = results.find(r => r.station_id === stationId)?.station_name || 'Mesa';
      stationData.push([{ content: `MESA: ${stationName}`, colSpan: 4, styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }]);
      
      ['PERSONERO', 'CONTRALOR'].forEach(role => {
        stationData.push([{ content: `CARGO: ${role}`, colSpan: 4, styles: { fillColor: [226, 232, 240], fontStyle: 'italic' } }]);
        
        const roleCandidates = candidates.filter(c => c.role === role);
        let roleTotalVotes = 0;

        roleCandidates.forEach(cand => {
          const votes = results.find(r => r.station_id === stationId && r.candidate_id === cand.id && r.role === role)?.count || 0;
          roleTotalVotes += votes;
          stationData.push([cand.number, cand.name, role, votes]);
        });

        // Blank votes for role
        const blankVotes = results.find(r => r.station_id === stationId && r.candidate_id === null && r.role === role)?.count || 0;
        roleTotalVotes += blankVotes;
        stationData.push(['-', 'VOTO EN BLANCO', role, blankVotes]);

        // Total row for the role in this station
        stationData.push([
          { content: `TOTAL VOTOS ${role} EN MESA`, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', fillColor: [241, 245, 249] } },
          { content: roleTotalVotes, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }
        ]);
      });
    });

    autoTable(doc, {
      startY: 30,
      head: [['N°', 'Candidato', 'Cargo', 'Votos en Mesa']],
      body: stationData,
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] }, // Emerald 500
    });

    // Signatures
    const finalY = (doc as any).lastAutoTable.finalY + 30;
    doc.line(20, finalY, 80, finalY);
    doc.text('Firma Jurado 1', 20, finalY + 5);
    
    doc.line(130, finalY, 190, finalY);
    doc.text('Firma Jurado 2', 130, finalY + 5);

    doc.save(`Escrutinio_${config.title.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 bg-white border-r border-slate-100 flex flex-col p-8">
        <div className="flex items-center gap-4 mb-12">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-100">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="font-black text-xl tracking-tight">GOBIERNO ESCOLAR</h1>
        </div>

        <nav className="flex-1 space-y-2">
          <button 
            onClick={() => setActiveTab('results')}
            className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold transition-all ${activeTab === 'results' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <BarChart3 className="w-5 h-5" /> Resultados
          </button>
          <button 
            onClick={() => setActiveTab('candidates')}
            className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold transition-all ${activeTab === 'candidates' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <Users className="w-5 h-5" /> Candidatos
          </button>
          <button 
            onClick={() => { setActiveTab('users'); fetchUsers(); }}
            className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold transition-all ${activeTab === 'users' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <UserPlus className="w-5 h-5" /> Usuarios
          </button>
          <button 
            onClick={() => setActiveTab('config')}
            className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold transition-all ${activeTab === 'config' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <Settings className="w-5 h-5" /> Configuración
          </button>
        </nav>

        <button 
          onClick={onLogout}
          className="mt-auto flex items-center gap-4 px-6 py-4 rounded-2xl font-bold text-red-500 hover:bg-red-50 transition-all"
        >
          <LogOut className="w-5 h-5" /> Cerrar Sesión
        </button>
      </aside>

      {/* Content */}
      <main className="flex-1 bg-slate-50 overflow-y-auto p-12">
        <div className="max-w-6xl mx-auto">
          {activeTab === 'results' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-black text-slate-900">Escrutinio en Tiempo Real</h2>
                  <p className="text-slate-500 font-medium mt-2">Seguimiento detallado de la jornada electoral.</p>
                </div>
                <button 
                  onClick={generatePDF}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-4 rounded-2xl font-black shadow-xl shadow-emerald-100 transition-all active:scale-95"
                >
                  <FileText className="w-5 h-5" /> GENERAR ACTA PDF
                </button>
              </div>

              {['PERSONERO', 'CONTRALOR'].map(role => {
                const roleResults = results.filter(r => r.role === role);
                const totalVotes = roleResults.reduce((sum, r) => sum + r.count, 0);
                const candidatesForRole = candidates.filter(c => c.role === role);
                
                // Calculate totals per candidate
                const candidateTotals = candidatesForRole.map(cand => ({
                  ...cand,
                  votes: roleResults.filter(r => r.candidate_id === cand.id).reduce((sum, r) => sum + r.count, 0)
                })).sort((a, b) => b.votes - a.votes);

                const blankVotes = roleResults.filter(r => r.candidate_id === null).reduce((sum, r) => sum + r.count, 0);
                const winner = candidateTotals[0]?.votes > 0 ? candidateTotals[0] : null;

                return (
                  <div key={role} className="bg-white rounded-[3rem] p-10 shadow-xl border border-slate-100">
                    <div className="flex justify-between items-center mb-8">
                      <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">{role}S</h3>
                      <span className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl font-black text-sm">
                        TOTAL VOTOS: {totalVotes}
                      </span>
                    </div>

                    <div className="grid gap-6">
                      {candidateTotals.map((cand, idx) => (
                        <div key={cand.id} className="relative">
                          <div className="flex items-center gap-6 mb-2">
                            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-100 flex-shrink-0">
                              {cand.photo ? <img src={cand.photo} className="w-full h-full object-cover" /> : <Users className="w-full h-full p-4 text-slate-300" />}
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between items-center mb-1">
                                <span className="font-black text-slate-900 flex items-center gap-2">
                                  #{cand.number} {cand.name}
                                  {winner?.id === cand.id && <Crown className="w-5 h-5 text-yellow-500" />}
                                </span>
                                <span className="font-black text-indigo-600">
                                  {cand.votes} votos ({totalVotes > 0 ? ((cand.votes / totalVotes) * 100).toFixed(1) : 0}%)
                                </span>
                              </div>
                              <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-indigo-600 rounded-full transition-all duration-1000"
                                  style={{ width: `${totalVotes > 0 ? (cand.votes / totalVotes) * 100 : 0}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                      
                      {/* Voto en Blanco */}
                      <div className="flex items-center gap-6 opacity-60">
                        <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-slate-200 flex items-center justify-center flex-shrink-0">
                          <div className="w-6 h-6 bg-white border border-slate-200" />
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-bold text-slate-500">VOTO EN BLANCO</span>
                            <span className="font-bold text-slate-500">
                              {blankVotes} votos ({totalVotes > 0 ? ((blankVotes / totalVotes) * 100).toFixed(1) : 0}%)
                            </span>
                          </div>
                          <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-slate-300 rounded-full"
                              style={{ width: `${totalVotes > 0 ? (blankVotes / totalVotes) * 100 : 0}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Resumen por Mesas */}
              <div className="bg-white rounded-[3rem] p-10 shadow-xl border border-slate-100">
                <div className="flex justify-between items-center mb-8">
                  <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Votos por Mesa</h3>
                </div>
                <div className="overflow-hidden rounded-2xl border border-slate-100">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="px-6 py-4 font-black text-slate-900">Mesa de Votación</th>
                        <th className="px-6 py-4 font-black text-slate-900 text-center">Votos Personero</th>
                        <th className="px-6 py-4 font-black text-slate-900 text-center">Votos Contralor</th>
                        <th className="px-6 py-4 font-black text-slate-900 text-center bg-indigo-50 text-indigo-600">Total Mesa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Array.from(new Set(results.map(r => r.station_id))).map(stationId => {
                        const stationName = results.find(r => r.station_id === stationId)?.station_name || 'Mesa';
                        const personeroVotes = results
                          .filter(r => r.station_id === stationId && r.role === 'PERSONERO')
                          .reduce((sum, r) => sum + r.count, 0);
                        const contralorVotes = results
                          .filter(r => r.station_id === stationId && r.role === 'CONTRALOR')
                          .reduce((sum, r) => sum + r.count, 0);
                        
                        return (
                          <tr key={stationId} className="hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-4 font-bold text-slate-700">{stationName}</td>
                            <td className="px-6 py-4 text-center font-medium text-slate-600">{personeroVotes}</td>
                            <td className="px-6 py-4 text-center font-medium text-slate-600">{contralorVotes}</td>
                            <td className="px-6 py-4 text-center font-black text-indigo-600 bg-indigo-50/30">{personeroVotes + contralorVotes}</td>
                          </tr>
                        );
                      })}
                      {results.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-slate-400 italic font-medium">No hay votos registrados aún</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'candidates' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-black text-slate-900">Gestión de Candidatos</h2>
                  <p className="text-slate-500 font-medium mt-2">Máximo 5 candidatos por cargo.</p>
                </div>
                <button 
                  onClick={() => setIsAddingCandidate(true)}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-black shadow-xl shadow-indigo-100 transition-all active:scale-95"
                >
                  <Plus className="w-5 h-5" /> NUEVO CANDIDATO
                </button>
              </div>

              {isAddingCandidate && (
                <div className="bg-white rounded-[3rem] p-10 shadow-xl border-2 border-indigo-100 animate-in zoom-in-95">
                  <form onSubmit={handleAddCandidate} className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">Nombre Completo</label>
                        <input 
                          type="text" 
                          required
                          value={newCandidate.name}
                          onChange={e => setNewCandidate({...newCandidate, name: e.target.value})}
                          className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-medium" 
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-bold text-slate-700 mb-2">Número</label>
                          <input 
                            type="number" 
                            required
                            value={newCandidate.number}
                            onChange={e => setNewCandidate({...newCandidate, number: e.target.value})}
                            className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-medium" 
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-bold text-slate-700 mb-2">Cargo</label>
                          <select 
                            value={newCandidate.role}
                            onChange={e => setNewCandidate({...newCandidate, role: e.target.value})}
                            className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-medium"
                          >
                            <option value="PERSONERO">PERSONERO</option>
                            <option value="CONTRALOR">CONTRALOR</option>
                          </select>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-6">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">Fotografía</label>
                        <div className="flex items-center gap-6">
                          <div className="w-32 h-32 bg-slate-100 rounded-[2rem] overflow-hidden flex items-center justify-center border-2 border-dashed border-slate-200">
                            {newCandidate.photo ? <img src={newCandidate.photo} className="w-full h-full object-cover" /> : <Users className="w-10 h-10 text-slate-300" />}
                          </div>
                          <input type="file" accept="image/*" onChange={handlePhotoChange} className="text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100" />
                        </div>
                      </div>
                      <div className="flex gap-4 pt-4">
                        <button type="submit" className="flex-1 bg-indigo-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-indigo-100">GUARDAR</button>
                        <button type="button" onClick={() => setIsAddingCandidate(false)} className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black">CANCELAR</button>
                      </div>
                    </div>
                  </form>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {['PERSONERO', 'CONTRALOR'].map(role => (
                  <div key={role} className="space-y-6">
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                      {role}S <span className="text-slate-400 text-sm">({candidates.filter(c => c.role === role).length}/5)</span>
                    </h3>
                    <div className="space-y-4">
                      {candidates.filter(c => c.role === role).map(cand => (
                        <div key={cand.id} className="bg-white p-6 rounded-[2rem] shadow-md border border-slate-100 flex items-center justify-between group">
                          <div className="flex items-center gap-4">
                            <div className="w-16 h-16 bg-slate-50 rounded-2xl overflow-hidden">
                              {cand.photo ? <img src={cand.photo} className="w-full h-full object-cover" /> : <Users className="w-full h-full p-4 text-slate-200" />}
                            </div>
                            <div>
                              <span className="text-indigo-600 font-black text-xl">#{cand.number}</span>
                              <h4 className="font-black text-slate-900 leading-tight">{cand.name}</h4>
                            </div>
                          </div>
                          <button 
                            onClick={() => handleDeleteCandidate(cand.id)}
                            className="p-3 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      ))}
                      {candidates.filter(c => c.role === role).length === 0 && (
                        <div className="py-12 text-center bg-white rounded-[2rem] border-2 border-dashed border-slate-100">
                          <p className="text-slate-400 font-bold italic">Sin candidatos inscritos</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-black text-slate-900">Gestión de Usuarios</h2>
                  <p className="text-slate-500 font-medium mt-2">Administre los accesos de las mesas de votación.</p>
                </div>
                <button 
                  onClick={() => { setIsAddingUser(true); setEditingUser(null); setNewUser({ username: '', password: '', name: '', role: 'MESA' }); }}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-black shadow-xl shadow-indigo-100 transition-all active:scale-95"
                >
                  <UserPlus className="w-5 h-5" /> NUEVO USUARIO
                </button>
              </div>

              {isAddingUser && (
                <div className="bg-white rounded-[3rem] p-10 shadow-xl border-2 border-indigo-100 animate-in zoom-in-95">
                  <h3 className="text-xl font-black mb-6">{editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}</h3>
                  <form onSubmit={editingUser ? handleUpdateUser : handleAddUser} className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">Nombre de la Mesa / Persona</label>
                        <input 
                          type="text" 
                          required
                          value={newUser.name}
                          onChange={e => setNewUser({...newUser, name: e.target.value})}
                          className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-medium" 
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">Usuario (Login)</label>
                        <input 
                          type="text" 
                          required
                          value={newUser.username}
                          onChange={e => setNewUser({...newUser, username: e.target.value})}
                          className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-medium" 
                        />
                      </div>
                    </div>
                    <div className="space-y-6">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">Contraseña {editingUser && '(Dejar en blanco para no cambiar)'}</label>
                        <input 
                          type="password" 
                          required={!editingUser}
                          value={newUser.password}
                          onChange={e => setNewUser({...newUser, password: e.target.value})}
                          className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-medium" 
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">Rol</label>
                        <select 
                          value={newUser.role}
                          onChange={e => setNewUser({...newUser, role: e.target.value as any})}
                          className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-medium"
                        >
                          <option value="MESA">MESA DE VOTACIÓN</option>
                          <option value="ADMIN">ADMINISTRADOR</option>
                        </select>
                      </div>
                      <div className="flex gap-4 pt-4">
                        <button type="submit" className="flex-1 bg-indigo-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-indigo-100">
                          {editingUser ? 'ACTUALIZAR' : 'GUARDAR'}
                        </button>
                        <button type="button" onClick={() => setIsAddingUser(false)} className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black">CANCELAR</button>
                      </div>
                    </div>
                  </form>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {users.map(u => (
                  <div key={u.id} className="bg-white p-8 rounded-[2.5rem] shadow-md border border-slate-100 flex flex-col gap-4 group hover:shadow-xl transition-all">
                    <div className="flex justify-between items-start">
                      <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                        {u.role === 'ADMIN' ? <Shield className="w-6 h-6 text-indigo-600" /> : <LayoutDashboard className="w-6 h-6" />}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => startEditUser(u)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteUser(u.id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <h4 className="font-black text-slate-900 text-lg">{u.name}</h4>
                      <p className="text-slate-500 font-bold text-sm">@{u.username}</p>
                    </div>
                    <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${u.role === 'ADMIN' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                        {u.role}
                      </span>
                      <Key className="w-4 h-4 text-slate-200" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'config' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
              <h2 className="text-4xl font-black text-slate-900">Configuración Global</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-white rounded-[3rem] p-10 shadow-xl border border-slate-100 space-y-8">
                  <h3 className="text-xl font-black text-slate-900">Ajustes Generales</h3>
                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Título de la Institución</label>
                      <input 
                        type="text" 
                        value={config.title}
                        onChange={e => handleUpdateConfig({ title: e.target.value })}
                        className="w-full px-6 py-4 bg-slate-50 rounded-2xl border-none focus:ring-4 focus:ring-indigo-100 font-black text-slate-900" 
                      />
                    </div>
                    <div className="flex items-center justify-between p-6 bg-slate-50 rounded-[2rem]">
                      <div>
                        <h4 className="font-black text-slate-900">Estado de Votación</h4>
                        <p className="text-sm text-slate-500 font-medium">Habilita o deshabilita la recepción de votos en todas las terminales.</p>
                      </div>
                      <button 
                        onClick={() => handleUpdateConfig({ is_enabled: !config.is_enabled })}
                        className={`w-16 h-8 rounded-full relative transition-all ${config.is_enabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
                      >
                        <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${config.is_enabled ? 'left-9' : 'left-1'}`} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-[3rem] p-10 shadow-xl border border-red-50 space-y-8">
                  <div className="flex items-center gap-3 text-red-600">
                    <AlertTriangle className="w-6 h-6" />
                    <h3 className="text-xl font-black">Zona de Peligro</h3>
                  </div>
                  <div className="space-y-4">
                    <button 
                      onClick={handleResetVotes}
                      className="w-full flex items-center justify-between p-6 bg-red-50 hover:bg-red-100 text-red-600 rounded-[2rem] transition-all group"
                    >
                      <div className="text-left">
                        <h4 className="font-black">Borrar Solo Votos</h4>
                        <p className="text-xs font-bold opacity-70">Mantiene candidatos, elimina escrutinio.</p>
                      </div>
                      <Trash2 className="w-6 h-6 group-hover:scale-110 transition-transform" />
                    </button>
                    <button 
                      onClick={handleFormatSystem}
                      className="w-full flex items-center justify-between p-6 bg-slate-900 hover:bg-black text-white rounded-[2rem] transition-all group"
                    >
                      <div className="text-left">
                        <h4 className="font-black">Formatear Sistema</h4>
                        <p className="text-xs font-bold opacity-70">Elimina TODO (Candidatos y Votos).</p>
                      </div>
                      <XCircle className="w-6 h-6 group-hover:scale-110 transition-transform" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
