import { ChartRenderer } from './ChartRenderer';
import { Simple3DScene } from './Simple3DScene';
import { CodePreview } from './CodePreview';

interface VisualizationHubProps {
  content: string;
  renderMode?: 'all' | 'scene-only';
}

interface ParsedCodeBlock {
  raw: string;
  language: string;
  payload: string;
}

const SCENE_COLORS = ['#8AB4F8', '#C58AF9', '#81C995', '#FDD663', '#78D9EC', '#F28B82'];
const COMPONENT_LIBRARY = [
  { pattern: /\b(housing|casing|enclosure|body|frame)\b/gi, primitive: 'box', role: 'enclosure' },
  { pattern: /\b(shaft|axle|spindle|rod|pin)\b/gi, primitive: 'rod', role: 'transfer member' },
  { pattern: /\b(channel|rail|track|guide)\b/gi, primitive: 'channel', role: 'guide path' },
  { pattern: /\b(tube|pipe|conduit|nozzle)\b/gi, primitive: 'tube', role: 'flow path' },
  { pattern: /\b(plate|panel|substrate|sheet)\b/gi, primitive: 'plate', role: 'support surface' },
  { pattern: /\b(bracket|hinge|mount)\b/gi, primitive: 'bracket', role: 'support mount' },
  { pattern: /\b(sensor|controller|module|circuit|battery|processor)\b/gi, primitive: 'box', role: 'functional module' },
  { pattern: /\b(chamber|reservoir|tank|cartridge)\b/gi, primitive: 'cylinder', role: 'contained volume' },
  { pattern: /\b(valve|pump|motor|actuator|gear)\b/gi, primitive: 'cylinder', role: 'mechanism' },
  { pattern: /\b(lens|ball|bead|sphere)\b/gi, primitive: 'sphere', role: 'optical or spherical element' },
  { pattern: /\b(cone|funnel)\b/gi, primitive: 'cone', role: 'tapered element' },
] as const;

function parseFencedBlocks(input: string): ParsedCodeBlock[] {
  const regex = /```([^\n]*)\n?([\s\S]*?)```/g;
  const blocks: ParsedCodeBlock[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    const before = input.slice(lastIndex, match.index).trim();
    if (before) {
      blocks.push({
        raw: before,
        language: 'text',
        payload: before,
      });
    }

    blocks.push({
      raw: match[0],
      language: (match[1] || '').trim().toLowerCase(),
      payload: (match[2] || '').trim(),
    });

    lastIndex = regex.lastIndex;
  }

  const tail = input.slice(lastIndex).trim();
  if (tail) {
    blocks.push({
      raw: tail,
      language: 'text',
      payload: tail,
    });
  }

  return blocks.length > 0 ? blocks : [{ raw: input, language: 'text', payload: input.trim() }];
}

function is3DBlockLanguage(language: string): boolean {
  return language === 'json:3d' || language === 'json3d' || language === '3d:json' || language === '3d';
}

function isChartBlockLanguage(language: string): boolean {
  return language === 'json:chart' || language === 'chart:json' || language === 'chart';
}

function parse3DBlock(block: ParsedCodeBlock): unknown | null {
  if (!is3DBlockLanguage(block.language)) {
    return null;
  }

  try {
    return JSON.parse(block.payload);
  } catch {
    return null;
  }
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'component';
}

function toTitleCase(value: string): string {
  return value.replace(/\b\w/g, (char) => char.toUpperCase());
}

function stripFencedBlocks(input: string): string {
  return input.replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim();
}

function relationKindFromSentence(sentence: string): 'contains' | 'supports' | 'connects-to' | 'rotates-with' | 'flows-to' | 'hinges-on' | 'aligned-with' | 'mounted-on' {
  if (/\b(flow|fluid|passes|moves|routes)\b/i.test(sentence)) return 'flows-to';
  if (/\b(rotat|shaft|axle|spindle)\b/i.test(sentence)) return 'rotates-with';
  if (/\bhinge|pivot\b/i.test(sentence)) return 'hinges-on';
  if (/\bmount|attach|secured\b/i.test(sentence)) return 'mounted-on';
  if (/\balign|coaxial\b/i.test(sentence)) return 'aligned-with';
  if (/\bsupport|hold|carry\b/i.test(sentence)) return 'supports';
  if (/\bcontain|inside|within\b/i.test(sentence)) return 'contains';
  return 'connects-to';
}

