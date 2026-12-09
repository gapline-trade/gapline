// Gapline - Cloudflare Worker. Paste this whole file into the Worker editor and deploy.
const HTML = __HTML__;
export default {
  async fetch(request) {
    return new Response(HTML, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=300',
        'x-content-type-options': 'nosniff'
      }
    });
  }
};
