
import { useState } from 'react';
// @ts-ignore
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
// @ts-ignore
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, Play } from 'lucide-react';

interface CodePreviewProps {
  code: string;
  language: string;
}

export function CodePreview({ code, language }: CodePreviewProps) {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isPreviewable = ['html', 'javascript', 'jsx', 'tsx', 'css'].includes(language.toLowerCase());

  return (
    <div className="code-block-wrapper" style={{ 
      margin: '1.5rem 0',
      borderRadius: '12px',
      overflow: 'hidden',
      background: '#1a1a1a',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      boxShadow: '0 8px 30px rgba(0,0,0,0.4)'
    }}>
      <div className="code-header" style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        padding: '0.5rem 1rem',
        background: 'rgba(255, 255, 255, 0.05)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ff5f56' }} />
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ffbd2e' }} />
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#27c93f' }} />
          </div>
          <span style={{ fontSize: '0.75rem', color: '#9AA0A6', marginLeft: '0.5rem', textTransform: 'uppercase' }}>{language}</span>
        </div>
        
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {isPreviewable && (
            <button 
              onClick={() => setShowPreview(!showPreview)}
              className="icon-button"
              style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '4px', background: showPreview ? 'rgba(138, 180, 248, 0.2)' : 'transparent' }}
            >
              <Play size={12} />
              {showPreview ? 'Show Code' : 'Preview'}
            </button>
          )}
          <button 
            onClick={handleCopy}
            className="icon-button"
            style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {copied ? <Check size={12} color="#81C995" /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <div style={{ position: 'relative' }}>
        {!showPreview ? (
          <SyntaxHighlighter
            language={language}
            style={atomDark}
            customStyle={{
              margin: 0,
              padding: '1.5rem',
              fontSize: '0.9rem',
              background: 'transparent'
            }}
          >
            {code.trim()}
          </SyntaxHighlighter>
        ) : (
          <div style={{ 
            padding: '1.5rem', 
            background: 'white', 
            minHeight: '200px',
            color: '#333'
          }}>
            {language === 'html' ? (
              <div dangerouslySetInnerHTML={{ __html: code }} />
            ) : (
              <div style={{ color: '#666', fontStyle: 'italic' }}>Live preview is coming soon for {language}...</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
