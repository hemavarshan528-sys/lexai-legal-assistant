import { useState } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, setDoc, doc } from 'firebase/firestore';
import { runLegalPipeline } from '../services/legalAgent';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Progress } from './ui/progress';
import { Upload, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export function CaseUpload({ onComplete }: { onComplete: (id: string) => void }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleUpload = async () => {
    if (!title || !content) {
      toast.error("Please provide both a title and document content.");
      return;
    }

    setLoading(true);
    setProgress(10);

    try {
      // 1. Save Case
      const caseRef = await addDoc(collection(db, 'cases'), {
        userId: auth.currentUser?.uid,
        title,
        content,
        status: 'processing',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      setProgress(30);
      toast.info("Document uploaded. Starting AI analysis...");

      // 2. Run AI Pipeline
      const analysis = await runLegalPipeline(content);
      setProgress(80);

      // 3. Save Analysis
      await addDoc(collection(db, 'analyses'), {
        ...analysis,
        caseId: caseRef.id,
        userId: auth.currentUser?.uid,
        createdAt: serverTimestamp()
      });

      // 4. Update Case Status
      await setDoc(doc(db, 'cases', caseRef.id), {
        status: 'completed',
        updatedAt: serverTimestamp()
      }, { merge: true });

      setProgress(100);
      toast.success("Analysis complete!");
      onComplete(caseRef.id);
    } catch (error) {
      console.error("Analysis failed:", error);
      toast.error("Analysis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto h-full overflow-y-auto">
      <Card className="border-neutral-300 shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl font-bold tracking-tight">New Legal Research Session</CardTitle>
          <CardDescription>Upload a case document or paste legal text for deep analysis.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <label className="col-header">Case Title</label>
            <Input 
              placeholder="e.g. Smith v. Jones - Contract Dispute" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={loading}
              className="border-neutral-300 focus:ring-neutral-900"
            />
          </div>

          <div className="space-y-2">
            <label className="col-header">Document Content</label>
            <Textarea 
              placeholder="Paste the full text of the legal document here..." 
              value={content}
              onChange={(e) => setContent(e.target.value)}
              disabled={loading}
              className="min-h-[400px] border-neutral-300 focus:ring-neutral-900 font-mono text-sm"
            />
          </div>

          {loading && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-mono">
                <span>Analyzing document...</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} className="h-1 bg-neutral-200" />
            </div>
          )}

          <Button 
            onClick={handleUpload} 
            disabled={loading}
            className="w-full bg-neutral-900 hover:bg-neutral-800 text-white h-12 text-lg"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-5 w-5" />
                Start Analysis
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
