import { chromium } from 'playwright';

async function debugGraphData() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
  });
  const page = await context.newPage();

  try {
    // Login
    await page.goto('https://cjd80.rbw.ovh/login');
    await page.fill('input[type="email"]', 'admin@test.local');
    await page.fill('input[type="password"]', 'any-password');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin/, { timeout: 15000 });

    // Navigate to Relations
    await page.goto('https://cjd80.rbw.ovh/admin/members/member-graph', {
      timeout: 60000,
      waitUntil: 'domcontentloaded'
    });

    await page.waitForTimeout(5000);

    // Inspecter les données du graphe dans la page
    const graphData = await page.evaluate(() => {
      interface ReactGraphProps {
        nodes?: Array<{ id?: string; label?: string; size?: number; fill?: string }>;
        edges?: Array<{ source?: string; target?: string; label?: string }>;
      }

      const isRecord = (val: unknown): val is Record<string, unknown> =>
        typeof val === 'object' && val !== null;

      // Essayer de trouver les props du composant via React DevTools fiber
      const findReactProps = (element: HTMLElement): ReactGraphProps | null => {
        const record: Record<string, unknown> = Object.fromEntries(
          Object.keys(element).map((k) => [k, Reflect.get(element, k)]),
        );
        for (const key of Object.keys(record)) {
          if (key.startsWith('__reactFiber') || key.startsWith('__reactInternalInstance')) {
            const fiber = record[key];
            if (isRecord(fiber) && isRecord(fiber['memoizedProps'])) {
              const memoProps = fiber['memoizedProps'];
              const nodes = Array.isArray(memoProps['nodes'])
                ? memoProps['nodes'].filter(isRecord).map((n) => ({
                    ...(typeof n['id'] === 'string' ? { id: n['id'] } : {}),
                    ...(typeof n['label'] === 'string' ? { label: n['label'] } : {}),
                    ...(typeof n['size'] === 'number' ? { size: n['size'] } : {}),
                    ...(typeof n['fill'] === 'string' ? { fill: n['fill'] } : {}),
                  }))
                : undefined;
              const edges = Array.isArray(memoProps['edges'])
                ? memoProps['edges'].filter(isRecord).map((e) => ({
                    ...(typeof e['source'] === 'string' ? { source: e['source'] } : {}),
                    ...(typeof e['target'] === 'string' ? { target: e['target'] } : {}),
                    ...(typeof e['label'] === 'string' ? { label: e['label'] } : {}),
                  }))
                : undefined;
              return {
                ...(nodes !== undefined ? { nodes } : {}),
                ...(edges !== undefined ? { edges } : {}),
              };
            }
          }
        }
        return null;
      };

      // Chercher le canvas et remonter au parent pour trouver les props
      const canvas = document.querySelector('canvas');
      let currentElement = canvas?.parentElement ?? null;
      let attempts = 0;

      while (currentElement && attempts < 10) {
        const props = findReactProps(currentElement);
        if (props?.nodes || props?.edges) {
          return {
            nodes: props.nodes ?? [],
            edges: props.edges ?? [],
          };
        }
        currentElement = currentElement.parentElement;
        attempts++;
      }

      return { nodes: [] as Array<{ id?: string; label?: string; size?: number; fill?: string }>, edges: [] as Array<{ source?: string; target?: string; label?: string }>, error: 'Props not found' };
    });

    console.log('\n=== DONNÉES DU GRAPHE ===');
    console.log('Nombre de nœuds:', graphData.nodes?.length || 0);
    console.log('Nombre d\'arêtes:', graphData.edges?.length || 0);

    if (graphData.nodes && graphData.nodes.length > 0) {
      console.log('\n=== NŒUDS ===');
      graphData.nodes.forEach((node, idx: number) => {
        console.log(`[${idx}] ID: ${node.id ?? ''}, Label: ${node.label ?? ''}, Size: ${node.size ?? ''}, Fill: ${node.fill ?? ''}`);
      });
    }

    if (graphData.edges && graphData.edges.length > 0) {
      console.log('\n=== ARÊTES ===');
      graphData.edges.forEach((edge, idx: number) => {
        console.log(`[${idx}] ${edge.source ?? ''} → ${edge.target ?? ''} (${edge.label || 'no label'})`);
      });
    }

    const apiResponses = await page.evaluate(async () => {
      interface ApiRelation {
        memberEmail?: string;
        relatedMemberEmail?: string;
        relationType?: string;
      }
      const isObj = (val: unknown): val is Record<string, unknown> =>
        typeof val === 'object' && val !== null;
      const extractDataArray = (val: unknown): unknown[] =>
        isObj(val) && Array.isArray(val['data']) ? val['data'] : [];
      try {
        const membersRes = await fetch('/api/admin/members?limit=1000');
        const membersRaw: unknown = await membersRes.json();

        const relationsRes = await fetch('/api/admin/relations');
        const relationsRaw: unknown = await relationsRes.json();

        const relationsList: ApiRelation[] = extractDataArray(relationsRaw)
          .filter(isObj)
          .map((item) => ({
            ...(typeof item['memberEmail'] === 'string' ? { memberEmail: item['memberEmail'] } : {}),
            ...(typeof item['relatedMemberEmail'] === 'string' ? { relatedMemberEmail: item['relatedMemberEmail'] } : {}),
            ...(typeof item['relationType'] === 'string' ? { relationType: item['relationType'] } : {}),
          }));

        return {
          members: extractDataArray(membersRaw),
          relations: relationsList,
        };
      } catch (error) {
        return { members: [] as unknown[], relations: [] as ApiRelation[], error: String(error) };
      }
    });

    console.log('\n=== DONNÉES API ===');
    console.log('Membres total:', apiResponses.members?.length || 0);
    console.log('Relations total:', apiResponses.relations?.length || 0);

    if (apiResponses.relations && apiResponses.relations.length > 0) {
      console.log('\n=== RELATIONS API ===');
      apiResponses.relations.forEach((rel, idx: number) => {
        console.log(`[${idx}] ${rel.memberEmail ?? ''} → ${rel.relatedMemberEmail ?? ''} (${rel.relationType ?? ''})`);
      });
    }

  } catch (error) {
    console.error('❌ Erreur:', error);
  } finally {
    await browser.close();
  }
}

void debugGraphData();
