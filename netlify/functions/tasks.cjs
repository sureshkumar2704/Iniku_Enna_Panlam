const { supabaseRequest } = require('../lib/supabaseProxy.cjs');

exports.handler = async function (event) {
  const method = event.httpMethod;
  const qs = event.queryStringParameters || {};
  const id = qs.id || (qs.ids && qs.ids.split(',')[0]);

  try {
    if (method === 'GET') {
      if (id) {
        const q = { id: `eq.${id}` };
        const r = await supabaseRequest('tasks', 'GET', q);
        return { statusCode: r.status, body: JSON.stringify(r.data), headers: cors() };
      }
      const query = qs.user_id ? { user_id: `eq.${qs.user_id}` } : null;
      const r = await supabaseRequest('tasks', 'GET', query);
      return { statusCode: r.status, body: JSON.stringify(r.data), headers: cors() };
    }

    if (method === 'POST') {
      const body = JSON.parse(event.body || '{}');
      const r = await supabaseRequest('tasks', 'POST', null, [body]);
      return { statusCode: r.status || 201, body: JSON.stringify(r.data), headers: cors() };
    }

    if (method === 'PUT' || method === 'PATCH') {
      const body = JSON.parse(event.body || '{}');
      if (!id) return { statusCode: 400, body: 'id required', headers: cors() };
      const q = { id: `eq.${id}` };
      const r = await supabaseRequest('tasks', 'PATCH', q, body);
      return { statusCode: r.status, body: JSON.stringify(r.data), headers: cors() };
    }

    if (method === 'DELETE') {
      if (!id) return { statusCode: 400, body: 'id required', headers: cors() };
      const q = { id: `eq.${id}` };
      const r = await supabaseRequest('tasks', 'DELETE', q);
      return { statusCode: r.status, body: JSON.stringify(r.data), headers: cors() };
    }

    return { statusCode: 405, body: 'Method not allowed', headers: cors() };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: String(err), headers: cors() };
  }
};

function cors() {
  return { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
}
