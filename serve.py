"""Serveur local de GameAURA : sert le site et relaie les imports Steam, Xbox et PlayStation.

Les navigateurs interdisent à une page d'interroger directement Steam, Xbox ou Sony.
Ce petit serveur fait l'intermédiaire, uniquement sur cet ordinateur (127.0.0.1).
Les clés et le code de session ne sont ni enregistrés ni écrits dans le journal :
ils arrivent dans le corps d'une requête POST et repartent aussitôt vers le service concerné.

Lancement :  python jeux/serve.py        puis   http://localhost:5500/jeux/
"""
import json, re, sys, urllib.error, urllib.parse, urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 5500
CLES = Path(__file__).resolve().parent / '.cles.json'      # clé Steam gardée sur cet ordinateur, jamais servie au navigateur
ROOT = Path(__file__).resolve().parent.parent          # le dossier « Web vitrine », pour garder l'adresse /jeux/
ORIGINES = {f'http://localhost:{PORT}', f'http://127.0.0.1:{PORT}'}
UA = 'GameAURA-local/1.0'


class Erreur(Exception):
    def __init__(self, message, code=400):
        super().__init__(message); self.code = code


class SansRedirection(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def appel(url, headers=None, data=None, methode=None, redirections=True):
    req = urllib.request.Request(url, data=data, headers={'User-Agent': UA, **(headers or {})}, method=methode)
    opener = urllib.request.build_opener() if redirections else urllib.request.build_opener(SansRedirection)
    try:
        with opener.open(req, timeout=30) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


# ---------------------------------------------------------------- Steam
def cle_steam():
    try:
        return json.loads(CLES.read_text(encoding='utf-8')).get('steam', '')
    except Exception:
        return ''


def steam_cle(corps):
    """Enregistre la clé Steam une fois pour toutes, après avoir vérifié qu'elle marche."""
    cle = (corps.get('key') or '').strip()
    if not re.fullmatch(r'[0-9A-Fa-f]{32}', cle):
        raise Erreur('La clé Steam doit faire 32 caractères (lettres A à F et chiffres).')
    st, _, _ = appel('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?' + urllib.parse.urlencode({'key': cle, 'steamids': '76561197960287930'}))
    if st in (401, 403):
        raise Erreur('Steam refuse cette clé. Vérifie-la sur steamcommunity.com/dev/apikey.', 401)
    try:
        d = json.loads(CLES.read_text(encoding='utf-8'))
    except Exception:
        d = {}
    d['steam'] = cle
    CLES.write_text(json.dumps(d), encoding='utf-8')
    return {'ok': True}


def steam_etat(corps):
    return {'cle': bool(cle_steam())}


def steam(corps):
    cle = (corps.get('key') or '').strip() or cle_steam()
    profil = (corps.get('profil') or '').strip()
    if not re.fullmatch(r'[0-9A-Fa-f]{32}', cle):
        raise Erreur('La clé Steam doit faire 32 caractères (lettres A à F et chiffres).')
    if not profil:
        raise Erreur('Indique ton profil Steam : le lien, ton pseudo d’adresse ou ton numéro.')
    m = re.search(r'(\d{17})', profil)
    if m:
        steamid = m.group(1)
    else:
        nom = re.sub(r'^.*steamcommunity\.com/id/', '', profil).strip('/ ')
        st, _, b = appel('https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?' + urllib.parse.urlencode({'key': cle, 'vanityurl': nom}))
        if st in (401, 403):
            raise Erreur('Steam refuse cette clé. Vérifie-la sur steamcommunity.com/dev/apikey.', 401)
        r = json.loads(b or b'{}').get('response', {})
        if r.get('success') != 1:
            raise Erreur(f'Profil Steam « {nom} » introuvable. Essaie le lien complet de ton profil.', 404)
        steamid = r['steamid']
    st, _, b = appel('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?' + urllib.parse.urlencode(
        {'key': cle, 'steamid': steamid, 'include_appinfo': 1, 'include_played_free_games': 1}))
    if st in (401, 403):
        raise Erreur('Steam refuse cette clé. Vérifie-la sur steamcommunity.com/dev/apikey.', 401)
    if st != 200:
        raise Erreur(f'Steam ne répond pas (erreur {st}). Réessaie dans un moment.', 502)
    r = json.loads(b or b'{}').get('response', {})
    if 'games' not in r:
        raise Erreur('Ta liste de jeux Steam est privée. Dans Steam : Profil, Modifier, Confidentialité, « Détails des jeux » sur Public.', 403)
    jeux = [{'id': f"steam:{g['appid']}", 'appid': g['appid'], 'titre': g.get('name', ''), 'minutes': g.get('playtime_forever', 0),
             'dernier': g.get('rtime_last_played') or None} for g in r['games']]
    return {'plateforme': 'steam', 'compte': steamid, 'jeux': jeux}


# ---------------------------------------------------------------- Xbox (OpenXBL, service indépendant : xbl.io)
APPAREILS = {'XboxSeries': 'xsx', 'Scarlett': 'xsx', 'XboxOne': 'xone', 'Durango': 'xone', 'Xbox360': 'x360', 'PC': 'pc', 'Win32': 'pc', 'iOS': 'mobile', 'Android': 'mobile'}


def xbox(corps):
    cle = (corps.get('key') or '').strip()
    if len(cle) < 20:
        raise Erreur('Colle ta clé personnelle OpenXBL (page « API Keys » sur xbl.io).')
    st, _, b = appel('https://xbl.io/api/v2/player/titleHistory', {'X-Authorization': cle, 'Accept': 'application/json', 'Accept-Language': 'fr-FR'})
    if st in (401, 403):
        raise Erreur('OpenXBL refuse cette clé. Vérifie-la sur xbl.io.', 401)
    if st != 200:
        raise Erreur(f'OpenXBL ne répond pas (erreur {st}). Réessaie dans un moment.', 502)
    d = json.loads(b or b'{}')
    titres = d.get('titles') or (d.get('content') or {}).get('titles') or []
    jeux = []
    for t in titres:
        if t.get('type') not in (None, 'Game'):
            continue
        appareils = [APPAREILS.get(x) for x in (t.get('devices') or []) if APPAREILS.get(x)]
        jeux.append({'id': f"xbox:{t.get('titleId')}", 'titre': t.get('name', ''), 'image': t.get('displayImage'),
                     'console': 'xsx' if 'xsx' in appareils else (appareils[0] if appareils else 'xsx'),
                     'dernier': (t.get('titleHistory') or {}).get('lastTimePlayed')})
    return {'plateforme': 'xbox', 'compte': d.get('xuid', ''), 'jeux': jeux}


# ---------------------------------------------------------------- PlayStation (pas d'API publique : code de session NPSSO)
PSN_CLIENT = '09515159-7237-4370-9b40-3806e67c0891'
PSN_BASIC = 'MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A='
PSN_REDIRECT = 'com.scee.psxandroid.scecompcall://redirect'


def duree_minutes(iso):
    m = re.fullmatch(r'P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?', iso or '')
    if not m:
        return 0
    j, h, mi = (int(x or 0) for x in m.groups())
    return j * 1440 + h * 60 + mi


def psn(corps):
    npsso = (corps.get('npsso') or '').strip()
    if not re.fullmatch(r'[A-Za-z0-9]{40,80}', npsso):
        raise Erreur('Le code NPSSO fait 64 caractères. Copie seulement la valeur entre guillemets après "npsso":.')
    q = urllib.parse.urlencode({'access_type': 'offline', 'client_id': PSN_CLIENT, 'redirect_uri': PSN_REDIRECT, 'response_type': 'code', 'scope': 'psn:mobile.v2.core psn:clientapp'})
    st, h, _ = appel('https://ca.account.sony.com/api/authz/v3/oauth/authorize?' + q, {'Cookie': f'npsso={npsso}'}, redirections=False)
    loc = h.get('Location') or h.get('location') or ''
    code = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get('code', [None])[0]
    if not code:
        raise Erreur('Sony refuse ce code NPSSO : il a sans doute expiré. Reconnecte-toi sur playstation.com et récupère-en un nouveau.', 401)
    st, _, b = appel('https://ca.account.sony.com/api/authz/v3/oauth/token', {'Authorization': f'Basic {PSN_BASIC}', 'Content-Type': 'application/x-www-form-urlencoded'},
                     urllib.parse.urlencode({'code': code, 'redirect_uri': PSN_REDIRECT, 'grant_type': 'authorization_code', 'token_format': 'jwt'}).encode(), 'POST')
    jeton = json.loads(b or b'{}').get('access_token')
    if not jeton:
        raise Erreur('Connexion à PlayStation impossible pour le moment. Réessaie dans un moment.', 502)
    jeux, offset = [], 0
    while offset < 2000:
        st, _, b = appel('https://m.np.playstation.com/api/gamelist/v2/users/me/titles?' + urllib.parse.urlencode({'categories': 'ps4_game,ps5_native_game', 'limit': 200, 'offset': offset}),
                         {'Authorization': f'Bearer {jeton}'})
        if st != 200:
            raise Erreur(f'PlayStation ne renvoie pas ta liste (erreur {st}).', 502)
        d = json.loads(b or b'{}')
        for t in d.get('titles', []):
            jeux.append({'id': f"psn:{t.get('titleId')}", 'titre': t.get('name', ''), 'image': t.get('imageUrl'),
                         'console': 'ps5' if t.get('category') == 'ps5_native_game' else 'ps4',
                         'minutes': duree_minutes(t.get('playDuration')), 'dernier': t.get('lastPlayedDateTime'),
                         'parties': t.get('playCount')})
        offset = d.get('nextOffset') or 0
        if not offset:
            break
    return {'plateforme': 'psn', 'compte': '', 'jeux': jeux}


ROUTES = {'/jeux/api/steam': steam, '/jeux/api/steam/cle': steam_cle, '/jeux/api/steam/etat': steam_etat, '/jeux/api/xbox': xbox, '/jeux/api/psn': psn}

STEAM_OPENID = 'https://steamcommunity.com/openid/login'


def steam_retour(query):
    """Retour de la page de connexion officielle de Steam : on fait confirmer la réponse par Steam lui-même."""
    q = dict(urllib.parse.parse_qsl(query))
    if q.get('openid.mode') != 'id_res':
        return None
    q['openid.mode'] = 'check_authentication'
    st, _, b = appel(STEAM_OPENID, {'Content-Type': 'application/x-www-form-urlencoded'}, urllib.parse.urlencode(q).encode(), 'POST')
    if st != 200 or 'is_valid:true' not in b.decode('utf-8', 'replace'):
        return None
    m = re.fullmatch(r'https://steamcommunity\.com/openid/id/(\d{17})', q.get('openid.claimed_id', ''))
    return m.group(1) if m else None


class Gestion(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        if '/api/' not in (self.path or ''):          # on ne journalise pas les appels d'import
            super().log_message(fmt, *args)

    def envoyer(self, code, donnees):
        b = json.dumps(donnees, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        chemin = self.path.split('?')[0]
        if chemin == '/':                                   # ce serveur est celui de GameAURA : la racine ouvre le site
            self.send_response(302); self.send_header('Location', '/jeux/'); self.end_headers(); return
        if chemin == '/jeux/api/ping':
            return self.envoyer(200, {'ok': True})
        if chemin == '/jeux/api/steam/connexion':          # envoie vers la page de connexion officielle de Steam
            base = f'http://{self.headers.get("Host") or f"localhost:{PORT}"}'
            q = {'openid.ns': 'http://specs.openid.net/auth/2.0', 'openid.mode': 'checkid_setup',
                 'openid.return_to': base + '/jeux/api/steam/retour', 'openid.realm': base + '/',
                 'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select', 'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select'}
            self.send_response(302); self.send_header('Location', STEAM_OPENID + '?' + urllib.parse.urlencode(q)); self.end_headers(); return
        if chemin == '/jeux/api/steam/retour':
            try:
                sid = steam_retour(self.path.split('?', 1)[1] if '?' in self.path else '')
            except Exception:
                sid = None
            self.send_response(302)
            self.send_header('Location', '/jeux/#connexions' + (f'?steam={sid}' if sid else '?steam=refus'))
            self.end_headers(); return
        if '/jeux/serve.py' in self.path or '/.' in chemin:     # ni le code du serveur, ni les fichiers cachés (.cles.json)
            return self.send_error(404)
        super().do_GET()

    def do_POST(self):
        route = ROUTES.get(self.path.split('?')[0])
        if not route:
            return self.envoyer(404, {'erreur': 'Adresse inconnue.'})
        origine = self.headers.get('Origin')
        if origine and origine not in ORIGINES:           # une autre page web ne peut pas s'en servir
            return self.envoyer(403, {'erreur': 'Origine refusée.'})
        try:
            n = int(self.headers.get('Content-Length') or 0)
            corps = json.loads(self.rfile.read(min(n, 10000)) or b'{}')
            self.envoyer(200, route(corps))
        except Erreur as e:
            self.envoyer(e.code, {'erreur': str(e)})
        except (urllib.error.URLError, TimeoutError):
            self.envoyer(502, {'erreur': 'Pas de connexion à Internet, ou le service ne répond pas.'})
        except Exception as e:                            # pas de détail technique dans la réponse
            print('Import :', type(e).__name__, file=sys.stderr)
            self.envoyer(500, {'erreur': 'Erreur inattendue pendant l’import.'})


if __name__ == '__main__':
    serveur = ThreadingHTTPServer(('127.0.0.1', PORT), partial(Gestion, directory=str(ROOT)))
    print(f'GameAURA : http://localhost:{PORT}/jeux/  (Ctrl+C pour arrêter)')
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        pass
