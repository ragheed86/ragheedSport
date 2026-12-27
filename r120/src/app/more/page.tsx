'use client';
import { useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { MODULES as MODS, SETTINGS, TABS } from '@/lib/nav';
import { Empty, Input, Page, Row, useApp } from '@/components/ui';
import { exName, norm, search } from '@/lib/library';
const MODULES = [...MODS, SETTINGS];
export default function More() {
  const { L, ar } = useApp(), [q, set] = useState(''), k = norm(q);
  const mods = useMemo(() => [...MODULES, ...TABS.map((t) => ({ ...t, hint: '', hintEn: '', words: '' }))].filter((m) => (k ? norm(`${m.ar} ${m.en} ${m.hint} ${m.words}`).includes(k) : MODULES.some((x) => x.href === m.href))), [k]), exs = k.length > 1 ? search({ q }).slice(0, 8) : [];
  return <Page title={L('بحث', 'Search')}><Input type="search" label={L('دوّر على قسم أو تمرين', 'Search sections and exercises')} value={q} onChange={(e) => set(e.target.value)} />{mods.map((m) => <Row key={m.href} href={m.href}><Icon name={m.icon} className="text-hotx" /><span className="flex-1 text-lg font-medium">{ar ? m.ar : m.en}</span><span className="text-end text-sm text-dim">{ar ? m.hint : m.hintEn}</span></Row>)}{exs.map((e) => <Row key={e.slug} href={`/library/?x=${e.slug}`}><span>{exName(e.slug, ar)}</span><span className="text-sm text-dim">{L('تمرين', 'Exercise')}</span></Row>)}{!mods.length && !exs.length && <Empty>{L('ما لقينا شي بهالاسم.', 'Nothing by that name.')}</Empty>}</Page>;
}
