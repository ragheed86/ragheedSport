'use client';
import { useMemo, useState } from 'react';
import { MODULES, TABS } from '@/components/shell';
import { Empty, Input, Page, Row, useApp } from '@/components/ui';
import { exName, norm, search } from '@/lib/library';
export default function More() {
  const { L, ar } = useApp(), [q, set] = useState(''), k = norm(q);
  const mods = useMemo(() => [...MODULES, ...TABS.map((t) => ({ ...t, hint: '', words: '' }))].filter((m) => (k ? norm(`${m.ar} ${m.en} ${m.hint} ${m.words}`).includes(k) : MODULES.some((x) => x.href === m.href))), [k]), exs = k.length > 1 ? search({ q }).slice(0, 8) : [];
  return <Page title={L('المزيد', 'More')}><Input type="search" label={L('دوّر على أي شي', 'Search everything')} value={q} onChange={(e) => set(e.target.value)} />{mods.map((m) => <Row key={m.href} href={m.href}><span className="text-lg font-medium">{ar ? m.ar : m.en}</span>{ar && <span className="text-sm text-dim">{m.hint}</span>}</Row>)}{exs.map((e) => <Row key={e.slug} href={`/library/?x=${e.slug}`}><span>{exName(e.slug, ar)}</span><span className="text-sm text-dim">{L('تمرين', 'Exercise')}</span></Row>)}{!mods.length && !exs.length && <Empty>{L('ما لقينا شي بهالاسم.', 'Nothing by that name.')}</Empty>}</Page>;
}