function merge3DScenes(scenes: any[]): any | null {
  if (scenes.length <= 1) {
    return scenes[0] || null;
  }

  const componentByKey = new Map<string, any>();
  const idBySceneSource = new Map<string, string>();
  const mergedConnections: any[] = [];
  const mergedAnnotations: any[] = [];
  const figureRefs = new Set<string>();

  scenes.forEach((scene, sceneIndex) => {
    const sourceComponents = Array.isArray(scene.components)
      ? scene.components
      : Array.isArray(scene.elements)
        ? scene.elements.map((element: any, elementIndex: number) => ({
            id: `${sceneIndex}_legacy_${elementIndex + 1}`,
            name: element.label || `Legacy Element ${elementIndex + 1}`,
            primitive: element.shape || 'box',
            position: element.position || [0, 0, 0],
            color: element.color,
            dimensions: element.shape === 'box' ? [1, 1, 1] : undefined,
            radius: element.shape === 'sphere' ? 0.7 : 0.45,
            height: element.shape === 'cylinder' ? 1 : undefined,
          }))
        : [];

    sourceComponents.forEach((component: any, index: number) => {
      const sourceId = String(component.id || `scene_${sceneIndex}_component_${index + 1}`);
      const semanticKey = normalizeKey(String(component.name || sourceId));

      if (!componentByKey.has(semanticKey)) {
        componentByKey.set(semanticKey, {
          ...component,
          id: semanticKey,
          name: component.name || semanticKey,
        });
      }

      idBySceneSource.set(`${sceneIndex}:${sourceId}`, semanticKey);
    });

    if (Array.isArray(scene.figureRefs)) {
      scene.figureRefs.forEach((ref: any) => figureRefs.add(String(ref)));
    }

    if (Array.isArray(scene.connections)) {
      scene.connections.forEach((connection: any) => {
        const mappedFrom = idBySceneSource.get(`${sceneIndex}:${String(connection.from)}`) || String(connection.from || '');
        const mappedTo = idBySceneSource.get(`${sceneIndex}:${String(connection.to)}`) || String(connection.to || '');

        if (!mappedFrom || !mappedTo) {
          return;
        }

        const key = `${mappedFrom}|${mappedTo}|${String(connection.kind || '')}`;
        if (!mergedConnections.some((item) => `${item.from}|${item.to}|${item.kind}` === key)) {
          mergedConnections.push({
            from: mappedFrom,
            to: mappedTo,
            kind: connection.kind || 'connects-to',
            label: connection.label,
          });
        }
      });
    }

    if (Array.isArray(scene.annotations)) {
      scene.annotations.forEach((annotation: any) => {
        const mappedTarget = annotation.targetId
          ? idBySceneSource.get(`${sceneIndex}:${String(annotation.targetId)}`) || String(annotation.targetId)
          : undefined;

        mergedAnnotations.push({
          targetId: mappedTarget,
          text: String(annotation.text || '').trim(),
          position: annotation.position,
        });
      });
    }
  });

  const mergedComponents = Array.from(componentByKey.values());
  if (mergedComponents.length === 0) {
    return null;
  }

  const summaries = scenes
    .map((scene) => String(scene.summary || '').trim())
    .filter(Boolean)
    .slice(0, 3);

  return {
    mode: 'analytical',
    title: 'Merged Patent Assembly',
    summary: summaries.join(' '),
    figureRefs: Array.from(figureRefs),
    cameraPreset: 'exploded',
    accentColor: '#8AB4F8',
    components: mergedComponents,
    connections: mergedConnections,
    annotations: mergedAnnotations.filter((annotation) => annotation.text),
  };
}

