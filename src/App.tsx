import { useState } from 'react';
import FileUpload from './components/FileUpload';
import Dashboard from './components/Dashboard';
import FacebookConnect from './components/FacebookConnect';
import { Activity, UploadCloud, Facebook } from 'lucide-react';
import { cn } from './lib/utils';

export default function App() {
  const [csvData, setCsvData] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'facebook' | 'upload'>('facebook');

  const handleDataReady = (raw: string, parsed: any[]) => {
    setCsvData(raw);
    setParsedData(parsed);
  };

  const handleReset = () => {
    setCsvData(null);
    setParsedData([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Meta Ads <span className="text-indigo-600">ROI Optimizer</span>
            </h1>
          </div>
          <div className="text-sm font-medium text-slate-500 hidden sm:block">
            Performance Architect
          </div>
        </div>
      </header>
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!csvData ? (
          <div className="mt-12">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Diagnose your ad funnel
              </h2>
              <p className="mt-4 text-lg leading-8 text-slate-600">
                Connect your Meta account or upload an export to instantly identify leaks in your sales funnel, get decisive "Scale or Kill" recommendations, and visualize performance.
              </p>
            </div>

            <div className="max-w-2xl mx-auto mb-8">
              <div className="flex p-1 bg-slate-200/50 rounded-xl">
                <button
                  onClick={() => setActiveTab('facebook')}
                  className={cn(
                    "flex-1 flex items-center justify-center py-2.5 text-sm font-medium rounded-lg transition-all",
                    activeTab === 'facebook' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  <Facebook className="w-4 h-4 mr-2 text-blue-600" />
                  Connect Meta Ads
                </button>
                <button
                  onClick={() => setActiveTab('upload')}
                  className={cn(
                    "flex-1 flex items-center justify-center py-2.5 text-sm font-medium rounded-lg transition-all",
                    activeTab === 'upload' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  <UploadCloud className="w-4 h-4 mr-2" />
                  Upload CSV
                </button>
              </div>
            </div>

            {activeTab === 'facebook' ? (
              <FacebookConnect onDataReady={handleDataReady} />
            ) : (
              <FileUpload onUpload={handleDataReady} />
            )}
          </div>
        ) : (
          <Dashboard csvData={csvData} parsedData={parsedData} onReset={handleReset} />
        )}
      </main>
    </div>
  );
}
