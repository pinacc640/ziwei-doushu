'use client';
import { useState, useEffect, useCallback } from 'react';
import BirthForm from '@/components/BirthForm';
import ChartBoard from '@/components/ChartBoard';
import InsightPanel from '@/components/InsightPanel';
import ChatPanel from '@/components/ChatPanel';
import TimeNav, { type TimeView } from '@/components/TimeNav';
import { generateChart } from '@/lib/ziwei/algorithm';
import type { BirthInfo, ZiweiChart, Palace } from '@/lib/ziwei/types';

// ── 类型 ──
interface HistoryItem {
  id: string;
  name: string;
  birthInfo: BirthInfo;
  timestamp: string;
  chart: ZiweiChart;
}

const STORAGE_KEY = 'ziwei-chart-history';
const MAX_HISTORY = 20;
const BRANCH_NAMES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const fmtBirth = (b: BirthInfo) =>
  `${b.year}年${b.month}月${b.day}日 ${BRANCH_NAMES[b.hour]||'?'}时 ${b.gender === 'male' ? '男' : '女'}`;
const birthKey = (b: BirthInfo) => `${b.year}-${b.month}-${b.day}-${b.hour}-${b.gender}`;

function loadHistory(): HistoryItem[] {
  if (typeof window === 'undefined') return [];
  try { const r = localStorage.getItem(STORAGE_KEY); return r ? JSON.parse(r) : []; }
  catch { return []; }
}

function saveToHistory(chart: ZiweiChart) {
  try {
    const items = loadHistory();
    const name = chart.birthInfo?.name || `${chart.birthInfo?.year || ''}${chart.birthInfo?.month || ''}${chart.birthInfo?.day || ''}`;
    const newItem: HistoryItem = {
      id: Date.now().toString(36), name, birthInfo: chart.birthInfo,
      timestamp: new Date().toLocaleString('zh-CN'), chart,
    };
    const deduped = items.filter(i => birthKey(i.birthInfo) !== birthKey(chart.birthInfo));
    deduped.unshift(newItem);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped.slice(0, MAX_HISTORY)));
  } catch {}
}

// ── 样式工具 ──
const s = (styles: Record<string, string | number>) => styles;
const theme = {
  card: { background: 'var(--bg-card)', border: '1px solid var(--bdr)', borderRadius: 'var(--r-md)' },
  btn: { padding: '6px 14px', cursor: 'pointer', borderRadius: 'var(--r-sm)', border: '1px solid var(--bdr)', background: 'transparent', color: 'var(--tx-1)', fontSize: 12 },
  btnGhost: { padding: '6px 14px', cursor: 'pointer', borderRadius: 'var(--r-sm)', border: '1px solid var(--ac-bdr)', background: 'transparent', color: 'var(--ac)', fontSize: 12 },
  text: { color: 'var(--tx-2)', fontSize: 13, lineHeight: 1.7 },
};

