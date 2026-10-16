const http = require('http');
const https = require('https');

const PORT = 4000;
const DEFAULT_TARGET_HOST = 'api.together.xyz';

// Model alias mappings to provider-specific model IDs
const MODEL_MAPPINGS = {
  'glm-5.3-flash': 'zai-org/GLM-5.3-Flash',
  'glm-5.2': 'zai-org/GLM-5.2',
  'deepseek-v4.1-flash': 'deepseek-ai/DeepSeek-V4.1-Flash',
  'deepseek-v3': 'deepseek-ai/DeepSeek-V3',
  'kimi-k3': 'moonshotai/Kimi-K3',
  'kimi-k1.5': 'moonshotai/Kimi-K1.5'
};

const server = http.createServer((req, res) => {
  let bodyChunks = [];

  req.on('data', chunk => bodyChunks.push(chunk));
  req.on('end', () => {
    const rawBody = Buffer.concat(bodyChunks).toString();
    let modifiedBody = rawBody;

    if (rawBody && req.headers['content-type']?.includes('application/json')) {
      try {
        const json = JSON.parse(rawBody);

        // 1. Model Alias Translation
        if (json.model) {
          const lowerModel = json.model.toLowerCase();
          if (MODEL_MAPPINGS[lowerModel]) {
            json.model = MODEL_MAPPINGS[lowerModel];
          }
        }

        // 2. Extract top-level system prompt
        let systemPrompt = '';
        if (json.system) {
          if (typeof json.system === 'string') {
            systemPrompt = json.system;
          } else if (Array.isArray(json.system)) {
            systemPrompt = json.system.map(s => (typeof s === 'string' ? s : s.text || '')).join('\n');
          } else {
            systemPrompt = JSON.stringify(json.system);
          }
          delete json.system; // Delete top-level system field
        }

        // 3. Process messages array and remove system roles
        if (Array.isArray(json.messages)) {
          const processedMessages = [];

          for (const msg of json.messages) {
            if (msg.role === 'system') {
              const textContent = typeof msg.content === 'string' 
                ? msg.content 
                : (Array.isArray(msg.content) ? msg.content.map(c => c.text || '').join('\n') : JSON.stringify(msg.content));
              systemPrompt += (systemPrompt ? '\n\n' : '') + textContent;
            } else {
              processedMessages.push(msg);
            }
          }

          // 4. Attach extracted system prompt into the first user turn
          if (systemPrompt) {
            if (processedMessages.length > 0 && processedMessages[0].role === 'user') {
              const firstMsgContent = processedMessages[0].content;
              if (typeof firstMsgContent === 'string') {
                processedMessages[0].content = `[System Prompt]\n${systemPrompt}\n\n[User Request]\n${firstMsgContent}`;
              } else if (Array.isArray(firstMsgContent)) {
                processedMessages[0].content = [
                  { type: 'text', text: `[System Prompt]\n${systemPrompt}\n\n[User Request]\n` },
                  ...firstMsgContent
                ];
              }
            } else {
              processedMessages.unshift({
                role: 'user',
                content: `[System Prompt]\n${systemPrompt}`
              });
            }
          }

          json.messages = processedMessages;
        }

        modifiedBody = JSON.stringify(json);
      } catch (err) {
        console.error('Error modifying request body:', err.message);
      }
    }

    const targetHost = req.headers['x-target-host'] || DEFAULT_TARGET_HOST;

    const options = {
      hostname: targetHost,
      port: 443,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        host: targetHost,
        'content-length': Buffer.byteLength(modifiedBody)
      }
    };

    const proxyReq = https.request(options, proxyRes => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    });

    proxyReq.on('error', err => {
      console.error('Proxy HTTP error:', err.message);
      res.statusCode = 500;
      res.end(JSON.stringify({ error: 'Proxy request failed', message: err.message }));
    });

    proxyReq.write(modifiedBody);
    proxyReq.end();
  });
});

server.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`🚀 Claude Code System-Role Proxy Active on port ${PORT}`);
  console.log(`Models supported: GLM-5.3-Flash, DeepSeek V4.1 Flash, Kimi K3, etc.`);
  console.log(`==================================================\n`);
});
