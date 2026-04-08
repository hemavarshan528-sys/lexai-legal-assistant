import { useState, useRef, useEffect } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { MessageSquare, Send, User, Bot, Loader2, X, Minimize2, Maximize2, ChevronDown } from 'lucide-react';
import { runLegalChat, ChatMessage, LegalAnalysis } from '../services/legalAgent';
import ReactMarkdown from 'react-markdown';

interface LegalChatProps {
  contextCase?: {
    title: string;
    content: string;
    analysis?: LegalAnalysis;
  };
}

export function LegalChat({ contextCase }: LegalChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const isAtBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 50;
    setShowScrollBottom(!isAtBottom);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage: ChatMessage = { role: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await runLegalChat(input, messages, contextCase);
      const aiMessage: ChatMessage = { role: 'model', text: response };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'model', text: "I'm sorry, I encountered an error processing your request." }]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-2xl bg-neutral-900 text-white hover:bg-neutral-800 z-50"
      >
        <MessageSquare size={24} />
      </Button>
    );
  }

  return (
    <Card className={`fixed bottom-0 right-0 sm:bottom-6 sm:right-6 w-full sm:w-96 z-50 shadow-2xl transition-all ${isMinimized ? 'h-14' : 'h-[80vh] sm:h-[600px]'} flex flex-col border-neutral-300 sm:rounded-xl rounded-none`}>
      <CardHeader className="p-4 border-b border-neutral-200 flex flex-row items-center justify-between bg-neutral-900 text-white rounded-t-xl">
        <div className="flex items-center gap-2">
          <Bot size={20} />
          <CardTitle className="text-sm font-bold">Legal Research Assistant</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white/70 hover:text-white hover:bg-white/10" onClick={() => setIsMinimized(!isMinimized)}>
            {isMinimized ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white/70 hover:text-white hover:bg-white/10" onClick={() => setIsOpen(false)}>
            <X size={16} />
          </Button>
        </div>
      </CardHeader>

      {!isMinimized && (
        <>
          <CardContent className="flex-1 overflow-hidden p-0 bg-neutral-50 relative min-h-0">
            <div 
              className="h-full overflow-y-auto overflow-x-hidden p-4 custom-scrollbar" 
              ref={scrollAreaRef} 
              onScroll={handleScroll}
            >
              <div className="space-y-4">
                {messages.length === 0 && (
                  <div className="text-center py-8 space-y-2">
                    <div className="bg-neutral-200 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Bot className="text-neutral-500" size={24} />
                    </div>
                    <h3 className="text-sm font-medium text-neutral-900">
                      {contextCase ? `Ask me about "${contextCase.title}"` : "General Legal Assistant"}
                    </h3>
                    <p className="text-xs text-neutral-500 px-8">
                      I can summarize cases, find arguments, or explain legal concepts.
                    </p>
                  </div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] p-3 rounded-2xl text-sm ${
                      m.role === 'user' 
                        ? 'bg-neutral-900 text-white' 
                        : 'bg-white border border-neutral-200 text-neutral-900 shadow-sm'
                    }`}>
                      <div className="markdown-body">
                        <ReactMarkdown>{m.text}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="bg-white border border-neutral-200 p-3 rounded-2xl shadow-sm">
                      <Loader2 size={16} className="animate-spin text-neutral-400" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>
            
            {showScrollBottom && (
              <Button
                onClick={scrollToBottom}
                className="absolute bottom-4 right-4 rounded-full h-8 w-8 shadow-md bg-white border border-neutral-200 text-neutral-900 hover:bg-neutral-100 animate-in fade-in slide-in-from-bottom-2 duration-200 z-10"
                size="icon"
              >
                <ChevronDown size={16} />
              </Button>
            )}
          </CardContent>
          <CardFooter className="p-4 border-t border-neutral-200 bg-white rounded-b-xl">
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex w-full gap-2"
            >
              <Input
                placeholder="Type your legal query..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 border-neutral-300 focus:ring-neutral-900"
              />
              <Button type="submit" size="icon" disabled={loading || !input.trim()} className="bg-neutral-900 text-white">
                <Send size={18} />
              </Button>
            </form>
          </CardFooter>
        </>
      )}
    </Card>
  );
}
