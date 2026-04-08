import { useState, useEffect, useRef } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, onSnapshot, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Button } from './ui/button';
import { FileText, Gavel, BookOpen, Quote, Lightbulb, AlertCircle, Loader2, Scale, Edit2, Hash, Hammer, Columns, ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';
import { compareCases } from '../services/legalAgent';

import { User } from 'firebase/auth';

interface Analysis {
  id: string;
  summary: string;
  facts: string[];
  issues: string[];
  arguments: {
    petitioner: string[];
    respondent: string[];
  };
  judgment: string;
  precedents: string[];
  statutes: string[];
  recommendations: string[];
  citations: string[];
  keywords: string[];
}

export function AnalysisView({ caseId, user }: { caseId: string, user: User }) {
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [caseData, setCaseData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [otherCases, setOtherCases] = useState<any[]>([]);
  const [selectedCompareCaseId, setSelectedCompareCaseId] = useState<string>('');
  const [comparisonResult, setComparisonResult] = useState<string | null>(null);
  const [isComparingLoading, setIsComparingLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const isAtBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 100;
    setShowScrollBottom(!isAtBottom);

    // Calculate scroll progress
    const winScroll = target.scrollTop;
    const height = target.scrollHeight - target.clientHeight;
    const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
    setScrollProgress(scrolled);
  };

  const scrollToBottom = () => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({
        top: scrollAreaRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    setLoading(true);
    
    // Fetch all cases for comparison
    const casesQuery = query(collection(db, 'cases'), where('userId', '==', user.uid));
    const casesUnsubscribe = onSnapshot(casesQuery, (snapshot) => {
      setOtherCases(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(c => c.id !== caseId));
    });

    // Fetch Case (Real-time)
    const caseUnsubscribe = onSnapshot(doc(db, 'cases', caseId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setCaseData(data);
        setEditTitle(data.title || '');
        setEditContent(data.content || '');
      }
    });

    // Fetch Analysis
    const q = query(
      collection(db, 'analyses'),
      where('caseId', '==', caseId),
      where('userId', '==', user.uid)
    );

    const analysisUnsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setAnalysis({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Analysis);
      } else {
        setAnalysis(null);
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'analyses');
      setLoading(false);
    });

    return () => {
      caseUnsubscribe();
      analysisUnsubscribe();
      casesUnsubscribe();
    };
  }, [caseId, user.uid]);

  const handleCompare = async () => {
    if (!selectedCompareCaseId) return;
    setIsComparingLoading(true);
    try {
      const otherCase = otherCases.find(c => c.id === selectedCompareCaseId);
      const result = await compareCases(caseData.content, otherCase.content);
      setComparisonResult(result);
    } catch (error) {
      console.error("Comparison error:", error);
      toast.error("Failed to compare cases.");
    } finally {
      setIsComparingLoading(false);
    }
  };

  const handleUpdateCase = async () => {
    if (!editTitle || !editContent) {
      toast.error("Title and content cannot be empty.");
      return;
    }

    setIsSaving(true);
    try {
      const docRef = doc(db, 'cases', caseId);
      await updateDoc(docRef, {
        title: editTitle,
        content: editContent,
        updatedAt: serverTimestamp()
      });
      toast.success("Case updated successfully.");
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating case:", error);
      toast.error("Failed to update case.");
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-neutral-400 gap-4">
        <AlertCircle size={48} />
        <div className="text-center">
          <h2 className="text-xl font-medium text-neutral-900">Analysis Pending</h2>
          <p className="text-sm">This case is still being processed by the AI agents.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <header className="p-4 lg:p-6 border-b border-neutral-300 bg-white relative z-10 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-3">
            <div className="bg-neutral-900 text-white p-2 rounded-lg">
              <Scale size={20} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{caseData?.title}</h1>
            
            <Dialog open={isEditing} onOpenChange={setIsEditing}>
              <DialogTrigger render={<Button variant="ghost" size="icon" className="h-8 w-8 text-neutral-400 hover:text-neutral-900" />}>
                <Edit2 size={16} />
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Edit Case Details</DialogTitle>
                  <DialogDescription>
                    Update the title and content of this case. Note: This will not automatically re-run the AI analysis.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Case Title</label>
                    <Input 
                      value={editTitle} 
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Enter case title"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Document Content</label>
                    <Textarea 
                      value={editContent} 
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="Enter document content"
                      className="min-h-[300px] font-mono text-sm"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsEditing(false)} disabled={isSaving}>
                    Cancel
                  </Button>
                  <Button onClick={handleUpdateCase} disabled={isSaving} className="bg-neutral-900 text-white">
                    {isSaving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          <Badge variant="outline" className="font-mono text-[10px]">CASE_ID: {caseId}</Badge>
          
          <Dialog open={isComparing} onOpenChange={(open) => {
            setIsComparing(open);
            if (!open) {
              setComparisonResult(null);
              setSelectedCompareCaseId('');
            }
          }}>
            <DialogTrigger render={<Button variant="outline" size="sm" className="gap-2">
              <Columns size={16} /> Compare
            </Button>}>
              Compare
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
              <DialogHeader>
                <DialogTitle>Case Comparison</DialogTitle>
                <DialogDescription>
                  Select another case to compare with the current one.
                </DialogDescription>
              </DialogHeader>
              <div className="flex-1 overflow-hidden flex flex-col gap-4 py-4">
                {!comparisonResult ? (
                  <div className="space-y-4">
                    <label className="text-sm font-medium">Select Case to Compare</label>
                    <div className="grid grid-cols-1 gap-2">
                      {otherCases.map(c => (
                        <button
                          key={c.id}
                          onClick={() => setSelectedCompareCaseId(c.id)}
                          className={`p-3 text-left rounded-lg border transition-all ${
                            selectedCompareCaseId === c.id 
                              ? 'border-neutral-900 bg-neutral-50 ring-1 ring-neutral-900' 
                              : 'border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          <p className="font-medium text-sm">{c.title}</p>
                          <p className="text-xs text-neutral-500">{c.status}</p>
                        </button>
                      ))}
                    </div>
                    <Button 
                      onClick={handleCompare} 
                      disabled={!selectedCompareCaseId || isComparingLoading}
                      className="w-full bg-neutral-900 text-white"
                    >
                      {isComparingLoading ? <Loader2 className="animate-spin mr-2" size={18} /> : <Columns className="mr-2" size={18} />}
                      Compare Now
                    </Button>
                  </div>
                ) : (
                  <div className="flex-1 border rounded-lg p-6 bg-white overflow-y-auto overflow-x-hidden custom-scrollbar max-h-[60vh]">
                    <div className="markdown-body">
                      <ReactMarkdown>{comparisonResult}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                {comparisonResult && (
                  <Button variant="outline" onClick={() => setComparisonResult(null)}>
                    Back to Selection
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setIsComparing(false)}>Close</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {analysis.keywords.map((kw, i) => (
            <Badge key={i} variant="secondary" className="bg-neutral-100 text-neutral-600 border-none text-[10px]">
              <Hash size={10} className="mr-1 opacity-50" /> {kw}
            </Badge>
          ))}
        </div>
        <p className="text-sm text-neutral-500 max-w-3xl mt-4 leading-relaxed">{analysis.summary}</p>
        
        {/* Scroll Progress Bar */}
        <div className="absolute bottom-0 left-0 w-full h-1 bg-neutral-100 overflow-hidden">
          <div 
            className="h-full bg-neutral-900 transition-all duration-150 ease-out"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      </header>

      <div 
        className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar" 
        ref={scrollAreaRef} 
        onScroll={handleScroll}
      >
        <div className="max-w-5xl mx-auto p-6 pb-12">
          <Accordion multiple defaultValue={["facts", "issues", "arguments", "legal", "strategy"]} className="space-y-4">
            
            <AccordionItem value="facts" className="border border-neutral-200 rounded-xl bg-white overflow-hidden px-4">
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-3 text-neutral-900">
                  <FileText size={20} className="text-neutral-500" />
                  <span className="font-bold text-lg">Key Facts</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {analysis.facts.map((fact, i) => (
                    <div key={i} className="p-4 border border-neutral-100 rounded-lg bg-neutral-50 text-sm leading-relaxed">
                      <span className="data-value text-neutral-400 mr-2">{(i+1).toString().padStart(2, '0')}</span>
                      {fact}
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="issues" className="border border-neutral-200 rounded-xl bg-white overflow-hidden px-4">
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-3 text-neutral-900">
                  <Gavel size={20} className="text-neutral-500" />
                  <span className="font-bold text-lg">Legal Issues & Issue Spotting</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="space-y-3 pt-2">
                  {analysis.issues.map((issue, i) => (
                    <div key={i} className="flex gap-4 p-4 border border-neutral-100 rounded-lg bg-neutral-50">
                      <div className="h-6 w-6 rounded-full bg-neutral-200 flex items-center justify-center flex-shrink-0 text-[10px] font-bold">
                        {i + 1}
                      </div>
                      <p className="text-sm font-medium italic">{issue}</p>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="judgment" className="border border-neutral-200 rounded-xl bg-white overflow-hidden px-4">
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-3 text-neutral-900">
                  <Hammer size={20} className="text-neutral-500" />
                  <span className="font-bold text-lg">Final Judgment / Ruling</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="p-6 bg-neutral-900 text-white rounded-xl leading-relaxed text-sm italic border-l-8 border-neutral-500">
                  {analysis.judgment}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="arguments" className="border border-neutral-200 rounded-xl bg-white overflow-hidden px-4">
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-3 text-neutral-900">
                  <Quote size={20} className="text-neutral-500" />
                  <span className="font-bold text-lg">Legal Arguments</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                  <div className="space-y-4">
                    <h3 className="col-header text-blue-900">Petitioner's Case</h3>
                    {analysis.arguments.petitioner.map((arg, i) => (
                      <div key={i} className="p-4 bg-blue-50/50 border-l-4 border-blue-900 text-sm leading-relaxed rounded-r-lg">
                        {arg}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-4">
                    <h3 className="col-header text-red-900">Respondent's Case</h3>
                    {analysis.arguments.respondent.map((arg, i) => (
                      <div key={i} className="p-4 bg-red-50/50 border-l-4 border-red-900 text-sm leading-relaxed rounded-r-lg">
                        {arg}
                      </div>
                    ))}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="legal" className="border border-neutral-200 rounded-xl bg-white overflow-hidden px-4">
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-3 text-neutral-900">
                  <BookOpen size={20} className="text-neutral-500" />
                  <span className="font-bold text-lg">Legal Basis & Citations</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-6 space-y-6">
                <div className="grid grid-cols-1 gap-4 pt-2">
                  {analysis.precedents.map((p, i) => (
                    <div key={i} className="p-4 border border-neutral-100 rounded-lg bg-neutral-50">
                      <h3 className="col-header mb-1">Precedent</h3>
                      <p className="text-sm font-medium">{p}</p>
                    </div>
                  ))}
                  {analysis.statutes.map((s, i) => (
                    <div key={i} className="p-4 border border-neutral-100 rounded-lg bg-neutral-900 text-white">
                      <h3 className="col-header text-neutral-400 mb-1">Statute</h3>
                      <p className="text-sm font-medium">{s}</p>
                    </div>
                  ))}
                </div>
                <Separator className="bg-neutral-100" />
                <div className="space-y-3">
                  <h3 className="col-header">Formal Citations</h3>
                  <div className="bg-neutral-50 p-6 rounded-xl font-mono text-xs space-y-2 border border-neutral-100">
                    {analysis.citations.map((c, i) => (
                      <div key={i} className="flex gap-2">
                        <span className="opacity-40">[{i+1}]</span>
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="strategy" className="border border-neutral-200 rounded-xl bg-white overflow-hidden px-4">
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-3 text-neutral-900">
                  <Lightbulb size={20} className="text-neutral-500" />
                  <span className="font-bold text-lg">Strategic Recommendations</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="space-y-4 pt-2">
                  {analysis.recommendations.map((rec, i) => (
                    <div key={i} className="flex gap-4 p-6 bg-neutral-50 border border-neutral-100 rounded-2xl">
                      <div className="h-10 w-10 rounded-full bg-neutral-900 text-white flex items-center justify-center flex-shrink-0 font-bold shadow-sm">
                        {i + 1}
                      </div>
                      <div className="markdown-body flex-1">
                        <ReactMarkdown>{rec}</ReactMarkdown>
                      </div>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

          </Accordion>
        </div>
      </div>

      {showScrollBottom && (
        <Button
          onClick={scrollToBottom}
          className="fixed bottom-8 right-8 rounded-full h-12 w-12 shadow-lg bg-neutral-900 text-white hover:bg-neutral-800 animate-in fade-in zoom-in duration-200 z-40"
          size="icon"
        >
          <ChevronDown size={24} />
        </Button>
      )}
    </div>
  );
}