// ── 组件 ──
export default function ChartPage() {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);
  const [view, setView] = useState<TimeView>('mingpan');
  const [liunianYear, setLiunianYear] = useState(() => new Date().getFullYear());
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [rightTab, setRightTab] = useState<'insight' | 'chat'>('insight');

  useEffect(() => {
    setHistory(loadHistory());
    const lastId = sessionStorage.getItem('ziwei-last-chart-id');
    if (lastId) {
      const last = loadHistory().find(i => i.id === lastId);
      if (last) setChart(last.chart);
    }
  }, []);

  const handleChartGenerated = useCallback((info: BirthInfo) => {
    const c = generateChart(info);
    setChart(c); saveToHistory(c); setHistory(loadHistory());
    try { sessionStorage.setItem('ziwei-last-chart-id', Date.now().toString(36)); } catch {}
  }, []);

  const loadChart = useCallback((item: HistoryItem) => {
    setChart(item.chart); setSelectedPalace(null); setShowHistory(false);
    try { sessionStorage.setItem('ziwei-last-chart-id', item.id); } catch {}
  }, []);

  const deleteHistory = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const items = loadHistory().filter(i => i.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    setHistory(items);
  }, []);

  // ── 未起盘 ──
  if (!chart) {
    return (
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '56px 20px' }}>
        {/* 标题区 */}
        <div style={{ marginBottom: 36, textAlign: 'center' }}>
          <div style={{ fontSize: 11, letterSpacing: '0.3em', color: 'var(--ac)', marginBottom: 8, textTransform: 'uppercase' }}>
            倪海夏 · 天纪
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, color: 'var(--tx-0)' }}>
            紫微斗数排盘
          </h1>
          <p style={{ ...theme.text, marginTop: 10, color: 'var(--tx-3)' }}>
            输入出生信息，即时生成紫微斗数命盘
          </p>
        </div>

        {/* 起盘卡片 */}
        <div style={{ ...theme.card, padding: 28, marginBottom: 28 }}>
          <BirthForm onSubmit={handleChartGenerated} />
        </div>

        {/* 历史记录 */}
        {history.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--tx-0)' }}>历史记录</span>
              <span style={{ fontSize: 11, color: 'var(--tx-3)' }}>{history.length} 份命盘</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {history.slice(0, 10).map(item => (
                <div key={item.id} onClick={() => loadChart(item)} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '12px 16px', borderRadius: 'var(--r-sm)', cursor: 'pointer',
                  background: 'var(--bg-card)', border: '1px solid var(--bdr)',
                  transition: 'border-color 0.2s, background 0.2s',
                }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--ac-bdr)'; e.currentTarget.style.background = 'var(--ac-bg)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--bdr)'; e.currentTarget.style.background = 'var(--bg-card)'; }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, color: 'var(--tx-0)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--tx-3)', marginTop: 2 }}>
                      {fmtBirth(item.birthInfo)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    <span style={{ fontSize: 11, color: 'var(--tx-3)' }}>{item.timestamp}</span>
                    <button onClick={(e) => deleteHistory(item.id, e)} style={{
                      background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tx-3)',
                      fontSize: 15, padding: '2px 6px', borderRadius: 4, lineHeight: 1,
                    }}
                      onMouseEnter={e => { e.currentTarget.style.color = '#c44'; }}
                      onMouseLeave={e => { e.currentTarget.style.color = 'var(--tx-3)'; }}
                    >✕</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    );
  }

  // ── 已起盘 ──
  const isActive = (item: HistoryItem) =>
    chart.birthInfo?.year === item.birthInfo.year &&
    chart.birthInfo?.month === item.birthInfo.month &&
    chart.birthInfo?.day === item.birthInfo.day;

  return (
    <main style={{ maxWidth: 1400, margin: '0 auto', padding: '20px 16px' }}>
      {/* 顶栏 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button type="button" onClick={() => { setChart(null); setSelectedPalace(null); }} style={theme.btn as any}>
            ← 重新起盘
          </button>
          <div style={{ fontSize: 13, color: 'var(--tx-1)', fontWeight: 500, marginLeft: 4 }}>
            {chart.birthInfo?.name || fmtBirth(chart.birthInfo)}
          </div>
          {chart.birthInfo?.name && (
            <span style={{ fontSize: 11, color: 'var(--tx-3)' }}>({fmtBirth(chart.birthInfo)})</span>
          )}
        </div>
        {history.length > 0 && (
          <button type="button" onClick={() => setShowHistory(!showHistory)}
            style={{ ...theme.btnGhost as any, display: 'flex', alignItems: 'center', gap: 4 }}>
            <span>☰</span> 历史 <span style={{ fontSize: 10, opacity: 0.6 }}>{history.length}</span>
          </button>
        )}
      </div>

      {/* 历史面板（下拉） */}
      {showHistory && (
        <div style={{
          marginBottom: 16, padding: 10, borderRadius: 'var(--r-md)',
          border: '1px solid var(--ac-bdr)', background: 'var(--bg-card)',
          maxHeight: 280, overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {history.map(item => (
              <div key={item.id} onClick={() => loadChart(item)} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '8px 12px', borderRadius: 6, cursor: 'pointer',
                background: isActive(item) ? 'var(--ac-bg)' : 'transparent',
                border: isActive(item) ? '1px solid var(--ac-bdr)' : '1px solid transparent',
                transition: 'background 0.15s',
              }}
                onMouseEnter={e => { if (!isActive(item)) e.currentTarget.style.background = 'var(--bg-card)'; }}
                onMouseLeave={e => { if (!isActive(item)) e.currentTarget.style.background = 'transparent'; }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: 'var(--tx-0)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.name}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--tx-3)' }}>{fmtBirth(item.birthInfo)}</div>
                </div>
                <span style={{ fontSize: 10, color: 'var(--tx-3)', flexShrink: 0 }}>{item.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 命盘主体 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 400px',
        gap: 20, alignItems: 'start',
      }}>
        {/* 左侧：命盘 */}
        <div>
          <TimeNav chart={chart} view={view} liunianYear={liunianYear}
            onViewChange={setView} onYearChange={setLiunianYear} />
          <div style={{ marginTop: 14 }}>
            <ChartBoard chart={chart} onPalaceSelect={setSelectedPalace} />
          </div>
        </div>

        {/* 右侧：星曜解读 / AI 解读 */}
        <div style={{
          borderRadius: 'var(--r-md)', overflow: 'hidden',
          border: '1px solid var(--bdr)', background: 'var(--bg-card)',
          display: 'flex', flexDirection: 'column',
          height: 'calc(100vh - 160px)', position: 'sticky', top: 72,
        }}>
          {/* 标签栏 */}
          <div style={{
            display: 'flex', flexShrink: 0,
            borderBottom: '1px solid var(--bdr)',
            background: 'var(--bg-1)',
          }}>
            {[
              { key: 'insight', label: '✦ 星曜解读' },
              { key: 'chat', label: '✦ AI 解读' },
            ].map(tab => (
              <button key={tab.key} onClick={() => setRightTab(tab.key as any)} style={{
                flex: 1, padding: '12px 0', cursor: 'pointer',
                background: 'transparent', border: 'none',
                fontSize: 12, fontWeight: rightTab === tab.key ? 600 : 400,
                color: rightTab === tab.key ? 'var(--ac)' : 'var(--tx-3)',
                borderBottom: rightTab === tab.key ? '2px solid var(--ac)' : '2px solid transparent',
                transition: 'color 0.2s',
              }}>{tab.label}</button>
            ))}
          </div>
          {/* 内容 */}
          <div style={{ flex: 1, overflow: 'hidden' }}>
            {rightTab === 'insight' ? (
              <div style={{ height: '100%', overflowY: 'auto' }}>
                <InsightPanel chart={chart} selectedPalace={selectedPalace} />
              </div>
            ) : (
              <ChatPanel chart={chart} />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
