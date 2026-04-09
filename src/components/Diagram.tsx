import React, { useEffect, useRef } from 'react';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: true,
  theme: 'neutral',
  securityLevel: 'loose',
});

interface DiagramProps {
  code: string;
  id: string;
}

export const Diagram: React.FC<DiagramProps> = ({ code, id }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && code) {
      ref.current.removeAttribute('data-processed');
      mermaid.contentLoaded();
      
      // Force re-render
      const renderDiagram = async () => {
        try {
          const { svg } = await mermaid.render(`mermaid-${id}`, code);
          if (ref.current) {
            ref.current.innerHTML = svg;
          }
        } catch (error) {
          console.error("Mermaid rendering error:", error);
          if (ref.current) {
            ref.current.innerHTML = `<div class="text-red-500 p-4 border border-red-200 rounded">Failed to render diagram. Please check the syntax.</div>`;
          }
        }
      };
      renderDiagram();
    }
  }, [code, id]);

  return (
    <div className="w-full overflow-x-auto bg-white rounded-xl p-6 shadow-sm border border-slate-100">
      <div ref={ref} className="mermaid flex justify-center" id={id} />
    </div>
  );
};
