import express from "express";
import { createServer as createViteServer } from "vite";
import cookieParser from "cookie-parser";
import axios from "axios";
import path from "path";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cookieParser());
  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Helper to safely construct the redirect URI
  const getRedirectUri = () => {
    const baseUrl = (process.env.APP_URL || '').replace(/\/$/, '');
    return `${baseUrl}/auth/callback`;
  };

  // OAuth URL
  app.get('/api/auth/facebook/url', (req, res) => {
    const redirectUri = getRedirectUri();
    const clientId = process.env.META_APP_ID;
    
    console.log('Generating OAuth URL with redirect_uri:', redirectUri);
    
    if (!clientId) {
      return res.status(500).json({ error: 'META_APP_ID is not set in environment variables' });
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'ads_management,ads_read',
    });

    res.json({ url: `https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}` });
  });

  // OAuth Callback
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const { code } = req.query;
    const redirectUri = getRedirectUri();
    const clientId = process.env.META_APP_ID;
    const clientSecret = process.env.META_APP_SECRET;

    console.log('Processing OAuth Callback with redirect_uri:', redirectUri);

    if (!code) {
      return res.status(400).send('No code provided');
    }

    try {
      const tokenResponse = await axios.get('https://graph.facebook.com/v19.0/oauth/access_token', {
        params: {
          client_id: clientId,
          redirect_uri: redirectUri,
          client_secret: clientSecret,
          code,
        }
      });

      const accessToken = tokenResponse.data.access_token;

      res.cookie('meta_access_token', accessToken, {
        secure: true,
        sameSite: 'none',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 1 day
      });

      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Authentication successful. This window should close automatically.</p>
          </body>
        </html>
      `);
    } catch (error: any) {
      console.error('OAuth Error:', error.response?.data || error.message);
      res.status(500).send('Authentication failed: ' + (error.response?.data?.error?.message || error.message));
    }
  });

  // Check Auth Status
  app.get('/api/auth/status', (req, res) => {
    res.json({ isAuthenticated: !!req.cookies.meta_access_token });
  });

  // Logout
  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('meta_access_token', { secure: true, sameSite: 'none', httpOnly: true });
    res.json({ success: true });
  });

  // Fetch Ad Accounts
  app.get('/api/meta/adaccounts', async (req, res) => {
    const token = req.cookies.meta_access_token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    try {
      const response = await axios.get('https://graph.facebook.com/v19.0/me/adaccounts', {
        params: {
          access_token: token,
          fields: 'name,id,account_id,account_status'
        }
      });
      res.json(response.data.data);
    } catch (error: any) {
      console.error('Meta API Error (adaccounts):', JSON.stringify(error.response?.data || error.message, null, 2));
      const errorMessage = error.response?.data?.error?.message || 'Failed to fetch ad accounts';
      res.status(500).json({ error: errorMessage });
    }
  });

  // Fetch Insights
  app.get('/api/meta/insights/:accountId', async (req, res) => {
    const token = req.cookies.meta_access_token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    try {
      // Ensure the account ID has the 'act_' prefix
      const accountId = req.params.accountId.startsWith('act_') 
        ? req.params.accountId 
        : `act_${req.params.accountId}`;

      const response = await axios.get(`https://graph.facebook.com/v19.0/${accountId}/insights`, {
        params: {
          access_token: token,
          level: 'ad',
          fields: 'campaign_name,ad_name,ad_id,spend,impressions,clicks,actions,action_values',
          date_preset: 'last_30d',
          limit: 50
        }
      });

      const insightsData = response.data.data || [];
      const adIds = insightsData.map((row: any) => row.ad_id).filter(Boolean);
      let creativesMap: Record<string, string> = {};

      if (adIds.length > 0) {
        try {
          const creativesResponse = await axios.get(`https://graph.facebook.com/v19.0/`, {
            params: {
              access_token: token,
              ids: adIds.slice(0, 50).join(','),
              fields: 'creative{thumbnail_url,image_url}'
            }
          });
          
          Object.keys(creativesResponse.data).forEach(id => {
            const adData = creativesResponse.data[id];
            if (adData?.creative?.thumbnail_url) {
              creativesMap[id] = adData.creative.thumbnail_url;
            } else if (adData?.creative?.image_url) {
              creativesMap[id] = adData.creative.image_url;
            }
          });
        } catch (creativeError: any) {
          console.error('Failed to fetch creatives:', creativeError.response?.data || creativeError.message);
        }
      }

      // Map to the format expected by the frontend
      const mappedData = insightsData.map((row: any) => {
        const purchases = row.actions?.find((a: any) => a.action_type === 'purchase')?.value || '0';
        const revenue = row.action_values?.find((a: any) => a.action_type === 'purchase')?.value || '0';
        const imageUrl = creativesMap[row.ad_id] || '';

        return {
          'Campaign name': row.campaign_name || 'Unknown Campaign',
          'Ad name': row.ad_name || 'Unknown Ad',
          'Image URL': imageUrl,
          'Amount spent (EGP)': row.spend || '0',
          'Impressions': row.impressions || '0',
          'Clicks (all)': row.clicks || '0',
          'Purchases': purchases,
          'Website purchases conversion value': revenue
        };
      });

      // Generate CSV string for the AI prompt
      const header = 'Campaign name,Ad name,Image URL,Amount spent (EGP),Impressions,Clicks (all),Purchases,Website purchases conversion value\n';
      const csvRows = mappedData.map((row: any) =>
        `"${row['Campaign name']}","${row['Ad name']}","${row['Image URL']}",${row['Amount spent (EGP)']},${row['Impressions']},${row['Clicks (all)']},${row['Purchases']},${row['Website purchases conversion value']}`
      ).join('\n');

      res.json({
        parsedData: mappedData,
        csvData: header + csvRows
      });

    } catch (error: any) {
      console.error('Meta API Error (insights):', JSON.stringify(error.response?.data || error.message, null, 2));
      const errorMessage = error.response?.data?.error?.message || 'Failed to fetch insights';
      res.status(500).json({ error: errorMessage });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
