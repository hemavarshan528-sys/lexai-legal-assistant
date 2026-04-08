import { useState, useEffect } from 'react';
import { User, signOut } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { CaseUpload } from './CaseUpload';
import { AnalysisView } from './AnalysisView';
import { LegalChat } from './LegalChat';
import { Scale, FileText, History, LogOut, Plus, Search, Menu, X as CloseIcon } from 'lucide-react';
import { Badge } from './ui/badge';

interface Case {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  createdAt: any;
}

export function LegalDashboard({ user }: { user: User }) {
  const [cases, setCases] = useState<Case[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'cases'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const caseList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Case[];
      setCases(caseList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'cases');
    });

    return () => unsubscribe();
  }, [user.uid]);

  const handleLogout = () => signOut(auth);

  return (
    <div className="flex h-screen overflow-hidden bg-neutral-50">
      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-neutral-300 flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2">
          <Scale className="text-neutral-900" size={24} />
          <span className="font-bold text-lg tracking-tight">Lexis AI</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(true)}>
          <Menu size={24} />
        </Button>
      </header>

      {/* Sidebar Overlay (Mobile) */}
      {isSidebarOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 w-72 bg-white border-r border-neutral-300 flex flex-col z-50 transition-transform duration-300 lg:relative lg:translate-x-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-6 border-b border-neutral-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="text-neutral-900" size={24} />
            <span className="font-bold text-xl tracking-tight">Lexis AI</span>
          </div>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setIsSidebarOpen(false)}>
            <CloseIcon size={20} />
          </Button>
        </div>
        
        <div className="p-4 flex-1 overflow-hidden flex flex-col gap-6">
          <Button 
            onClick={() => {
              setIsUploading(true);
              setIsSidebarOpen(false);
            }}
            className="w-full bg-neutral-900 hover:bg-neutral-800 text-white gap-2 h-11"
          >
            <Plus size={18} /> New Case
          </Button>

          <div className="flex-1 flex flex-col gap-2 overflow-hidden min-h-0">
            <h3 className="col-header px-2">Recent Cases</h3>
            <div className="flex-1 overflow-y-auto overflow-x-hidden pr-2 custom-scrollbar">
              <div className="flex flex-col gap-1">
                {cases.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      setIsUploading(false);
                      setIsSidebarOpen(false);
                    }}
                    className={`flex flex-col items-start p-3 rounded-lg text-left transition-all ${
                      selectedCaseId === c.id 
                        ? 'bg-neutral-900 text-white shadow-md' 
                        : 'hover:bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    <span className="font-medium text-sm line-clamp-1">{c.title}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge 
                        variant={
                          c.status === 'completed' ? 'success' : 
                          c.status === 'processing' || c.status === 'pending' ? 'warning' : 
                          c.status === 'error' ? 'destructive' : 'secondary'
                        } 
                        className="text-[10px] px-1.5 py-0 uppercase tracking-wider font-bold"
                      >
                        {c.status}
                      </Badge>
                      <span className="text-[10px] opacity-60">
                        {c.createdAt?.toDate().toLocaleDateString()}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-neutral-300 flex items-center justify-between bg-neutral-50/50">
          <div className="flex items-center gap-2">
            <img src={user.photoURL || ''} className="w-8 h-8 rounded-full border border-neutral-200" referrerPolicy="no-referrer" />
            <div className="flex flex-col">
              <span className="text-xs font-medium line-clamp-1">{user.displayName}</span>
              <span className="text-[10px] text-neutral-500 line-clamp-1">{user.email}</span>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={handleLogout} className="text-neutral-500 hover:text-red-600">
            <LogOut size={18} />
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden bg-neutral-50 relative pt-16 lg:pt-0">
        {isUploading ? (
          <CaseUpload onComplete={(id) => {
            setSelectedCaseId(id);
            setIsUploading(false);
          }} />
        ) : selectedCaseId ? (
          <AnalysisView caseId={selectedCaseId} user={user} />
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-neutral-400 gap-4">
            <div className="bg-neutral-200 p-6 rounded-full">
              <FileText size={48} />
            </div>
            <div className="text-center">
              <h2 className="text-xl font-medium text-neutral-900">Select a case to view analysis</h2>
              <p className="text-sm">Or upload a new document to start a new research session.</p>
            </div>
          </div>
        )}

        {/* AI Chat System */}
        <LegalChat 
          contextCase={selectedCaseId ? {
            title: cases.find(c => c.id === selectedCaseId)?.title || '',
            content: (cases.find(c => c.id === selectedCaseId) as any)?.content || '',
            // Analysis is fetched inside AnalysisView, but we can pass it if we lift state.
            // For now, the chat will fetch what it needs or use general knowledge.
          } : undefined} 
        />
      </main>
    </div>
  );
}
