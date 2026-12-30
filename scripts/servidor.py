# Servidor local sin caché: python scripts/servidor.py
import functools, http.server
class S(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', 8123), functools.partial(S, directory='docs')).serve_forever()