function buildFallbackScene(content: string): any | null {
  const cleanedText = stripFencedBlocks(content);
  if (!cleanedText) {
    return null;
  }

  const figureRefs = Array.from(new Set(cleanedText.match(/Fig(?:ure)?\.?\s*\d+[A-Za-z]?/gi) || []));
  const sentences = cleanedText
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const componentMap = new Map<string, any>();

  sentences.forEach((sentence, sentenceIndex) => {
    COMPONENT_LIBRARY.forEach((entry, entryIndex) => {
      const matches = Array.from(sentence.matchAll(entry.pattern));
      matches.forEach((match) => {
        const baseName = toTitleCase(match[0]);
        const refMatch = sentence.match(/\b(\d{2,4})\b/);
        const componentName = refMatch ? `${baseName} ${refMatch[1]}` : baseName;
        const id = normalizeKey(componentName);

        if (!componentMap.has(id)) {
          const primitive = entry.primitive;
          componentMap.set(id, {
            id,
            name: componentName,
            primitive,
            color: SCENE_COLORS[(sentenceIndex + entryIndex) % SCENE_COLORS.length],
            material: primitive === 'sphere' ? 'glass' : primitive === 'plate' ? 'ceramic' : 'metal',
            role: entry.role,
            dimensions: primitive === 'box' || primitive === 'plate' || primitive === 'bracket' || primitive === 'channel'
              ? [1.8, primitive === 'plate' ? 0.16 : 0.55, 1.1]
              : undefined,
            radius: primitive === 'sphere' ? 0.36 : ['cylinder', 'rod', 'tube', 'cone'].includes(primitive) ? 0.22 : undefined,
            innerRadius: primitive === 'tube' ? 0.12 : undefined,
            height: ['cylinder', 'rod', 'tube', 'cone'].includes(primitive) ? 1.4 : undefined,
          });
        }
      });
    });
  });

  let components = Array.from(componentMap.values());

  if (components.length === 0) {
    components = [
      { id: 'page_input', name: 'Page Input', primitive: 'plate', color: SCENE_COLORS[0], material: 'glass', role: 'visual source', dimensions: [2.2, 0.12, 1.4] },
      { id: 'claim_core', name: 'Claim Core', primitive: 'box', color: SCENE_COLORS[1], material: 'metal', role: 'technical concept', dimensions: [1.4, 0.7, 1.0] },
      { id: 'output_scene', name: 'Rendered Scene', primitive: 'box', color: SCENE_COLORS[2], material: 'composite', role: '3D interpretation', dimensions: [1.6, 0.8, 1.2] },
    ];
  }

  components = components.slice(0, 8).map((component, index, array) => {
    const angle = (index / Math.max(array.length, 1)) * Math.PI * 2;
    const radius = array.length > 4 ? 2.4 : 1.8;
    return {
      ...component,
      position: [Math.cos(angle) * radius, (index % 2) * 0.15 - 0.1, Math.sin(angle) * radius] as [number, number, number],
      rotation: [0, angle / 2, 0] as [number, number, number],
    };
  });

  const connections: Array<{ from: string; to: string; kind: string; label?: string }> = [];
  sentences.forEach((sentence) => {
    const mentioned = components.filter((component) => sentence.toLowerCase().includes(component.name.toLowerCase().split(' ')[0])).map((component) => component.id);
    for (let i = 0; i < mentioned.length - 1; i += 1) {
      const from = mentioned[i];
      const to = mentioned[i + 1];
      if (!connections.some((connection) => connection.from === from && connection.to === to)) {
        connections.push({
          from,
          to,
          kind: relationKindFromSentence(sentence),
        });
      }
    }
  });

  if (connections.length === 0 && components.length > 1) {
    for (let i = 0; i < components.length - 1; i += 1) {
      connections.push({
        from: components[i].id,
        to: components[i + 1].id,
        kind: 'connects-to',
      });
    }
  }

  const annotations = [
    sentences[0] ? { text: sentences[0] } : null,
    figureRefs[0] ? { text: `Reference: ${figureRefs[0]}` } : null,
  ].filter(Boolean);

  return {
    mode: 'analytical',
    title: figureRefs[0] ? `Gemma Scene for ${figureRefs[0]}` : 'Gemma Patent Scene',
    summary: sentences.slice(0, 2).join(' '),
    figureRefs,
    cameraPreset: components.length > 5 ? 'exploded' : 'overview',
    accentColor: SCENE_COLORS[0],
    components,
    connections,
    annotations,
  };
}

export function VisualizationHub({ content, renderMode = 'all' }: VisualizationHubProps) {
  const blocks = parseFencedBlocks(content);
  const parsed3DScenes = blocks.map(parse3DBlock).filter(Boolean);
  const merged3DScene = merge3DScenes(parsed3DScenes as any[]);
  const synthesizedScene = !merged3DScene ? buildFallbackScene(content) : null;
  const activeScene = merged3DScene || synthesizedScene;
  const hasAny3DTaggedBlock = blocks.some((block) => is3DBlockLanguage(block.language));

  return (
    <div className="rich-content">
      {activeScene && (
        <div style={{ marginBottom: '1rem' }}>
          <div style={{ fontSize: '0.72rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9AA0A6', marginBottom: '0.35rem' }}>
            {merged3DScene ? 'Cross-Page Structural Merge' : 'Gemma Analysis Scene'}
          </div>
          <Simple3DScene {...activeScene} />
        </div>
      )}

      {!activeScene && !hasAny3DTaggedBlock && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 0.9rem', borderRadius: '10px', border: '1px dashed rgba(255,255,255,0.2)', color: '#9AA0A6', fontSize: '0.78rem' }}>
          No json:3d blocks were detected yet, so the viewer is waiting for Gemma scene output.
        </div>
      )}

      {renderMode === 'scene-only' && !activeScene && hasAny3DTaggedBlock && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 0.9rem', borderRadius: '10px', border: '1px dashed rgba(255,255,255,0.2)', color: '#9AA0A6', fontSize: '0.78rem' }}>
          3D blocks were found but could not be merged yet. Review the page analysis for scene details.
        </div>
      )}

      {renderMode === 'all' && blocks.map((block, i) => {
        const key = `part-${i}`;

        if (isChartBlockLanguage(block.language)) {
          try {
            const data = JSON.parse(block.payload);
            return <ChartRenderer key={key} {...data} />;
          } catch {
            return <pre key={key} style={{ color: '#F28B82' }}>Error parsing Chart JSON: {block.raw}</pre>;
          }
        }

        if (is3DBlockLanguage(block.language)) {
          if (merged3DScene) {
            return null;
          }

          try {
            const data = parse3DBlock(block);
            if (!data) {
              throw new Error('Invalid json:3d block');
            }
            return <Simple3DScene key={key} {...data} />;
          } catch {
            return <pre key={key} style={{ color: '#F28B82' }}>Error parsing 3D JSON: {block.raw}</pre>;
          }
        }

        if (block.raw.startsWith('```')) {
          return <CodePreview key={key} code={block.payload} language={block.language || 'text'} />;
        }

        return (
          <div key={key} style={{ whiteSpace: 'pre-wrap', marginBottom: '1rem' }}>
            {block.payload || block.raw}
          </div>
        );
      })}
    </div>
  );
}
