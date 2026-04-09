import { ChartRenderer } from './ChartRenderer';
import { Simple3DScene } from './Simple3DScene';
import { CodePreview } from './CodePreview';

interface VisualizationHubProps {
  content: string;
}

export function VisualizationHub({ content }: VisualizationHubProps) {
  // Regex to find ```json:chart ... ```, ```json:3d ... ```, and standard code blocks
  const parts = content.split(/(```json:chart[\s\S]*?```|```json:3d[\s\S]*?```|```[a-z]*[\s\S]*?```)/g).filter(p => p && p.trim() !== '');

  return (
    <div className="rich-content">
      {parts.map((part, i) => {
        const key = `part-${i}`;
        
        // Handle Charts
        if (part.startsWith('```json:chart')) {
          try {
            const jsonStr = part.replace('```json:chart', '').replace('```', '').trim();
            const data = JSON.parse(jsonStr);
            return <ChartRenderer key={key} {...data} />;
          } catch (e) {
            return <pre key={key} style={{ color: '#F28B82' }}>Error parsing Chart JSON: {part}</pre>;
          }
        }

        // Handle 3D
        if (part.startsWith('```json:3d')) {
          try {
            const jsonStr = part.replace('```json:3d', '').replace('```', '').trim();
            const data = JSON.parse(jsonStr);
            return <Simple3DScene key={key} {...data} />;
          } catch (e) {
            return <pre key={key} style={{ color: '#F28B82' }}>Error parsing 3D JSON: {part}</pre>;
          }
        }

        // Handle Standard Code Blocks
        if (part.startsWith('```')) {
          const match = part.match(/```([a-z-]*)\n?([\s\S]*?)```/);
          if (match) {
            const language = match[1] || 'text';
            const code = match[2];
            return <CodePreview key={key} code={code} language={language} />;
          }
        }

        // Standard Text (Markdown-like formatting for lines)
        return (
          <div key={key} style={{ whiteSpace: 'pre-wrap', marginBottom: '1rem' }}>
            {part}
          </div>
        );
      })}
    </div>
  );
}
