import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { PDFPage } from '../lib/PDFProcessor';
import { VisualizationHub } from './VisualizationHub';
import { LayoutGrid, FileText, BrainCircuit, Boxes } from 'lucide-react';
import { PatentAssemblyScene } from './PatentAssemblyScene';

interface PDFGalleryProps {
  pages: PDFPage[];
  isAnalyzing: boolean;
  analysisResults?: string;
}

export function PDFGallery({
  pages,
  isAnalyzing,
  analysisResults,
}: PDFGalleryProps) {
  const [selectedPageIndex, setSelectedPageIndex] = useState(0);

  // Parse analysis results by page marker "PAGE X:"
  const pageInsights = useMemo(() => {
    if (!analysisResults) return {};
    
    const insights: Record<number, string> = {};
    // Regex that handles **PAGE X:**, *Page X:*, # Page X, etc. 
    // Captures the page number (\d+) and ignores extra decorations.
    const parts = analysisResults.split(/(?:\n|^)(?:\*\*|\*|#)?\s*PAGE\s+(\d+)\b[^\n]*?[:\-]\s*(?:\*\*|\*|#)?/i);
    
    // parts[0] is everything before any "PAGE X:" marker
    for (let i = 1; i < parts.length; i += 2) {
      const pageNum = parseInt(parts[i]);
      const content = parts[i + 1] || '';
      insights[pageNum] = content.trim();
    }
    
    return insights;
  }, [analysisResults]);

  const selectedPage = pages[selectedPageIndex];

  return (
    <div className="pdf-dashboard">
      {/* Thumbnail Carousel (The Locomotive) */}
      <div className="thumbnail-carousel">
        {pages.map((page, i) => (
          <motion.div
            key={page.index}
            className={`thumbnail-item glass ${selectedPageIndex === i ? 'active' : ''}`}
            onClick={() => setSelectedPageIndex(i)}
            whileTap={{ scale: 0.95 }}
          >
            <img 
              src={page.dataUrl} 
              alt={`P${page.index}`} 
              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '12px' }} 
            />
            <div style={{ 
              position: 'absolute', 
              bottom: '5px', 
              right: '5px', 
              fontSize: '0.6rem', 
              background: 'rgba(0,0,0,0.6)', 
              padding: '2px 5px', 
              borderRadius: '4px' 
            }}>
              {page.index}
            </div>
            {pageInsights[page.index] && (
              <div style={{ 
                position: 'absolute', 
                top: '5px', 
                right: '5px', 
                width: '8px', 
                height: '8px', 
                background: '#8AB4F8', 
                borderRadius: '50%',
                boxShadow: '0 0 10px #8AB4F8'
              }} />
            )}
          </motion.div>
        ))}

        {pages.length === 0 && (
          <div style={{ padding: '1rem', opacity: 0.3, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <FileText size={20} />
            <span>Waiting for PDF upload...</span>
          </div>
        )}
      </div>

      {analysisResults && (
        <section className="semantic-scene-stage glass">
          <div className="semantic-scene-stage-header">
            <BrainCircuit size={16} color="#8AB4F8" />
            <h3>Document Structure Scene</h3>
          </div>
          <VisualizationHub content={analysisResults} renderMode="scene-only" />
        </section>
      )}

      <section className="semantic-scene-stage glass">
        <div className="semantic-scene-stage-header">
          <Boxes size={16} color="#81C995" />
          <h3>Assembled Multi-Part 3D Scene</h3>
        </div>
        <div style={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.82rem', marginBottom: '0.5rem' }}>
          Each object is reconstructed as an individual mesh and positioned into a shared isometric-style system view.
        </div>
        <PatentAssemblyScene />
      </section>

      {/* Analysis Stage */}
      <div className="analysis-stage">
        <AnimatePresence mode="wait">
          {selectedPage ? (
            <React.Fragment key={selectedPage.index}>
              {/* Left Column: Higher Quality Preview */}
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="page-preview-container"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                  <LayoutGrid size={18} color="#8AB4F8" />
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>Page {selectedPage.index} Analysis</h3>
                </div>
                
                <img 
                  src={selectedPage.dataUrl} 
                  className="page-preview-large"
                  alt={`Analysis of page ${selectedPage.index}`}
                />
              </motion.div>

              {/* Right Column: AI Insights & Visualizations */}
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="insights-panel"
              >
                <div className="glass" style={{ padding: '1.5rem', minHeight: '150px', borderLeft: '4px solid #8AB4F8' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: '#8AB4F8' }}>
                    <BrainCircuit size={16} />
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase' }}>AI Observations</span>
                  </div>
                  
                  <div style={{ fontSize: '1rem', lineHeight: '1.6', color: 'rgba(255,255,255,0.9)' }}>
                    {pageInsights[selectedPage.index] ? (
                      <VisualizationHub content={pageInsights[selectedPage.index]} />
                    ) : (
                      isAnalyzing ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', opacity: 0.6 }}>
                          <div className="pulse" />
                          <span>Gemma 4 is currently deciphering this page...</span>
                        </div>
                      ) : (
                        <p style={{ opacity: 0.5 }}>No specific data extracted for this page yet. Ask Gemma 4 to analyze it!</p>
                      )
                    )}
                  </div>
                </div>

                {/* Global results if they don't have a page marker */}
                {/* Global results if they appear BEFORE any page marker and there's no insight for current page */}
                {analysisResults && !pageInsights[selectedPage.index] && selectedPageIndex === 0 && (
                  <div style={{ marginTop: '1rem', opacity: 0.7 }}>
                    <h4 style={{ fontSize: '0.8rem', color: '#9AA0A6', marginBottom: '1rem' }}>General Document Context</h4>
                    <VisualizationHub content={analysisResults.split(/(?:\n|^)(?:\*\*|\*|#)?\s*PAGE\s+\d+\b/i)[0]} />
                  </div>
                )}
              </motion.div>
            </React.Fragment>
          ) : (
            <div style={{ gridColumn: '1 / -1', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.3 }}>
              <BrainCircuit size={64} style={{ marginBottom: '1.5rem' }} />
              <p style={{ fontSize: '1.2rem' }}>Ready for multi-modal document analysis.</p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
