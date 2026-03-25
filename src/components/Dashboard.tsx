import React, { useEffect, useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import Markdown from 'react-markdown';
import { analyzeAdsData } from '../services/ai';
import { Loader2, RefreshCw, AlertCircle, TrendingUp, DollarSign, MousePointerClick, Eye } from 'lucide-react';

interface DashboardProps {
  csvData: string;
  parsedData: any[];
  onReset: () => void;
}

export default function Dashboard({ csvData, parsedData, onReset }: DashboardProps) {
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<'en' | 'ar'>('en');
  const [analysisCache, setAnalysisCache] = useState<Record<string, string>>({});

  useEffect(() => {
    let isMounted = true;
    const fetchAnalysis = async () => {
      if (analysisCache[language]) {
        setAnalysis(analysisCache[language]);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        // Truncate CSV data if it's too large to avoid token limits.
        const lines = csvData.split('\n');
        const truncatedCsv = lines.slice(0, 500).join('\n'); // Reduced to 500 to save tokens
        
        const result = await analyzeAdsData(truncatedCsv, language);
        if (isMounted) {
          setAnalysis(result);
          setAnalysisCache(prev => ({ ...prev, [language]: result }));
        }
      } catch (err: any) {
        if (isMounted) {
          const errorMessage = err.message || '';
          if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED') || errorMessage.includes('quota')) {
            setError('AI Rate Limit Reached: You have exceeded your Gemini API quota. Please wait a minute and try again, or check your API billing details.');
          } else {
            setError(errorMessage || 'Failed to analyze data.');
          }
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchAnalysis();
    return () => { isMounted = false; };
  }, [csvData, language]);

  // Aggregate data for charts
  const aggregatedData = useMemo(() => {
    if (!parsedData || parsedData.length === 0) return [];

    const campaignMap = new Map<string, any>();

    parsedData.forEach(row => {
      const campaignName = row['Campaign name'] || row['Campaign Name'] || row['Campaign'] || 'Unknown';
      if (campaignName === 'Unknown') return;

      const spend = parseFloat(row['Amount spent (EGP)'] || row['Spend'] || row['Amount Spent'] || '0');
      const impressions = parseInt(row['Impressions'] || '0', 10);
      const clicks = parseInt(row['Clicks (all)'] || row['Clicks'] || row['Link clicks'] || '0', 10);
      const purchases = parseInt(row['Purchases'] || row['Website purchases'] || '0', 10);
      const revenue = parseFloat(row['Website purchases conversion value'] || row['Purchase ROAS (return on ad spend)'] || '0');

      if (!campaignMap.has(campaignName)) {
        campaignMap.set(campaignName, {
          name: campaignName.length > 20 ? campaignName.substring(0, 20) + '...' : campaignName,
          spend: 0,
          impressions: 0,
          clicks: 0,
          purchases: 0,
          revenue: 0,
        });
      }

      const existing = campaignMap.get(campaignName);
      existing.spend += isNaN(spend) ? 0 : spend;
      existing.impressions += isNaN(impressions) ? 0 : impressions;
      existing.clicks += isNaN(clicks) ? 0 : clicks;
      existing.purchases += isNaN(purchases) ? 0 : purchases;
      existing.revenue += isNaN(revenue) ? 0 : revenue;
    });

    return Array.from(campaignMap.values()).map(c => ({
      ...c,
      cpc: c.clicks > 0 ? (c.spend / c.clicks).toFixed(2) : 0,
      ctr: c.impressions > 0 ? ((c.clicks / c.impressions) * 100).toFixed(2) : 0,
      roas: c.spend > 0 ? (c.revenue / c.spend).toFixed(2) : 0,
    })).sort((a, b) => b.spend - a.spend).slice(0, 10); // Top 10 by spend
  }, [parsedData]);

  const totalSpend = aggregatedData.reduce((sum, c) => sum + c.spend, 0);
  const totalPurchases = aggregatedData.reduce((sum, c) => sum + c.purchases, 0);
  const avgRoas = totalSpend > 0 ? (aggregatedData.reduce((sum, c) => sum + c.revenue, 0) / totalSpend).toFixed(2) : '0.00';
  const totalClicks = aggregatedData.reduce((sum, c) => sum + c.clicks, 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Campaign Diagnostics</h2>
          <p className="text-slate-500 text-sm mt-1">AI-powered analysis and recommendations</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'en' | 'ar')}
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5 outline-none"
            disabled={loading}
          >
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
          <button
            onClick={onReset}
            className="flex items-center px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            New Analysis
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Spend</p>
            <div className="p-2 bg-indigo-50 rounded-lg">
              <DollarSign className="w-4 h-4 text-indigo-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-4">{totalSpend.toFixed(2)} ج.م</p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Purchases</p>
            <div className="p-2 bg-emerald-50 rounded-lg">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-4">{totalPurchases}</p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Avg ROAS</p>
            <div className="p-2 bg-blue-50 rounded-lg">
              <Eye className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-4">{avgRoas}x</p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Clicks</p>
            <div className="p-2 bg-amber-50 rounded-lg">
              <MousePointerClick className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-4">{totalClicks}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* AI Analysis Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/50 px-6 py-4">
              <h3 className="font-semibold text-slate-800 flex items-center">
                <AlertCircle className="w-5 h-5 mr-2 text-indigo-600" />
                AI Architect Report
              </h3>
            </div>
            <div className="p-6">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-4" />
                  <p>Analyzing funnel metrics and calculating ROI...</p>
                </div>
              ) : error ? (
                <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-start">
                  <AlertCircle className="w-5 h-5 mr-3 shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              ) : (
                <div className="prose prose-slate max-w-none 
                  prose-headings:font-semibold 
                  prose-h2:text-2xl prose-h2:text-indigo-700 prose-h2:border-b prose-h2:border-slate-200 prose-h2:pb-3 prose-h2:mt-12 prose-h2:mb-6
                  prose-h3:text-lg prose-h3:text-slate-800 prose-h3:mt-8 prose-h3:mb-3
                  prose-p:text-slate-600 prose-p:leading-relaxed
                  prose-a:text-indigo-600 prose-a:no-underline hover:prose-a:underline
                  prose-strong:text-slate-900 prose-strong:font-semibold
                  prose-ul:mt-2 prose-ul:mb-6 prose-li:text-slate-600 prose-li:my-1
                  prose-ol:mt-2 prose-ol:mb-6
                  prose-img:rounded-2xl prose-img:shadow-lg prose-img:max-h-72 prose-img:object-contain prose-img:mx-auto prose-img:my-8 prose-img:border prose-img:border-slate-100
                  prose-blockquote:border-l-4 prose-blockquote:border-indigo-500 prose-blockquote:bg-indigo-50/50 prose-blockquote:py-2 prose-blockquote:px-6 prose-blockquote:rounded-r-xl prose-blockquote:not-italic prose-blockquote:font-medium prose-blockquote:text-indigo-900 prose-blockquote:my-8 prose-blockquote:shadow-sm
                  prose-hr:my-12 prose-hr:border-slate-200 prose-hr:border-dashed
                ">
                  <Markdown>{analysis}</Markdown>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Charts Column */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-semibold text-slate-800 mb-6">Spend vs Purchases (Top 10)</h3>
            <div className="h-64">
              {aggregatedData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={aggregatedData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      cursor={{ fill: '#f8fafc' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar yAxisId="left" dataKey="spend" name="Spend (ج.م)" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    <Bar yAxisId="right" dataKey="purchases" name="Purchases" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                  Insufficient data for chart
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-semibold text-slate-800 mb-6">CTR vs CPC Trends</h3>
            <div className="h-64">
              {aggregatedData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={aggregatedData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line yAxisId="left" type="monotone" dataKey="ctr" name="CTR (%)" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
                    <Line yAxisId="right" type="monotone" dataKey="cpc" name="CPC (ج.م)" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                  Insufficient data for chart
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
