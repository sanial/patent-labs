import React, { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, X, FileText, Sparkles, BrainCircuit } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { generateGemmaContent, uploadFile } from './lib/api';
import type { Content, MessagePart } from './lib/api';
import { PDFGallery } from './components/PDFGallery';
import { extractPages } from './lib/PDFProcessor';
import type { PDFPage } from './lib/PDFProcessor';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  files?: Array<{ name: string; type: string; uri: string }>;
  timestamp: Date;
}

function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pdfPages, setPdfPages] = useState<PDFPage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [useThinking, setUseThinking] = useState(true);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, isUploading]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type === 'application/pdf') {
        setPendingFile(file);
        // Start extracting pages for the locomotive
        try {
          const pages = await extractPages(file);
          setPdfPages(pages);
        } catch (err) {
          console.error("Failed to extract PDF pages", err);
        }
      } else if (file.type.startsWith('image/')) {
        setPendingFile(file);
      } else {
        alert("Please upload a PDF or Image file.");
      }
    }
  };

  const handleSend = async () => {
    if ((!inputText.trim() && !pendingFile) || isLoading) return;

    setIsLoading(true);
    let uploadedFileDetails = null;

    try {
      if (pendingFile) {
        setIsUploading(true);
        const fileUri = await uploadFile(pendingFile);
        uploadedFileDetails = {
          name: pendingFile.name,
          type: pendingFile.type,
          uri: fileUri
        };
        setIsUploading(false);
      }

      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        text: inputText,
        files: uploadedFileDetails ? [uploadedFileDetails] : undefined,
        timestamp: new Date(),
      };

      const updatedMessages = [...messages, userMessage];
      setMessages(updatedMessages);
      setInputText('');
      setPendingFile(null);

      // Build conversation history for the API
      const conversationHistory: Content[] = updatedMessages.map((m) => {
        const parts: MessagePart[] = [];
        
        // Add file_data if any
        if (m.files) {
          m.files.forEach(f => {
            parts.push({
              file_data: {
                mime_type: f.type,
                file_uri: f.uri
              }
            });
          });
        }
        
        // Add text part
        if (m.text) {
          parts.push({ text: m.text });
        }

        return {
          role: m.role,
          parts,
        };
      });

      const response = await generateGemmaContent(conversationHistory, useThinking);
      const modelText = response.candidates?.[0]?.content?.parts?.[0]?.text || "No response received.";

      const modelMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: modelText,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, modelMessage]);
    } catch (error: any) {
      console.error(error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: `Error: ${error.message || "Failed to communicate with Gemma 4."}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setIsUploading(false);
    }
  };

  return (
    <div className="app-container">
      {/* Background Decor */}
      <div className="glow-dot glow-top" />
      <div className="glow-dot glow-bottom" />

      {/* Main Content (PDF Gallery & Visualizations) */}
      <main className="main-content">
        <PDFGallery 
          pages={pdfPages} 
          isAnalyzing={isLoading} 
          analysisResults={messages.findLast(m => m.role === 'model')?.text}
        />
      </main>

      {/* Chat Sidebar */}
      <aside className="chat-sidebar">
        <header style={{ 
          padding: '1.5rem', 
          borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="glass" style={{ padding: '0.5rem', display: 'flex' }}>
              <BrainCircuit size={20} color="#8AB4F8" />
            </div>
            <div>
              <h1 style={{ fontSize: '1rem', fontWeight: 600 }}>Gemma 4</h1>
              <p style={{ fontSize: '0.7rem', color: '#9AA0A6' }}>Multi-Modal Intelligence</p>
            </div>
          </div>

          <button 
            className="glass"
            onClick={() => setUseThinking(!useThinking)}
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between',
              padding: '0.6rem 0.8rem', 
              fontSize: '0.75rem', 
              color: useThinking ? '#8AB4F8' : '#9AA0A6',
              cursor: 'pointer'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={14} />
              <span>High Performance Thinking</span>
            </div>
            <div style={{ 
              width: '28px', 
              height: '14px', 
              background: useThinking ? 'rgba(138, 180, 248, 0.2)' : 'rgba(255, 255, 255, 0.1)', 
              borderRadius: '10px',
              position: 'relative'
            }}>
              <div style={{ 
                width: '10px', 
                height: '10px', 
                background: useThinking ? '#8AB4F8' : '#9AA0A6', 
                borderRadius: '50%',
                position: 'absolute',
                top: '2px',
                left: useThinking ? '16px' : '2px',
                transition: 'all 0.3s'
              }} />
            </div>
          </button>
        </header>

        {/* Messages */}
        <div className="chat-window" ref={scrollRef} style={{ padding: '1rem' }}>
          <AnimatePresence>
            {messages.length === 0 && (
              <div style={{ padding: '2rem', textAlign: 'center', opacity: 0.4, fontSize: '0.85rem' }}>
                <FileText size={32} style={{ marginBottom: '1rem', margin: '0 auto' }} />
                <p>Upload a PDF to see it in the gallery and start the analysis.</p>
              </div>
            )}
            
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`message ${m.role} glass`}
                style={{
                  maxWidth: '90%',
                  fontSize: '0.9rem',
                  padding: '0.75rem 1rem',
                  background: m.role === 'user' ? 'linear-gradient(135deg, #1a73e8 0%, #0d47a1 100%)' : 'rgba(255,255,255,0.03)'
                }}
              >
                <div style={{ whiteSpace: 'pre-wrap' }}>
                  {/* For sidebar, we only show text to keep it clean */}
                  {m.text.length > 300 ? m.text.substring(0, 300) + '...' : m.text}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Input */}
        <div className="input-area">
          <div className="input-container glass" style={{ borderRadius: '12px' }}>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              accept=".pdf,image/*" 
              style={{ display: 'none' }} 
            />
            
            <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
              {pendingFile && (
                <div className="file-preview" style={{ marginBottom: '0.5rem', padding: '0.4rem 0.8rem' }}>
                  <FileText size={14} />
                  <span style={{ fontSize: '0.75rem', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{pendingFile.name}</span>
                  <button onClick={() => {setPendingFile(null); setPdfPages([]);}} className="icon-button"><X size={12} /></button>
                </div>
              )}
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button 
                  className="icon-button"
                  disabled={isLoading}
                  onClick={() => fileInputRef.current?.click()}
                  style={{ padding: '0.4rem' }}
                >
                  <Paperclip size={16} />
                </button>
                
                <textarea 
                  className="input-field"
                  placeholder="Ask a question..."
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  style={{ fontSize: '0.85rem' }}
                />
                
                <button 
                  className="icon-button send"
                  onClick={handleSend}
                  disabled={isLoading || (!inputText.trim() && !pendingFile)}
                  style={{ padding: '0.4rem' }}
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export default App;
