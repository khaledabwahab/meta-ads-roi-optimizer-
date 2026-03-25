import React, { useState, useEffect } from 'react';
import { Facebook, Loader2, AlertCircle, CheckCircle2, LogOut } from 'lucide-react';

interface AdAccount {
  name: string;
  account_id: string;
  account_status: number;
}

interface FacebookConnectProps {
  onDataReady: (csvData: string, parsedData: any[]) => void;
}

export default function FacebookConnect({ onDataReady }: FacebookConnectProps) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adAccounts, setAdAccounts] = useState<AdAccount[]>([]);
  const [fetchingInsights, setFetchingInsights] = useState(false);

  useEffect(() => {
    checkAuthStatus();

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        checkAuthStatus();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const checkAuthStatus = async () => {
    try {
      const res = await fetch('/api/auth/status');
      const data = await res.json();
      setIsAuthenticated(data.isAuthenticated);
      if (data.isAuthenticated) {
        fetchAdAccounts();
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Failed to check auth status', err);
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/auth/facebook/url');
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to get auth URL');
      }
      const { url } = await res.json();
      
      const width = 600;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      
      const authWindow = window.open(
        url,
        'oauth_popup',
        `width=${width},height=${height},left=${left},top=${top}`
      );

      if (!authWindow) {
        setError('Please allow popups for this site to connect your account.');
        setLoading(false);
      }
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setIsAuthenticated(false);
      setAdAccounts([]);
    } catch (err) {
      console.error('Failed to logout', err);
    }
  };

  const fetchAdAccounts = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/meta/adaccounts');
      if (!res.ok) throw new Error('Failed to fetch ad accounts');
      const data = await res.json();
      setAdAccounts(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAccount = async (accountId: string) => {
    try {
      setFetchingInsights(true);
      setError(null);
      const res = await fetch(`/api/meta/insights/${accountId}`);
      if (!res.ok) throw new Error('Failed to fetch campaign insights');
      
      const data = await res.json();
      onDataReady(data.csvData, data.parsedData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setFetchingInsights(false);
    }
  };

  if (loading && !isAuthenticated) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto mt-8">
      {!isAuthenticated ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Facebook className="w-8 h-8 text-blue-600" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">Connect Facebook Ads</h3>
          <p className="text-slate-500 mb-8 max-w-md mx-auto">
            Securely connect your Meta account to automatically pull campaign data and diagnose your funnel.
          </p>
          <button
            onClick={handleLogin}
            disabled={loading}
            className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-xl text-white bg-[#1877F2] hover:bg-[#166FE5] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#1877F2] transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Facebook className="w-5 h-5 mr-2" />}
            Continue with Facebook
          </button>
          {error && (
            <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-lg text-sm flex items-start text-left">
              <AlertCircle className="w-5 h-5 mr-2 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center text-emerald-600">
              <CheckCircle2 className="w-5 h-5 mr-2" />
              <span className="font-medium">Connected to Meta</span>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-500 hover:text-slate-700 flex items-center"
            >
              <LogOut className="w-4 h-4 mr-1" />
              Disconnect
            </button>
          </div>

          <h3 className="text-lg font-bold text-slate-900 mb-4">Select Ad Account</h3>
          
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
            </div>
          ) : adAccounts.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No ad accounts found.</p>
          ) : (
            <div className="space-y-3">
              {adAccounts.map((account) => (
                <button
                  key={account.account_id}
                  onClick={() => handleSelectAccount(account.account_id)}
                  disabled={fetchingInsights}
                  className="w-full flex items-center justify-between p-4 border border-slate-200 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 transition-colors text-left disabled:opacity-50"
                >
                  <div>
                    <p className="font-medium text-slate-900">{account.name}</p>
                    <p className="text-sm text-slate-500">ID: {account.account_id}</p>
                  </div>
                  {fetchingInsights ? (
                    <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                  ) : (
                    <span className="text-indigo-600 text-sm font-medium">Analyze &rarr;</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="mt-6 p-4 bg-red-50 text-red-600 rounded-lg text-sm flex items-start">
              <AlertCircle className="w-5 h-5 mr-2 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
