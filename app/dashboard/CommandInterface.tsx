import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  FileText, 
  Search, 
  PenTool, 
  Scale, 
  FileSearch, 
  Languages, 
  Mic, 
  Video,
  Upload,
  Sparkles,
  Bot,
  User
} from "lucide-react";
import { useChatHistory, useSendMessage, type ChatMessage } from "@/features/ai-chat";

const CommandInterface = () => {
  const [prompt, setPrompt] = useState("");
  const router = useRouter();
  const { data: chatHistoryData } = useChatHistory();
  const sendMessage = useSendMessage();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messages: ChatMessage[] = chatHistoryData?.data || [];

  const quickActions = [
    { 
      icon: Upload, 
      label: "Upload Documents", 
      description: "Process up to 400,000 files",
      color: "primary",
      href: "/upload"
    },
    { 
      icon: Search, 
      label: "Search Documents", 
      description: "Find relevant files instantly",
      color: "secondary"
    },
    { 
      icon: PenTool, 
      label: "Draft Legal Content", 
      description: "Generate complaints & legal docs",
      color: "accent"
    },
    { 
      icon: Scale, 
      label: "Identify Causes", 
      description: "Analyze legal causes of action",
      color: "success"
    },
    { 
      icon: FileSearch, 
      label: "Summarize Cases", 
      description: "Extract key insights efficiently",
      color: "primary"
    },
    { 
      icon: Languages, 
      label: "Translate", 
      description: "Korean ↔ English translation",
      color: "accent"
    },
    { 
      icon: Mic, 
      label: "Transcribe Audio", 
      description: "Convert audio to text",
      color: "secondary"
    },
    { 
      icon: Video, 
      label: "Transcribe Video", 
      description: "Extract text from video files",
      color: "secondary"
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    try {
      await sendMessage.mutateAsync({ message: prompt });
      setPrompt("");
    } catch (err) {
      // error handled in hook
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-10">
      {/* Main Command Interface */}
      <div className="command-interface rounded-2xl p-8 flex flex-col overflow-hidden max-h-[80vh]">
        <div className="space-y-6 flex-shrink-0">
          <div className="text-center space-y-4">
            <img 
              src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg" 
              alt="K&B Legal AI Logo"
              className="w-16 h-16 mx-auto object-contain"
            />
            <h2 className="text-2xl font-semibold text-foreground">Legal AI Command Center</h2>
            <p className="text-sm text-muted-foreground">Process, analyze, and work with your legal documents using AI</p>
          </div>
          
          <form onSubmit={handleSubmit} className="relative">
            <div className="relative">
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask me to analyze documents, draft legal content, or find specific information..."
                className="w-full h-14 px-6 pr-16 text-base bg-card/60 backdrop-blur-xl border border-border/60 focus:border-primary/60 rounded-xl text-foreground placeholder:text-muted-foreground"
              />
              <Button 
                type="submit"
                size="sm"
                variant="hero"
                className="absolute right-2 top-2 h-10"
                disabled={!prompt.trim() || sendMessage.isPending}
              >
                <Sparkles className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </div>

        {/* Chat area inside the command center */}
        <div className="mt-6 flex-1 overflow-y-auto space-y-8 py-2 pr-2">
          {messages.map((message: ChatMessage) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex items-start space-x-4 max-w-[85%] ${message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                  message.type === 'user' 
                    ? 'bg-primary' 
                    : 'bg-secondary'
                }`}>
                  {message.type === 'user' ? (
                    <User className="h-5 w-5 text-primary-foreground" />
                  ) : (
                    <Bot className="h-5 w-5 text-secondary-foreground" />
                  )}
                </div>
                <div className={`rounded-xl px-6 py-4 shadow-elegant ${
                  message.type === 'user'
                    ? 'bg-primary/20 text-foreground border border-primary/30'
                    : 'bg-card text-foreground border border-border/60'
                }`}>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                </div>
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {sendMessage.isPending && (
            <div className="flex justify-start">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                  <Bot className="h-5 w-5 text-secondary-foreground" />
                </div>
                <div className="bg-card rounded-xl px-6 py-4 border border-border/60">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {quickActions.map((action, index) => {
          const Icon = action.icon;
          return (
            <Button
              key={index}
              variant="glass"
              className="h-auto p-4 flex flex-col items-center space-y-3 hover:scale-105 transition-all duration-300"
              onClick={() => { if ((action as any).href) router.push((action as any).href); }}
            >
              <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <div className="text-center space-y-1">
                <div className="font-medium text-sm text-foreground">{action.label}</div>
                <div className="text-xs text-muted-foreground leading-tight">
                  {action.description}
                </div>
              </div>
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default CommandInterface;